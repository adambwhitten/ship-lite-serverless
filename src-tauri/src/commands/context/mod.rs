//! # Context
//!
//! Outside context for a project — client meetings (Wispr Flow or transcript
//! files), pasted emails and notes, links, screenshots and documents — kept
//! privately in `<project>/.shiplite/context/`.
//!
//! - One markdown record per item, plus `INDEX.md` and a living
//!   `PROJECT-BRIEF.md` the agent maintains. Images and PDFs sit in `files/`
//!   and get a written summary (by the project's own agent CLI) in their record.
//! - Never committed: `.shiplite/` is git-ignored, and if a repo doesn't
//!   ignore it yet we add it to `.git/info/exclude` (local-only) rather than
//!   editing the client's `.gitignore`.
//! - The agent finds them through the `shiplite-context` skill and the
//!   `context_*` tools on the agent bridge (`bridge.rs`).
//! - Projects from before Context kept meetings in `.shiplite/meetings/`;
//!   those move here the first time the folder is read.

pub mod bridge;
pub mod render;
pub mod skill;
pub mod suggest;
pub mod wispr;

use crate::errors::CommandError;
use crate::utils::validate_project_path;
use render::{parse_record, render_index, render_meeting, yaml_str, ContextItem, BRIEF_TEMPLATE};
use serde::Serialize;
use std::path::{Path, PathBuf};
use wispr::WisprMeeting;

pub const CONTEXT_DIR: &str = ".shiplite/context";
const LEGACY_MEETINGS_DIR: &str = ".shiplite/meetings";
pub const FILES_DIR: &str = "files";
pub const INDEX_FILE: &str = "INDEX.md";
pub const BRIEF_FILE: &str = "PROJECT-BRIEF.md";
/// Largest image/PDF accepted into a project's context.
const MAX_ATTACHMENT_BYTES: usize = 25 * 1024 * 1024;
const SUMMARY_TIMEOUT_SECS: u64 = 120;

pub fn context_dir(project: &Path) -> PathBuf {
    project.join(CONTEXT_DIR)
}

/// A record's file name, checked so it can only ever name a file directly in
/// the meetings folder.
fn safe_file(name: &str) -> Result<&str, CommandError> {
    let ok = !name.is_empty()
        && name.ends_with(".md")
        && !name.starts_with('.')
        && !name.contains(['/', '\\'])
        && name != INDEX_FILE
        && name != BRIEF_FILE;
    if ok {
        Ok(name)
    } else {
        Err(CommandError::Validation {
            field: "file".into(),
            reason: "Not a context item in this project".into(),
        })
    }
}

/// Keep `.shiplite/` out of git without touching a committed file.
async fn ensure_private(project: &Path) {
    let ignored_by_gitignore = tokio::fs::read_to_string(project.join(".gitignore"))
        .await
        .map(|text| {
            text.lines().any(|l| {
                l.trim().trim_start_matches('/') == ".shiplite/"
                    || l.trim().trim_start_matches('/') == ".shiplite"
            })
        })
        .unwrap_or(false);
    if ignored_by_gitignore {
        return;
    }
    let exclude = project.join(".git/info/exclude");
    if !project.join(".git").is_dir() {
        return;
    }
    let current = tokio::fs::read_to_string(&exclude)
        .await
        .unwrap_or_default();
    if current.lines().any(|l| l.trim() == ".shiplite/") {
        return;
    }
    if let Some(parent) = exclude.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }
    let mut next = current;
    if !next.is_empty() && !next.ends_with('\n') {
        next.push('\n');
    }
    next.push_str("# Ship Lite: private project data (client context, screenshots)\n.shiplite/\n");
    let _ = tokio::fs::write(&exclude, next).await;
}

/// Move a pre-Context `.shiplite/meetings/` folder into `context/`. Files
/// already present in `context/` win; the old folder goes only once empty.
async fn migrate_legacy(project: &Path) {
    let legacy = project.join(LEGACY_MEETINGS_DIR);
    let Ok(mut entries) = tokio::fs::read_dir(&legacy).await else {
        return;
    };
    let dir = context_dir(project);
    if tokio::fs::create_dir_all(&dir).await.is_err() {
        return;
    }
    while let Ok(Some(entry)) = entries.next_entry().await {
        let name = entry.file_name();
        let target = dir.join(&name);
        // The index is regenerated from the records; the old one is stale.
        if name == INDEX_FILE || target.exists() {
            let _ = tokio::fs::remove_file(entry.path()).await;
            continue;
        }
        if tokio::fs::rename(entry.path(), &target).await.is_err() {
            tracing::warn!(file = ?name, "couldn't move meeting record into context/");
        }
    }
    let _ = tokio::fs::remove_dir(&legacy).await; // only succeeds when empty
    let records = read_dir_records(&dir).await;
    let _ = tokio::fs::write(dir.join(INDEX_FILE), render_index(&records)).await;
}

async fn prepare(project: &Path) -> Result<PathBuf, CommandError> {
    migrate_legacy(project).await;
    let dir = context_dir(project);
    tokio::fs::create_dir_all(&dir).await?;
    ensure_private(project).await;
    let brief = dir.join(BRIEF_FILE);
    if !brief.exists() {
        tokio::fs::write(&brief, BRIEF_TEMPLATE).await?;
    }
    Ok(dir)
}

/// Every item in the project, newest first.
pub async fn read_records(project: &Path) -> Vec<ContextItem> {
    migrate_legacy(project).await;
    read_dir_records(&context_dir(project)).await
}

async fn read_dir_records(dir: &Path) -> Vec<ContextItem> {
    let mut records = Vec::new();
    let Ok(mut entries) = tokio::fs::read_dir(dir).await else {
        return records;
    };
    while let Ok(Some(entry)) = entries.next_entry().await {
        let name = entry.file_name().to_string_lossy().to_string();
        if safe_file(&name).is_err() {
            continue;
        }
        if let Ok(text) = tokio::fs::read_to_string(entry.path()).await {
            records.push(parse_record(&name, &text));
        }
    }
    records.sort_by(|a, b| b.date.cmp(&a.date).then(a.title.cmp(&b.title)));
    records
}

async fn rebuild_index(project: &Path) -> Result<Vec<ContextItem>, CommandError> {
    let records = read_records(project).await;
    tokio::fs::write(
        context_dir(project).join(INDEX_FILE),
        render_index(&records),
    )
    .await?;
    Ok(records)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WisprMeetingList {
    pub meetings: Vec<WisprMeeting>,
    /// Ids the picker should show under "Suggested", best first.
    pub suggested: Vec<String>,
    /// Ids already saved in this project.
    pub imported: Vec<String>,
}

/// Recent Wispr Flow meetings, with suggestions for `project_path`.
#[tauri::command]
#[tracing::instrument]
pub async fn wispr_list_meetings(
    project_path: String,
    search: Option<String>,
    limit: Option<u32>,
) -> Result<WisprMeetingList, CommandError> {
    let project = validate_project_path(&project_path)?;
    let meetings = wispr::list_meetings(search.as_deref(), limit.unwrap_or(80)).await?;
    let records = read_records(&project).await;
    let known_people: Vec<String> = records
        .iter()
        .flat_map(|r| r.participants.clone())
        .collect();
    let name = project
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let suggested = suggest::suggest(&meetings, &name, &known_people)
        .into_iter()
        .map(|i| meetings[i].id.clone())
        .collect();
    Ok(WisprMeetingList {
        imported: records.into_iter().filter_map(|r| r.wispr_id).collect(),
        suggested,
        meetings,
    })
}

/// The project's context items, newest first.
#[tauri::command]
#[tracing::instrument]
pub async fn list_project_context(project_path: String) -> Result<Vec<ContextItem>, CommandError> {
    let project = validate_project_path(&project_path)?;
    Ok(read_records(&project).await)
}

/// Copy Wispr meetings into the project. Re-importing refreshes a record.
#[tauri::command]
#[tracing::instrument]
pub async fn import_wispr_meetings(
    project_path: String,
    meeting_ids: Vec<String>,
) -> Result<Vec<ContextItem>, CommandError> {
    let project = validate_project_path(&project_path)?;
    let dir = prepare(&project).await?;
    let existing = read_records(&project).await;
    let mut written = Vec::new();
    for id in meeting_ids {
        let source = wispr::load_meeting(&id).await?;
        // A meeting renamed in Wispr keeps its record: replace the old file.
        if let Some(old) = existing
            .iter()
            .find(|r| r.wispr_id.as_deref() == Some(id.as_str()))
        {
            let _ = tokio::fs::remove_file(dir.join(&old.file)).await;
        }
        let file = render::file_name(&source);
        let markdown = render_meeting(&source);
        tokio::fs::write(dir.join(&file), &markdown).await?;
        written.push(parse_record(&file, &markdown));
    }
    rebuild_index(&project).await?;
    Ok(written)
}

fn today() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}

/// A record name that doesn't collide with an existing item.
fn unique_file(dir: &Path, date: &str, title: &str) -> String {
    let base = format!("{}-{}", date, render::slugify(title));
    let mut name = format!("{base}.md");
    let mut n = 2;
    while dir.join(&name).exists() {
        name = format!("{base}-{n}.md");
        n += 1;
    }
    name
}

fn record_markdown(
    kind: &str,
    title: &str,
    date: &str,
    extra_frontmatter: &[(&str, String)],
    body: &str,
) -> String {
    let mut out = format!(
        "---\ntype: {kind}\ntitle: {}\ndate: {date}\n",
        yaml_str(title)
    );
    for (key, value) in extra_frontmatter {
        out.push_str(&format!("{key}: {value}\n"));
    }
    out.push_str(&format!("---\n\n# {title}\n\n{body}"));
    if !out.ends_with('\n') {
        out.push('\n');
    }
    out
}

/// Title for pasted text: an email's Subject, else its first meaningful line.
pub fn derive_title(text: &str) -> String {
    let subject = text.lines().find_map(|l| {
        let l = l.trim();
        l.strip_prefix("Subject:")
            .or_else(|| l.strip_prefix("subject:"))
            .map(str::trim)
            .filter(|v| !v.is_empty())
    });
    let line = subject.unwrap_or_else(|| {
        text.lines()
            .map(|l| l.trim().trim_start_matches(['#', '-', '*', '>', ' ']))
            .find(|l| !l.is_empty())
            .unwrap_or("Note")
    });
    let title: String = line.chars().take(80).collect();
    title.trim().to_string()
}

/// A paste that is nothing but a URL is a link, not a note.
pub fn as_link(text: &str) -> Option<&str> {
    let t = text.trim();
    let is_url =
        (t.starts_with("https://") || t.starts_with("http://")) && !t.contains(char::is_whitespace);
    is_url.then_some(t)
}

/// Add pasted text (an email, a Slack thread, notes) or a link.
#[tauri::command]
#[tracing::instrument(skip(text))]
pub async fn add_context_note(
    project_path: String,
    text: String,
    title: Option<String>,
) -> Result<ContextItem, CommandError> {
    let project = validate_project_path(&project_path)?;
    let text = text.trim();
    if text.is_empty() {
        return Err(CommandError::Validation {
            field: "text".into(),
            reason: "Nothing to add.".into(),
        });
    }
    let dir = prepare(&project).await?;
    let date = today();
    let (kind, title, body) = if let Some(url) = as_link(text) {
        let title = title.filter(|t| !t.trim().is_empty()).unwrap_or_else(|| {
            url.trim_start_matches("https://")
                .trim_start_matches("http://")
                .to_string()
        });
        ("link", title, format!("## Content\n\n<{url}>\n"))
    } else {
        let title = title
            .filter(|t| !t.trim().is_empty())
            .unwrap_or_else(|| derive_title(text));
        ("note", title, format!("## Content\n\n{text}\n"))
    };
    let file = unique_file(&dir, &date, &title);
    let markdown = record_markdown(kind, &title, &date, &[("source", "paste".into())], &body);
    tokio::fs::write(dir.join(&file), &markdown).await?;
    rebuild_index(&project).await?;
    Ok(parse_record(&file, &markdown))
}

#[derive(Debug, PartialEq, Eq)]
enum FileRoute {
    /// Read as text: transcripts become meetings, the rest notes.
    Text {
        meeting: bool,
    },
    Image,
    Pdf,
}

fn route(name: &str) -> Option<FileRoute> {
    let ext = Path::new(name)
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())?;
    Some(match ext.as_str() {
        "vtt" | "srt" => FileRoute::Text { meeting: true },
        "md" | "markdown" | "txt" | "eml" => FileRoute::Text { meeting: false },
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "heic" => FileRoute::Image,
        "pdf" => FileRoute::Pdf,
        _ => return None,
    })
}

/// Add a dropped/uploaded/pasted file: `path` (drag-drop, picker) or
/// `base64` + `name` (a pasted screenshot). Images and PDFs are stored in
/// `files/` and come back with `summaryState: "pending"` — call
/// `summarize_context_item` next.
#[tauri::command]
#[tracing::instrument(skip(base64))]
pub async fn add_context_file(
    project_path: String,
    path: Option<String>,
    name: Option<String>,
    base64: Option<String>,
) -> Result<ContextItem, CommandError> {
    use base64::Engine as _;
    let project = validate_project_path(&project_path)?;
    let name = name
        .or_else(|| {
            path.as_deref()
                .and_then(|p| Path::new(p).file_name())
                .map(|n| n.to_string_lossy().to_string())
        })
        .unwrap_or_else(|| "pasted.png".to_string());
    let unsupported = || CommandError::Validation {
        field: "file".into(),
        reason: format!("{name}: add text, transcripts (.vtt), images or PDFs."),
    };
    let route = route(&name).ok_or_else(unsupported)?;
    let bytes = match (&path, &base64) {
        (Some(p), _) => tokio::fs::read(p).await?,
        (None, Some(b)) => base64::engine::general_purpose::STANDARD
            .decode(b.trim())
            .map_err(|_| CommandError::expected("That pasted image couldn't be read."))?,
        (None, None) => return Err(unsupported()),
    };
    if bytes.len() > MAX_ATTACHMENT_BYTES {
        return Err(CommandError::expected(format!(
            "{name} is over 25 MB — too large to add as context."
        )));
    }
    let dir = prepare(&project).await?;
    let stem = Path::new(&name)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".into());
    let date = today();

    let (file, markdown) = match route {
        FileRoute::Text { meeting } => {
            let text = String::from_utf8_lossy(&bytes).to_string();
            let title = if meeting {
                stem.clone()
            } else {
                derive_title(&text)
            };
            let file = unique_file(&dir, &date, &title);
            let (kind, heading) = if meeting {
                ("meeting", "Transcript")
            } else {
                ("note", "Content")
            };
            let body = format!("## {heading}\n\n{}\n", text.trim());
            let md = record_markdown(kind, &title, &date, &[("source", yaml_str(&name))], &body);
            (file, md)
        }
        FileRoute::Image | FileRoute::Pdf => {
            let is_image = route == FileRoute::Image;
            let files = dir.join(FILES_DIR);
            tokio::fs::create_dir_all(&files).await?;
            let ext = Path::new(&name)
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            let file = unique_file(&dir, &date, &stem);
            let attachment_name = format!("{}.{ext}", file.trim_end_matches(".md"));
            let attachment_path = files.join(&attachment_name);
            tokio::fs::write(&attachment_path, &bytes).await?;
            let mut attachment = format!("{FILES_DIR}/{attachment_name}");
            // HEIC isn't readable by the agent or the webview: convert to PNG.
            if ext == "heic" {
                let png = attachment_path.with_extension("png");
                let mut cmd = crate::utils::create_command("/usr/bin/sips");
                cmd.args(["-s", "format", "png"])
                    .arg(&attachment_path)
                    .arg("--out")
                    .arg(&png);
                let converted = crate::external_command::run_with_timeout(
                    tokio::process::Command::from(cmd),
                    "sips",
                    30,
                )
                .await
                .is_ok_and(|o| o.status.success());
                if converted {
                    let _ = tokio::fs::remove_file(&attachment_path).await;
                    attachment = format!(
                        "{FILES_DIR}/{}",
                        file.trim_end_matches(".md").to_string() + ".png"
                    );
                }
            }
            let kind = if is_image { "image" } else { "file" };
            let body = format!("![{stem}]({attachment})\n\n## Summary\n\n_Summarizing…_\n");
            let md = record_markdown(
                kind,
                &stem,
                &date,
                &[
                    ("source", yaml_str(&name)),
                    ("attachment", yaml_str(&attachment)),
                    ("summary", "pending".into()),
                ],
                &body,
            );
            (file, md)
        }
    };
    tokio::fs::write(dir.join(&file), &markdown).await?;
    rebuild_index(&project).await?;
    Ok(parse_record(&file, &markdown))
}

const SUMMARY_PROMPT: &str =
    "Read the attached file at the path below. It is outside context for a \
web project (a screenshot of an email or feedback, a design, a brief or a document). Write a \
summary a developer can act on, in markdown, with no preamble: first one sentence saying what it \
is; then the key text verbatim where it matters (requests, copy, numbers, dates, names); then \
bullets for any requests, decisions or open questions. Do not edit any files.\n\nFile: ";

fn write_summary_state(markdown: &str, state: &str, summary: Option<&str>) -> String {
    let mut out = String::new();
    let mut in_front = false;
    for (i, line) in markdown.lines().enumerate() {
        if i == 0 && line == "---" {
            in_front = true;
        } else if in_front && line == "---" {
            in_front = false;
        } else if in_front && line.starts_with("summary:") {
            out.push_str(&format!("summary: {state}\n"));
            continue;
        }
        out.push_str(line);
        out.push('\n');
    }
    if let Some(summary) = summary {
        let marker = "## Summary\n\n";
        if let Some(i) = out.find(marker) {
            out.truncate(i + marker.len());
            out.push_str(summary.trim());
            out.push('\n');
        }
    }
    out
}

/// Write a summary for an image/PDF item using the project's own agent CLI
/// (billed to that project's workspace plan). Failure marks the item
/// `summary: failed` — the item itself is never lost.
#[tauri::command]
#[tracing::instrument]
pub async fn summarize_context_item(
    project_path: String,
    file: String,
) -> Result<ContextItem, CommandError> {
    let project = validate_project_path(&project_path)?;
    let file = safe_file(&file)?.to_string();
    let dir = context_dir(&project);
    let record_path = dir.join(&file);
    let markdown = tokio::fs::read_to_string(&record_path).await?;
    let item = parse_record(&file, &markdown);
    let Some(attachment) = item.attachment.clone() else {
        return Ok(item);
    };
    let attachment_path = dir.join(&attachment);
    let inside = attachment.starts_with(&format!("{FILES_DIR}/"))
        && !attachment.contains("..")
        && attachment_path.is_file();
    if !inside {
        return Err(CommandError::expected("This item's file is missing."));
    }

    let summary = run_summary(&project, &dir, &attachment_path).await;
    let updated = match &summary {
        Ok(text) => write_summary_state(&markdown, "done", Some(text)),
        Err(e) => {
            tracing::warn!(file = %file, error = %e, "context summary failed");
            write_summary_state(&markdown, "failed", Some("_Couldn't summarize this file. Retry from the Context panel, or ask the agent to open it._"))
        }
    };
    tokio::fs::write(&record_path, &updated).await?;
    rebuild_index(&project).await?;
    Ok(parse_record(&file, &updated))
}

async fn run_summary(
    project: &Path,
    cwd: &Path,
    attachment: &Path,
) -> Result<String, CommandError> {
    let binary = crate::commands::claude::find_binary_by_name("claude")
        .ok_or_else(|| CommandError::expected("Claude Code isn't installed."))?;
    let mut cmd = crate::utils::create_command(binary);
    cmd.args(["-p", "--output-format", "text", "--allowedTools", "Read"])
        .current_dir(cwd)
        .env("PATH", crate::utils::get_extended_path())
        .envs(crate::commands::accounts::get_env_vars_for_project(project));
    for key in crate::commands::accounts::BILLING_ENV_VARS {
        cmd.env_remove(key);
    }
    let prompt = format!("{SUMMARY_PROMPT}{}", attachment.display());
    let output = crate::external_command::run_with_timeout_stdin(
        tokio::process::Command::from(cmd),
        &prompt,
        "claude summary",
        SUMMARY_TIMEOUT_SECS,
    )
    .await?;
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if !output.status.success() || text.is_empty() {
        return Err(CommandError::expected("The agent didn't return a summary."));
    }
    Ok(text)
}

/// Delete an item and its attachment.
#[tauri::command]
#[tracing::instrument]
pub async fn delete_project_context(
    project_path: String,
    file: String,
) -> Result<(), CommandError> {
    let project = validate_project_path(&project_path)?;
    let file = safe_file(&file)?;
    let dir = context_dir(&project);
    let path = dir.join(file);
    if tokio::fs::symlink_metadata(&path)
        .await
        .is_ok_and(|m| m.file_type().is_symlink())
    {
        return Err(CommandError::expected(
            "Refusing to delete through a symlink.",
        ));
    }
    if let Ok(markdown) = tokio::fs::read_to_string(&path).await {
        if let Some(attachment) = parse_record(file, &markdown).attachment {
            if attachment.starts_with(&format!("{FILES_DIR}/")) && !attachment.contains("..") {
                let _ = tokio::fs::remove_file(dir.join(attachment)).await;
            }
        }
    }
    tokio::fs::remove_file(&path).await?;
    rebuild_index(&project).await?;
    Ok(())
}

/// Full text of one item (or the brief), for the panel's detail view.
#[tauri::command]
#[tracing::instrument]
pub async fn read_context_item(project_path: String, file: String) -> Result<String, CommandError> {
    let project = validate_project_path(&project_path)?;
    let file = if file == BRIEF_FILE {
        BRIEF_FILE
    } else {
        safe_file(&file)?
    };
    let path = context_dir(&project).join(file);
    if file == BRIEF_FILE && !path.exists() {
        return Ok(BRIEF_TEMPLATE.to_string());
    }
    Ok(tokio::fs::read_to_string(path).await?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_record_names_are_accepted() {
        assert!(safe_file("2026-10-09-kickoff.md").is_ok());
        for bad in [
            "../x.md",
            "a/b.md",
            ".hidden.md",
            "INDEX.md",
            "PROJECT-BRIEF.md",
            "x.txt",
            "",
        ] {
            assert!(safe_file(bad).is_err(), "{bad} should be rejected");
        }
    }

    #[tokio::test]
    async fn private_by_default_without_touching_gitignore() {
        let dir = std::env::temp_dir().join(format!("context-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join(".git/info")).unwrap();
        std::fs::write(dir.join(".gitignore"), "node_modules/\n").unwrap();
        prepare(&dir).await.unwrap();
        let exclude = std::fs::read_to_string(dir.join(".git/info/exclude")).unwrap();
        assert!(exclude.contains(".shiplite/"));
        assert_eq!(
            std::fs::read_to_string(dir.join(".gitignore")).unwrap(),
            "node_modules/\n"
        );
        assert!(dir.join(CONTEXT_DIR).join(BRIEF_FILE).is_file());
        // Idempotent.
        prepare(&dir).await.unwrap();
        let again = std::fs::read_to_string(dir.join(".git/info/exclude")).unwrap();
        assert_eq!(again.matches(".shiplite/").count(), 1);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn pasted_text_titles_and_links() {
        assert_eq!(
            derive_title("From: a@b.co\nSubject: Homepage feedback\n\nHi"),
            "Homepage feedback"
        );
        assert_eq!(derive_title("\n\n# Kickoff notes\nmore"), "Kickoff notes");
        assert_eq!(
            as_link(" https://figma.com/file/x "),
            Some("https://figma.com/file/x")
        );
        assert_eq!(as_link("see https://figma.com"), None);
    }

    #[test]
    fn files_route_by_extension() {
        assert_eq!(route("call.vtt"), Some(FileRoute::Text { meeting: true }));
        assert_eq!(route("Email.EML"), Some(FileRoute::Text { meeting: false }));
        assert_eq!(route("shot.PNG"), Some(FileRoute::Image));
        assert_eq!(route("brief.pdf"), Some(FileRoute::Pdf));
        assert_eq!(route("app.exe"), None);
        assert_eq!(route("noext"), None);
    }

    #[test]
    fn summary_state_is_rewritten_in_place() {
        let md = "---\ntype: image\ntitle: \"x\"\ndate: 2026-10-12\nattachment: \"files/x.png\"\nsummary: pending\n---\n\n# x\n\n![x](files/x.png)\n\n## Summary\n\n_Summarizing…_\n";
        let done = write_summary_state(md, "done", Some("A client email asking for a new hero."));
        let item = parse_record("x.md", &done);
        assert_eq!(item.summary_state.as_deref(), Some("done"));
        assert_eq!(item.kind, "image");
        assert_eq!(
            item.gist.as_deref(),
            Some("A client email asking for a new hero.")
        );
        assert!(done.contains("![x](files/x.png)"));
    }

    #[tokio::test]
    async fn legacy_meetings_move_into_context_once() {
        let dir = std::env::temp_dir().join(format!("context-migrate-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let legacy = dir.join(LEGACY_MEETINGS_DIR);
        std::fs::create_dir_all(&legacy).unwrap();
        std::fs::write(
            legacy.join("2026-10-02-call.md"),
            "---\ntitle: \"Call\"\ndate: 2026-10-02\n---\n",
        )
        .unwrap();
        std::fs::write(legacy.join(INDEX_FILE), "old").unwrap();
        std::fs::write(legacy.join(BRIEF_FILE), "# kept brief").unwrap();
        let items = read_records(&dir).await;
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].kind, "meeting");
        assert!(!legacy.exists());
        assert_eq!(
            std::fs::read_to_string(dir.join(CONTEXT_DIR).join(BRIEF_FILE)).unwrap(),
            "# kept brief"
        );
        // Idempotent.
        assert_eq!(read_records(&dir).await.len(), 1);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
