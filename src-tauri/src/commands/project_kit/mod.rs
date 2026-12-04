//! The project kit: the files every project starts with so that people and
//! agents share one picture of the work.
//!
//! The kit is plain files committed to the project (rules in `AGENTS.md`,
//! knowledge in `docs/`, skills and a guard hook in `.claude/`), so it works for
//! anyone who opens the repository, in any editor, whether or not they use
//! this app. The sources live in `src-tauri/project-kit/` and are compiled in,
//! so there is no resource path to resolve at runtime.
//!
//! Installing never overwrites. A file that already exists is left alone, and
//! the two instruction files a project may already have (`CLAUDE.md`,
//! `AGENTS.md`) get a marked block appended instead, once.

pub mod brief;
pub mod github_owner;

use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::errors::CommandError;

/// Bumped when the kit's content changes in a way older projects should be
/// offered.
pub const KIT_VERSION: u32 = 2;

/// The committed per-project config the kit writes.
pub const KIT_CONFIG: &str = "project-kit.json";

/// Marks the block appended to an instruction file the project already had.
const BEGIN: &str = "<!-- project-kit -->";
const END: &str = "<!-- /project-kit -->";

/// Written in place of anything the person skipped during setup.
const UNKNOWN: &str = "Needs verification.";

macro_rules! kit_file {
    ($path:literal) => {
        ($path, include_str!(concat!("../../../project-kit/", $path)))
    };
}

/// Every kit file, as (path inside the project, template).
const KIT_FILES: &[(&str, &str)] = &[
    kit_file!("AGENTS.md"),
    kit_file!("CLAUDE.md"),
    kit_file!("project-kit.json"),
    kit_file!("docs/README.md"),
    kit_file!("docs/SETUP.md"),
    kit_file!("docs/PROJECT.md"),
    kit_file!("docs/DECISIONS.md"),
    kit_file!("docs/CURRENT-STATE.md"),
    kit_file!("docs/meetings/.gitkeep"),
    kit_file!("docs/handoffs/.gitkeep"),
    kit_file!(".claude/settings.json"),
    kit_file!(".claude/hooks/guard-git.mjs"),
    kit_file!(".claude/skills/project-brief/SKILL.md"),
    kit_file!(".claude/skills/checkpoint/SKILL.md"),
    kit_file!(".claude/skills/handoff/SKILL.md"),
    kit_file!(".claude/skills/process-meeting/SKILL.md"),
    kit_file!(".claude/skills/merge-to-main/SKILL.md"),
    kit_file!(".github/pull_request_template.md"),
    kit_file!(".gitignore"),
];

/// What the person told us about the project at setup. Everything is optional;
/// a skipped answer is written as "Needs verification." rather than guessed.
#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KitAnswers {
    pub project_name: Option<String>,
    pub person: Option<String>,
    pub github_owner: Option<String>,
    pub client: Option<String>,
    pub summary: Option<String>,
    pub people: Option<String>,
    pub figma_url: Option<String>,
    pub asana_url: Option<String>,
    pub sanity_url: Option<String>,
    pub vercel_url: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum KitFileState {
    /// The kit's file (or its marked block) is there.
    Present,
    /// Not there; installing adds it.
    Missing,
    /// The project has its own file at this path; installing leaves it alone.
    Differs,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KitFileStatus {
    pub path: String,
    pub state: KitFileState,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KitStatus {
    /// The kit version recorded in `project-kit.json`, if the project has one.
    pub kit_version: Option<u32>,
    pub files: Vec<KitFileStatus>,
}

fn answer(value: &Option<String>) -> String {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| UNKNOWN.to_string())
}

fn today() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}

/// Fill a template's `{{placeholders}}`.
pub fn fill(template: &str, answers: &KitAnswers) -> String {
    let owner = answers
        .github_owner
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty());
    let owner_json = owner
        .map(|o| serde_json::Value::String(o.to_string()).to_string())
        .unwrap_or_else(|| "null".to_string());
    let project_name = answers
        .project_name
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .unwrap_or("This project");

    template
        .replace("{{project_name}}", project_name)
        .replace("{{person}}", &answer(&answers.person))
        .replace("{{github_owner_json}}", &owner_json)
        .replace("{{github_owner}}", &answer(&answers.github_owner))
        .replace("{{client}}", &answer(&answers.client))
        .replace("{{summary}}", &answer(&answers.summary))
        .replace("{{people}}", &answer(&answers.people))
        .replace("{{figma_url}}", &answer(&answers.figma_url))
        .replace("{{asana_url}}", &answer(&answers.asana_url))
        .replace("{{sanity_url}}", &answer(&answers.sanity_url))
        .replace("{{vercel_url}}", &answer(&answers.vercel_url))
        .replace("{{sanity_dataset}}", "production")
        .replace("{{kit_version}}", &KIT_VERSION.to_string())
        .replace("{{date}}", &today())
}

/// Whether an existing instruction file already carries what the kit needs.
fn instruction_file_has_kit(path: &str, text: &str) -> bool {
    match path {
        "CLAUDE.md" => text.contains("@AGENTS.md") || text.contains(BEGIN),
        "AGENTS.md" => text.contains(BEGIN) || text.contains("## Merging into main"),
        _ => true,
    }
}

/// What a project already has of the kit.
pub fn status_of(project: &Path) -> KitStatus {
    let files = KIT_FILES
        .iter()
        .map(|(path, _)| {
            let full = project.join(path);
            let state = if !full.exists() {
                KitFileState::Missing
            } else if matches!(*path, "CLAUDE.md" | "AGENTS.md") {
                let text = std::fs::read_to_string(&full).unwrap_or_default();
                if instruction_file_has_kit(path, &text) {
                    KitFileState::Present
                } else {
                    KitFileState::Differs
                }
            } else if *path == ".claude/settings.json" {
                let text = std::fs::read_to_string(&full).unwrap_or_default();
                if text.contains("guard-git.mjs") {
                    KitFileState::Present
                } else {
                    KitFileState::Differs
                }
            } else {
                KitFileState::Present
            };
            KitFileStatus {
                path: (*path).to_string(),
                state,
            }
        })
        .collect();
    KitStatus {
        kit_version: read_config(project).and_then(|c| c.kit_version),
        files,
    }
}

/// `project-kit.json`, as far as anything reads it.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KitConfig {
    pub kit_version: Option<u32>,
    #[serde(default)]
    pub github: KitGithub,
}

#[derive(Debug, Default, Deserialize)]
pub struct KitGithub {
    pub owner: Option<String>,
}

pub fn read_config(project: &Path) -> Option<KitConfig> {
    let text = std::fs::read_to_string(project.join(KIT_CONFIG)).ok()?;
    serde_json::from_str(&text).ok()
}

/// Append `body` to `existing` inside the kit's marked block.
fn with_block(existing: &str, body: &str) -> String {
    let separator = if existing.is_empty() || existing.ends_with("\n\n") {
        ""
    } else if existing.ends_with('\n') {
        "\n"
    } else {
        "\n\n"
    };
    format!("{existing}{separator}{BEGIN}\n{}\n{END}\n", body.trim_end())
}

/// The kit's rules without their title line, for appending to a project's own
/// `AGENTS.md`.
fn agents_rules(filled: &str) -> String {
    filled
        .lines()
        .skip_while(|line| line.starts_with("# ") || line.trim().is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

/// The kit's safety check, kept current in every project that has it.
const GUARD_HOOK: &str = ".claude/hooks/guard-git.mjs";

/// A line only the kit's own hook carries.
const GUARD_HOOK_MARK: &str = "Asks before the few commands that are hard to take back";

/// Record the current kit version in an existing `project-kit.json`.
fn bump_kit_version(existing: &str) -> Option<String> {
    let mut value: serde_json::Value = serde_json::from_str(existing).ok()?;
    if value.get("kitVersion").and_then(|v| v.as_u64()) == Some(u64::from(KIT_VERSION)) {
        return None;
    }
    value
        .as_object_mut()?
        .insert("kitVersion".into(), KIT_VERSION.into());
    let mut text = serde_json::to_string_pretty(&value).ok()?;
    text.push('\n');
    Some(text)
}

/// Kit version 1 also checked every Sanity tool call, which asked once per
/// document in a batch. Drop that entry from settings the kit wrote.
fn without_sanity_tool_check(settings: &mut serde_json::Value) -> bool {
    let Some(pre) = settings
        .pointer_mut("/hooks/PreToolUse")
        .and_then(|v| v.as_array_mut())
    else {
        return false;
    };
    let before = pre.len();
    pre.retain(|entry| {
        let matcher = entry["matcher"].as_str().unwrap_or_default();
        !(matcher.contains("anity") && entry.to_string().contains("guard-git.mjs"))
    });
    pre.len() != before
}

/// Merge the kit's agent settings into a project's own `.claude/settings.json`.
///
/// Adds the guard hook and turns AI attribution off, keeping everything the
/// project already set (an attribution choice it made stays). Returns `None`
/// when there is nothing to add, or when the file isn't JSON a person should
/// be left to fix by hand.
pub fn merge_settings(existing: &str, kit: &str) -> Option<String> {
    use serde_json::{Map, Value};
    if existing.contains("guard-git.mjs") {
        let mut settings: serde_json::Value = serde_json::from_str(existing).ok()?;
        if !without_sanity_tool_check(&mut settings) {
            return None;
        }
        let mut text = serde_json::to_string_pretty(&settings).ok()?;
        text.push('\n');
        return Some(text);
    }
    let mut ours: Value = if existing.trim().is_empty() {
        Value::Object(Map::new())
    } else {
        serde_json::from_str(existing).ok()?
    };
    let kit: Value = serde_json::from_str(kit).ok()?;
    let target = ours.as_object_mut()?;
    for key in ["includeCoAuthoredBy", "attribution"] {
        if let Some(value) = kit.get(key) {
            target.entry(key).or_insert_with(|| value.clone());
        }
    }
    let kit_entries = kit["hooks"]["PreToolUse"].as_array()?.clone();
    let hooks = target
        .entry("hooks")
        .or_insert_with(|| Value::Object(Map::new()))
        .as_object_mut()?;
    let pre = hooks
        .entry("PreToolUse")
        .or_insert_with(|| Value::Array(Vec::new()))
        .as_array_mut()?;
    pre.extend(kit_entries);
    let mut text = serde_json::to_string_pretty(&ours).ok()?;
    text.push('\n');
    Some(text)
}

/// Write every missing kit file. Returns the paths it wrote or changed.
pub fn install(project: &Path, answers: &KitAnswers) -> Result<Vec<String>, CommandError> {
    let mut written = Vec::new();
    for (path, template) in KIT_FILES {
        let full = project.join(path);
        let filled = fill(template, answers);
        if full.exists() {
            // Files the kit owns outright are brought up to date, as long as
            // they are still the kit's (a project that rewrote one keeps it).
            if *path == GUARD_HOOK {
                let existing = std::fs::read_to_string(&full)?;
                if existing != filled && existing.contains(GUARD_HOOK_MARK) {
                    std::fs::write(&full, &filled)?;
                    written.push((*path).to_string());
                }
                continue;
            }
            if *path == KIT_CONFIG {
                let existing = std::fs::read_to_string(&full)?;
                if let Some(updated) = bump_kit_version(&existing) {
                    std::fs::write(&full, updated)?;
                    written.push((*path).to_string());
                }
                continue;
            }
            if *path == ".claude/settings.json" {
                let existing = std::fs::read_to_string(&full)?;
                if let Some(merged) = merge_settings(&existing, &filled) {
                    std::fs::write(&full, merged)?;
                    written.push((*path).to_string());
                }
                continue;
            }
            if !matches!(*path, "CLAUDE.md" | "AGENTS.md") {
                continue;
            }
            let existing = std::fs::read_to_string(&full)?;
            if instruction_file_has_kit(path, &existing) {
                continue;
            }
            let body = if *path == "CLAUDE.md" {
                "@AGENTS.md\n\nThe team rules in AGENTS.md win wherever this file disagrees with them."
                    .to_string()
            } else {
                agents_rules(&filled)
            };
            std::fs::write(&full, with_block(&existing, &body))?;
        } else {
            if let Some(parent) = full.parent() {
                std::fs::create_dir_all(parent)?;
            }
            std::fs::write(&full, filled)?;
        }
        written.push((*path).to_string());
    }
    Ok(written)
}

/// What the kit is missing in this project.
#[tauri::command]
#[tracing::instrument(skip(project_path), fields(project = %project_path))]
pub async fn project_kit_status(project_path: String) -> Result<KitStatus, CommandError> {
    let project = crate::utils::validate_project_path(&project_path)?;
    Ok(status_of(&project))
}

/// Add the kit's missing files to a project. Never overwrites.
#[tauri::command]
#[tracing::instrument(skip(project_path, answers), fields(project = %project_path))]
pub async fn install_project_kit(
    project_path: String,
    answers: KitAnswers,
) -> Result<Vec<String>, CommandError> {
    let project = crate::utils::validate_project_path(&project_path)?;
    let written = install(&project, &answers)?;
    tracing::info!(count = written.len(), "installed project kit files");
    Ok(written)
}

/// Start git for a new project: a `main` branch, the person's name on their
/// commits, and a first commit holding everything the project started with.
///
/// The name is repo-local, so the commits read as that person whatever the
/// machine's global git says. A project that already has git keeps its
/// history; only a missing name is filled in.
#[tauri::command]
#[tracing::instrument(skip(project_path), fields(project = %project_path))]
pub async fn init_project_repo(project_path: String, person: String) -> Result<bool, CommandError> {
    let project = crate::utils::validate_project_path(&project_path)?;
    let person = person.trim().to_string();

    tokio::task::spawn_blocking(move || -> Result<bool, CommandError> {
        let git = |args: &[&str]| -> Result<std::process::Output, CommandError> {
            let mut cmd = crate::utils::git_command_in(&project)?;
            cmd.args(args);
            Ok(cmd.output()?)
        };

        let fresh = !project.join(".git").exists();
        if fresh {
            let out = git(&["init", "-b", "main"])?;
            if !out.status.success() {
                return Err(CommandError::expected(format!(
                    "Couldn't start git for this project: {}",
                    String::from_utf8_lossy(&out.stderr).trim()
                )));
            }
        }

        let has_name = git(&["config", "--local", "user.name"])?.status.success();
        if !person.is_empty() && (fresh || !has_name) {
            git(&["config", "--local", "user.name", &person])?;
        }
        // The email comes from the GitHub login this project resolves to, so
        // GitHub links the commits to that person. Best-effort: without it
        // git falls back to the machine's global email.
        if let Err(error) = crate::commands::github::ensure_git_identity(&project) {
            tracing::warn!(%error, "couldn't set the repo's git email from GitHub");
        }

        if !fresh {
            return Ok(false);
        }
        crate::commands::git::git_stage_and_commit(&project, "Start project")
    })
    .await
    .map_err(|e| CommandError::expected(format!("Couldn't start git: {e}")))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn answers() -> KitAnswers {
        KitAnswers {
            project_name: Some("Beacon".into()),
            person: Some("Adam".into()),
            github_owner: Some("acme-agency".into()),
            client: Some("Beacon".into()),
            ..Default::default()
        }
    }

    #[test]
    fn every_placeholder_is_filled() {
        for (path, template) in KIT_FILES {
            let filled = fill(template, &answers());
            assert!(!filled.contains("{{"), "{path} still has a placeholder");
        }
    }

    #[test]
    fn skipped_answers_say_needs_verification_rather_than_guessing() {
        let filled = fill("{{summary}} / {{figma_url}}", &KitAnswers::default());
        assert_eq!(filled, "Needs verification. / Needs verification.");
    }

    #[test]
    fn the_config_is_valid_json_with_the_owner() {
        let (_, template) = KIT_FILES.iter().find(|(p, _)| *p == KIT_CONFIG).unwrap();
        let value: serde_json::Value = serde_json::from_str(&fill(template, &answers())).unwrap();
        assert_eq!(value["github"]["owner"], "acme-agency");
        assert_eq!(value["kitVersion"], KIT_VERSION);

        let none: serde_json::Value =
            serde_json::from_str(&fill(template, &KitAnswers::default())).unwrap();
        assert!(none["github"]["owner"].is_null());
    }

    #[test]
    fn the_kit_has_no_em_dashes_and_no_ai_attribution() {
        for (path, template) in KIT_FILES {
            assert!(!template.contains('\u{2014}'), "{path} has an em dash");
            assert!(
                !template.contains("Ship Studio"),
                "{path} names Ship Studio"
            );
        }
    }

    #[test]
    fn installing_writes_everything_into_an_empty_project() {
        let dir = tempfile::tempdir().unwrap();
        let written = install(dir.path(), &answers()).unwrap();
        assert_eq!(written.len(), KIT_FILES.len());
        assert!(status_of(dir.path())
            .files
            .iter()
            .all(|f| f.state == KitFileState::Present));
        assert_eq!(status_of(dir.path()).kit_version, Some(KIT_VERSION));
    }

    #[test]
    fn installing_never_overwrites_and_appends_the_block_once() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("CLAUDE.md"), "# Our rules\n").unwrap();
        std::fs::create_dir_all(dir.path().join("docs")).unwrap();
        std::fs::write(dir.path().join("docs/PROJECT.md"), "mine").unwrap();

        assert_eq!(
            status_of(dir.path()).files[1].state,
            KitFileState::Differs,
            "CLAUDE.md without the import should be reported"
        );

        install(dir.path(), &answers()).unwrap();
        install(dir.path(), &answers()).unwrap();

        let claude = std::fs::read_to_string(dir.path().join("CLAUDE.md")).unwrap();
        assert!(claude.starts_with("# Our rules\n"));
        assert_eq!(claude.matches(BEGIN).count(), 1);
        assert!(claude.contains("@AGENTS.md"));
        assert_eq!(
            std::fs::read_to_string(dir.path().join("docs/PROJECT.md")).unwrap(),
            "mine"
        );
    }

    #[test]
    fn an_existing_settings_file_gets_the_guard_hook_merged_in() {
        let kit = KIT_FILES
            .iter()
            .find(|(p, _)| *p == ".claude/settings.json")
            .unwrap()
            .1;
        let empty = merge_settings("", kit).unwrap();
        assert!(empty.contains("guard-git.mjs"));

        let theirs = r#"{"permissions":{"allow":["Bash(npm run *)"]},"includeCoAuthoredBy":true}"#;
        let merged: serde_json::Value =
            serde_json::from_str(&merge_settings(theirs, kit).unwrap()).unwrap();
        assert_eq!(merged["permissions"]["allow"][0], "Bash(npm run *)");
        assert_eq!(merged["includeCoAuthoredBy"], true, "their choice stays");
        assert_eq!(merged["hooks"]["PreToolUse"].as_array().unwrap().len(), 1);

        assert!(merge_settings(&merge_settings(theirs, kit).unwrap(), kit).is_none());
        assert!(merge_settings("{ not json", kit).is_none());
    }

    #[test]
    fn an_older_kit_is_brought_up_to_date() {
        let dir = tempfile::tempdir().unwrap();
        install(dir.path(), &answers()).unwrap();
        let hook = dir.path().join(GUARD_HOOK);
        std::fs::write(&hook, format!("// {GUARD_HOOK_MARK}\nold")).unwrap();
        let settings = dir.path().join(".claude/settings.json");
        std::fs::write(
            &settings,
            r#"{"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"command":"node guard-git.mjs"}]},{"matcher":"mcp__.*[Ss]anity.*","hooks":[{"command":"node guard-git.mjs"}]}]}}"#,
        )
        .unwrap();
        std::fs::write(dir.path().join(KIT_CONFIG), r#"{"kitVersion":1}"#).unwrap();

        let written = install(dir.path(), &answers()).unwrap();
        assert!(written.contains(&GUARD_HOOK.to_string()));
        assert!(!std::fs::read_to_string(&hook).unwrap().contains("\nold"));
        let after = std::fs::read_to_string(&settings).unwrap();
        assert!(
            !after.contains("anity"),
            "the per-tool Sanity check is gone"
        );
        assert!(after.contains("Bash"));
        assert_eq!(status_of(dir.path()).kit_version, Some(KIT_VERSION));

        // A hook the project wrote itself is left alone.
        std::fs::write(&hook, "// ours").unwrap();
        install(dir.path(), &answers()).unwrap();
        assert_eq!(std::fs::read_to_string(&hook).unwrap(), "// ours");
    }

    #[test]
    fn an_existing_agents_md_gets_the_rules_appended() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("AGENTS.md"), "# Theirs\n\nUse tabs.\n").unwrap();
        install(dir.path(), &answers()).unwrap();
        let agents = std::fs::read_to_string(dir.path().join("AGENTS.md")).unwrap();
        assert!(agents.starts_with("# Theirs\n\nUse tabs.\n"));
        assert!(agents.contains("## Merging into main"));
        assert_eq!(agents.matches("# Beacon").count(), 0);
    }
}
