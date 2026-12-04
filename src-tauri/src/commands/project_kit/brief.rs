//! What the Brief popup shows: read straight from the project's committed
//! docs, so it says exactly what everyone's agents read and nothing else.

use std::path::Path;

use serde::Serialize;

use crate::errors::CommandError;

/// How many decisions the popup lists.
const RECENT_DECISIONS: usize = 5;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BriefDecision {
    /// The heading, e.g. "D-004: Footer keeps the newsletter signup".
    pub title: String,
    /// Approved, Proposed, Needs verification or Superseded, as written.
    pub status: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BriefHandoff {
    /// The file name without `.md`, e.g. "adam".
    pub person: String,
    /// The first heading line, which the checkpoint skill writes as a summary.
    pub summary: String,
    /// When the file was last committed, e.g. "2 days ago". None if uncommitted.
    pub updated: Option<String>,
}

/// What the person wrote when the project was set up, read back from
/// docs/PROJECT.md and the links table in docs/README.md, so later edits show.
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BriefSetup {
    /// "Started 2026-10-29 by Adam."
    pub started: Option<String>,
    pub client: Option<String>,
    pub summary: Option<String>,
    pub people: Option<String>,
    pub github_owner: Option<String>,
    /// (label, value) rows from the README links table.
    pub links: Vec<(String, String)>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectBrief {
    /// False when the project has no kit docs at all.
    pub has_docs: bool,
    pub setup: BriefSetup,
    pub current_state: Option<String>,
    pub decisions: Vec<BriefDecision>,
    pub handoffs: Vec<BriefHandoff>,
}

/// The newest decisions in a DECISIONS.md: `## D-###` headings, newest first,
/// skipping the commented-out example.
pub fn parse_decisions(text: &str) -> Vec<BriefDecision> {
    let mut in_comment = false;
    let mut decisions: Vec<BriefDecision> = Vec::new();
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with("<!--") {
            in_comment = !trimmed.contains("-->");
            continue;
        }
        if in_comment {
            in_comment = !trimmed.contains("-->");
            continue;
        }
        if let Some(title) = trimmed.strip_prefix("## ") {
            decisions.push(BriefDecision {
                title: title.trim().to_string(),
                status: None,
            });
        } else if let Some(rest) = trimmed.strip_prefix("**Status:**") {
            if let Some(last) = decisions.last_mut() {
                if last.status.is_none() {
                    last.status = Some(rest.trim().to_string());
                }
            }
        }
    }
    decisions.truncate(RECENT_DECISIONS);
    decisions
}

/// The body under each `## Heading` in a markdown file, by heading.
fn sections(text: &str) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = Vec::new();
    for line in text.lines() {
        if let Some(heading) = line.strip_prefix("## ") {
            out.push((heading.trim().to_string(), String::new()));
        } else if let Some((_, body)) = out.last_mut() {
            body.push_str(line);
            body.push('\n');
        }
    }
    out.into_iter()
        .map(|(h, b)| (h, b.trim().to_string()))
        .collect()
}

/// A field the person actually filled in; skipped ones read "Needs verification."
fn known(value: Option<&String>) -> Option<String> {
    value
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty() && !v.starts_with("Needs verification"))
}

pub fn parse_setup(project_md: &str, readme_md: &str) -> BriefSetup {
    let found = sections(project_md);
    let get = |name: &str| found.iter().find(|(h, _)| h == name).map(|(_, b)| b);
    let started = project_md
        .lines()
        .find(|l| l.starts_with("Started "))
        .map(|l| l.trim().to_string());
    let links = readme_md
        .lines()
        .filter_map(|line| {
            let cells: Vec<&str> = line
                .trim()
                .trim_matches('|')
                .split('|')
                .map(str::trim)
                .collect();
            if cells.len() != 2 || cells[0] == "What" || cells[0].starts_with("---") {
                return None;
            }
            let value = known(Some(&cells[1].to_string()))?;
            Some((cells[0].to_string(), value))
        })
        .collect();
    BriefSetup {
        started,
        client: known(get("Client")),
        summary: known(get("What we are building")),
        people: known(get("People")),
        github_owner: None,
        links,
    }
}

fn last_committed(project: &Path, rel: &str) -> Option<String> {
    let output = crate::utils::git_command_in(project)
        .ok()?
        .args(["log", "-1", "--format=%cr", "--", rel])
        .output()
        .ok()?;
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    (!text.is_empty()).then_some(text)
}

fn handoffs(project: &Path) -> Vec<BriefHandoff> {
    let Ok(entries) = std::fs::read_dir(project.join("docs/handoffs")) else {
        return Vec::new();
    };
    let mut found: Vec<BriefHandoff> = entries
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            let person = name.strip_suffix(".md")?.to_string();
            let text = std::fs::read_to_string(entry.path()).ok()?;
            let summary = text
                .lines()
                .find(|l| l.starts_with("# "))
                .map(|l| l.trim_start_matches("# ").trim().to_string())
                .unwrap_or_default();
            let updated = last_committed(project, &format!("docs/handoffs/{name}"));
            Some(BriefHandoff {
                person,
                summary,
                updated,
            })
        })
        .collect();
    found.sort_by(|a, b| a.person.cmp(&b.person));
    found
}

/// Read the brief for a project.
pub fn read(project: &Path) -> ProjectBrief {
    let docs = project.join("docs");
    let current_state = std::fs::read_to_string(docs.join("CURRENT-STATE.md")).ok();
    let decisions = std::fs::read_to_string(docs.join("DECISIONS.md"))
        .map(|t| parse_decisions(&t))
        .unwrap_or_default();
    let mut setup = parse_setup(
        &std::fs::read_to_string(docs.join("PROJECT.md")).unwrap_or_default(),
        &std::fs::read_to_string(docs.join("README.md")).unwrap_or_default(),
    );
    setup.github_owner = super::github_owner::project_github_owner(project);
    // The owner is shown on its own line; drop the duplicate links row.
    setup.links.retain(|(label, _)| !label.starts_with("Code"));
    ProjectBrief {
        has_docs: current_state.is_some() || docs.join("DECISIONS.md").exists(),
        setup,
        current_state,
        decisions,
        handoffs: handoffs(project),
    }
}

#[tauri::command]
#[tracing::instrument(skip(project_path), fields(project = %project_path))]
pub async fn read_project_brief(project_path: String) -> Result<ProjectBrief, CommandError> {
    let project = crate::utils::validate_project_path(&project_path)?;
    tokio::task::spawn_blocking(move || read(&project))
        .await
        .map_err(|e| CommandError::expected(format!("Couldn't read the brief: {e}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decisions_skip_the_example_and_keep_their_status() {
        let text = "# Decisions\n\n<!--\n## D-001: Example\n**Status:** Proposed\n-->\n\n## D-002: Footer keeps the signup\n**Status:** Approved\n**Date:** 2026-10-29\n\n## D-001: One dataset\n**Status:** Proposed\n";
        assert_eq!(
            parse_decisions(text),
            vec![
                BriefDecision {
                    title: "D-002: Footer keeps the signup".into(),
                    status: Some("Approved".into())
                },
                BriefDecision {
                    title: "D-001: One dataset".into(),
                    status: Some("Proposed".into())
                },
            ]
        );
    }

    #[test]
    fn setup_answers_are_read_back_and_skipped_ones_left_out() {
        let answers = super::super::KitAnswers {
            person: Some("Adam".into()),
            client: Some("Acme".into()),
            summary: Some("A Slack agent for the team".into()),
            figma_url: Some("https://figma.com/x".into()),
            ..Default::default()
        };
        let project = super::super::fill(
            include_str!("../../../project-kit/docs/PROJECT.md"),
            &answers,
        );
        let readme = super::super::fill(
            include_str!("../../../project-kit/docs/README.md"),
            &answers,
        );
        let setup = parse_setup(&project, &readme);
        assert!(setup.started.unwrap().ends_with("by Adam."));
        assert_eq!(setup.client.as_deref(), Some("Acme"));
        assert_eq!(setup.summary.as_deref(), Some("A Slack agent for the team"));
        assert_eq!(setup.people, None);
        assert_eq!(
            setup.links,
            vec![(
                "Design (Figma)".to_string(),
                "https://figma.com/x".to_string()
            )]
        );
    }

    #[test]
    fn a_fresh_kit_has_no_decisions() {
        let template = include_str!("../../../project-kit/docs/DECISIONS.md");
        assert!(parse_decisions(template).is_empty());
    }
}
