//! Context tools on the agent bridge: list, read and search the project's
//! private outside context (meetings, notes, screenshots, files, links). Answered in Rust (like the Team tools), so they
//! work whether or not a preview is open.

use serde_json::{json, Value};
use std::path::Path;

use super::{context_dir, read_records, BRIEF_FILE, INDEX_FILE};

pub fn handles(name: &str) -> bool {
    canonical(name).is_some()
}

/// `meetings_*` were the names before Context; agents with an older skill
/// may still call them.
fn canonical(name: &str) -> Option<&'static str> {
    match name {
        "context_list" | "meetings_list" => Some("context_list"),
        "context_read" | "meetings_read" => Some("context_read"),
        "context_search" | "meetings_search" => Some("context_search"),
        _ => None,
    }
}

pub fn tool_definitions() -> Vec<Value> {
    vec![
        json!({
            "name": "context_list",
            "description": "List this project's private outside context — client meetings, pasted emails and notes, screenshots, documents and links (date, type, title, people, one-line gist), newest first. Call this when the user mentions a meeting, an email, the client, feedback, a screenshot, requirements or a decision — or before starting work that client context may have shaped.",
            "inputSchema": { "type": "object", "properties": {} }
        }),
        json!({
            "name": "context_read",
            "description": "Read one context item (a meeting transcript, note, link, or the written summary of a screenshot/PDF — the original file is at .shiplite/context/<attachment>), or the project brief with file = \"PROJECT-BRIEF.md\". File names come from context_list.",
            "inputSchema": {
                "type": "object",
                "properties": { "file": { "type": "string", "description": "A file name from context_list, or PROJECT-BRIEF.md." } },
                "required": ["file"]
            }
        }),
        json!({
            "name": "context_search",
            "description": "Search all of this project's context (meetings, notes, emails, screenshot summaries) for a word or phrase. Returns matching lines with their item, so you can quote what the client actually said or sent.",
            "inputSchema": {
                "type": "object",
                "properties": { "query": { "type": "string" } },
                "required": ["query"]
            }
        }),
    ]
}

fn text(text: String) -> Value {
    json!({ "content": [{ "type": "text", "text": text }], "isError": false })
}

fn error(message: &str) -> Value {
    json!({ "content": [{ "type": "text", "text": message }], "isError": true })
}

pub async fn dispatch(project: &Path, name: &str, args: Value) -> Value {
    let arg = |key: &str| {
        args.get(key)
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(str::to_string)
    };
    match canonical(name).unwrap_or_default() {
        "context_list" => {
            let records = read_records(project).await;
            if records.is_empty() {
                return text("No context is attached to this project yet. The user can add meetings, emails, screenshots and files from Ship Lite's Context panel.".into());
            }
            let index = tokio::fs::read_to_string(context_dir(project).join(INDEX_FILE))
                .await
                .unwrap_or_default();
            text(index)
        }
        "context_read" => {
            let Some(file) = arg("file") else {
                return error("Pass `file`.");
            };
            let allowed =
                file == BRIEF_FILE || read_records(project).await.iter().any(|r| r.file == file);
            if !allowed {
                return error("No context item by that name. Call context_list first.");
            }
            match tokio::fs::read_to_string(context_dir(project).join(&file)).await {
                Ok(body) => text(body),
                Err(e) => error(&format!("Couldn't read {file}: {e}")),
            }
        }
        "context_search" => {
            let Some(query) = arg("query") else {
                return error("Pass `query`.");
            };
            let needle = query.to_lowercase();
            let mut hits = Vec::new();
            for record in read_records(project).await {
                let Ok(body) =
                    tokio::fs::read_to_string(context_dir(project).join(&record.file)).await
                else {
                    continue;
                };
                for line in body.lines().filter(|l| l.to_lowercase().contains(&needle)) {
                    hits.push(format!(
                        "{} — {}: {}",
                        record.date,
                        record.file,
                        line.trim()
                    ));
                    if hits.len() >= 60 {
                        break;
                    }
                }
            }
            if hits.is_empty() {
                text(format!(
                    "Nothing in this project's context mentions \"{query}\"."
                ))
            } else {
                text(hits.join("\n"))
            }
        }
        _ => error("Unknown context tool."),
    }
}
