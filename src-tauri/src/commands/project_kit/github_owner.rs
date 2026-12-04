//! Which GitHub login a project pushes as.
//!
//! A workspace decides which agent account runs in a project. Which GitHub the
//! project belongs to is a fact about the project, and it must survive the
//! project moving between workspaces: a client project opened from the
//! personal workspace (to use the personal agent account) still pushes as the
//! client's GitHub.
//!
//! The owner comes from the `origin` remote, or from `project-kit.json` before
//! the project has a remote. Logins come from each workspace's local `gh`
//! config (`hosts.yml`), so resolving one costs a file read and no network.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use crate::commands::accounts::{gh_config_dir, DEFAULT_ACCOUNT_ID};

/// The GitHub owner a project belongs to, if it says.
pub fn project_github_owner(project: &Path) -> Option<String> {
    origin_owner(project).or_else(|| {
        super::read_config(project)
            .and_then(|c| c.github.owner)
            .map(|o| o.trim().to_string())
            .filter(|o| !o.is_empty())
    })
}

fn origin_owner(project: &Path) -> Option<String> {
    let output = crate::utils::git_command_in(project)
        .ok()?
        .args(["remote", "get-url", "origin"])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let url = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let repo = crate::commands::github::parse_github_repo(&url)?;
    repo.split('/').next().map(str::to_string)
}

/// The github.com logins in a gh `hosts.yml`: (active login, every login).
///
/// gh writes this file itself, in a fixed shape, so a line reader is enough
/// and avoids pulling in a YAML parser for two fields.
pub fn parse_hosts(text: &str) -> (Option<String>, Vec<String>) {
    let mut in_github = false;
    let mut in_users = false;
    let mut active = None;
    let mut users = Vec::new();
    for line in text.lines() {
        let indent = line.len() - line.trim_start().len();
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        if indent == 0 {
            in_github = trimmed == "github.com:";
            in_users = false;
            continue;
        }
        if !in_github {
            continue;
        }
        if indent <= 4 {
            in_users = trimmed == "users:";
            if let Some(user) = trimmed.strip_prefix("user:") {
                let user = user.trim().trim_matches('"');
                if !user.is_empty() {
                    active = Some(user.to_string());
                }
            }
            continue;
        }
        if in_users && indent == 8 {
            if let Some(name) = trimmed.strip_suffix(':') {
                users.push(name.trim_matches('"').to_string());
            }
        }
    }
    if let Some(a) = &active {
        if !users.contains(a) {
            users.push(a.clone());
        }
    }
    (active, users)
}

fn logins_for(account_id: &str) -> (Option<String>, Vec<String>) {
    std::fs::read_to_string(gh_config_dir(account_id).join("hosts.yml"))
        .map(|text| parse_hosts(&text))
        .unwrap_or_default()
}

/// Where a project's GitHub credentials come from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum OwnerLogin {
    /// The project's own workspace already is the owner (or nothing says
    /// otherwise): change nothing.
    Workspace,
    /// Another workspace's gh config has the owner as its active login.
    ConfigDir(PathBuf),
    /// A gh config knows the owner's login, but it isn't the active one there.
    InactiveLogin { config_dir: PathBuf, login: String },
    /// No signed-in login matches the owner.
    NoMatch { owner: String },
}

/// Pick the login for `owner`, preferring the project's own workspace.
pub fn resolve(
    owner: &str,
    project_account: &str,
    accounts: &[(String, Option<String>, Vec<String>, PathBuf)],
) -> OwnerLogin {
    let matches = |login: &str| login.eq_ignore_ascii_case(owner);
    let ordered = accounts
        .iter()
        .filter(|a| a.0 == project_account)
        .chain(accounts.iter().filter(|a| a.0 != project_account));

    let mut inactive = None;
    for (id, active, users, dir) in ordered {
        if active.as_deref().is_some_and(matches) {
            return if id == project_account {
                OwnerLogin::Workspace
            } else {
                OwnerLogin::ConfigDir(dir.clone())
            };
        }
        if inactive.is_none() {
            if let Some(login) = users.iter().find(|u| matches(u)) {
                inactive = Some(OwnerLogin::InactiveLogin {
                    config_dir: dir.clone(),
                    login: login.clone(),
                });
            }
        }
    }
    inactive.unwrap_or(OwnerLogin::NoMatch {
        owner: owner.to_string(),
    })
}

fn known_accounts() -> Vec<(String, Option<String>, Vec<String>, PathBuf)> {
    let state = crate::commands::setup::read_app_state();
    let mut ids: Vec<String> = vec![DEFAULT_ACCOUNT_ID.to_string()];
    ids.extend(
        state
            .accounts
            .iter()
            .map(|a| a.id.clone())
            .filter(|id| id != DEFAULT_ACCOUNT_ID),
    );
    ids.into_iter()
        .map(|id| {
            let (active, users) = logins_for(&id);
            let dir = gh_config_dir(&id);
            (id, active, users, dir)
        })
        .collect()
}

/// How a project resolves right now.
pub fn owner_login(project: &Path) -> OwnerLogin {
    let Some(owner) = project_github_owner(project) else {
        return OwnerLogin::Workspace;
    };
    let account = crate::commands::projects::project_account_id_sync(project);
    resolve(&owner, &account, &known_accounts())
}

/// Adjust a project's workspace env so GitHub calls go out as the project's
/// owner. Agent credentials are untouched.
///
/// When the owner is known but no workspace has a matching login, nothing
/// changes and the call goes out as the workspace's login, which is what
/// happened before this existed; GitHub's own error then says it was refused.
pub fn apply_owner(project: &Path, vars: &mut HashMap<String, String>) {
    match owner_login(project) {
        OwnerLogin::Workspace | OwnerLogin::NoMatch { .. } => {}
        OwnerLogin::ConfigDir(dir) => {
            vars.insert(
                "GH_CONFIG_DIR".to_string(),
                dir.to_string_lossy().into_owned(),
            );
        }
        OwnerLogin::InactiveLogin { config_dir, login } => {
            // gh keeps one token per login; ask for this login's without
            // switching that config's active account under the user.
            let token = crate::commands::github::get_gh_command()
                .env("GH_CONFIG_DIR", &config_dir)
                .args([
                    "auth",
                    "token",
                    "--hostname",
                    "github.com",
                    "--user",
                    &login,
                ])
                .output()
                .ok()
                .filter(|o| o.status.success())
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                .filter(|t| !t.is_empty());
            if let Some(token) = token {
                vars.insert(
                    "GH_CONFIG_DIR".to_string(),
                    config_dir.to_string_lossy().into_owned(),
                );
                vars.insert("GH_TOKEN".to_string(), token);
            }
        }
    }
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubOwnerInfo {
    pub owner: Option<String>,
    /// False only when an owner is known and no signed-in login matches it.
    pub signed_in: bool,
}

/// What the UI needs to warn before a push would go out as the wrong account.
#[tauri::command]
#[tracing::instrument(skip(project_path), fields(project = %project_path))]
pub async fn project_github_owner_info(
    project_path: String,
) -> Result<GithubOwnerInfo, crate::errors::CommandError> {
    let project = crate::utils::validate_project_path(&project_path)?;
    Ok(tokio::task::spawn_blocking(move || {
        let owner = project_github_owner(&project);
        let signed_in = !matches!(owner_login(&project), OwnerLogin::NoMatch { .. });
        GithubOwnerInfo { owner, signed_in }
    })
    .await
    .unwrap_or(GithubOwnerInfo {
        owner: None,
        signed_in: true,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOSTS: &str = "github.com:\n    git_protocol: https\n    users:\n        adambwhitten:\n        acme-agency:\n    user: adambwhitten\n";

    #[test]
    fn hosts_yml_gives_the_active_login_and_every_login() {
        let (active, users) = parse_hosts(HOSTS);
        assert_eq!(active.as_deref(), Some("adambwhitten"));
        assert_eq!(users, vec!["adambwhitten", "acme-agency"]);
    }

    #[test]
    fn other_hosts_are_ignored() {
        let text = "ghe.example.com:\n    user: someone\ngithub.com:\n    user: adam\n";
        assert_eq!(parse_hosts(text).0.as_deref(), Some("adam"));
    }

    fn accounts() -> Vec<(String, Option<String>, Vec<String>, PathBuf)> {
        vec![
            (
                "default".into(),
                Some("adambwhitten".into()),
                vec!["adambwhitten".into(), "acme-agency".into()],
                PathBuf::from("/native"),
            ),
            (
                "acme".into(),
                Some("acme-agency".into()),
                vec!["acme-agency".into()],
                PathBuf::from("/acme"),
            ),
        ]
    }

    #[test]
    fn the_projects_own_workspace_wins_when_it_is_the_owner() {
        assert_eq!(
            resolve("adambwhitten", "default", &accounts()),
            OwnerLogin::Workspace
        );
    }

    #[test]
    fn a_client_project_in_the_personal_workspace_pushes_as_the_client() {
        assert_eq!(
            resolve("acme-agency", "default", &accounts()),
            OwnerLogin::ConfigDir(PathBuf::from("/acme"))
        );
    }

    #[test]
    fn an_inactive_login_is_used_when_no_workspace_has_it_active() {
        let only_default = vec![accounts().remove(0)];
        assert_eq!(
            resolve("acme-agency", "default", &only_default),
            OwnerLogin::InactiveLogin {
                config_dir: PathBuf::from("/native"),
                login: "acme-agency".into()
            }
        );
    }

    #[test]
    fn an_unknown_owner_is_reported() {
        assert_eq!(
            resolve("someone-else", "default", &accounts()),
            OwnerLogin::NoMatch {
                owner: "someone-else".into()
            }
        );
    }
}
