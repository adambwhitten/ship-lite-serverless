//! Figma, through Ship Lite's own plugin.
//!
//! Figma's official MCP server only accepts a short list of approved apps and
//! holds one Figma login per agent account, so it can't follow a person
//! across workspaces and Figma accounts. A Figma plugin can: it runs inside
//! whichever file is open in the Figma desktop app, as whoever has it open,
//! and the Plugin API it uses is the same one the official server's editing
//! tool runs on.
//!
//! The plugin ("Ship Lite Bridge") is written to disk by Ship Lite with the
//! agent bridge's loopback URL and token baked in (see [`plugin`]). Its UI
//! long-polls the bridge for work; each agent tool call is queued for one open
//! file, run by the plugin, and answered with a result. Nothing leaves the Mac.

pub mod bridge;
pub mod plugin;

use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{json, Value};
use tokio::sync::{oneshot, Notify};

/// How long one plugin poll waits for work before answering "nothing yet".
pub const POLL_WAIT: Duration = Duration::from_secs(20);

/// A file counts as connected while its plugin has polled this recently.
const ALIVE: Duration = Duration::from_secs(35);

/// One running copy of the plugin, in one open Figma file.
struct Session {
    file: String,
    page: String,
    user: String,
    editor: String,
    last_seen: Instant,
    /// Last time the person did something in that file (opened the plugin,
    /// changed page or selection). The busiest file is the default target.
    last_active: Instant,
    queue: VecDeque<Value>,
    notify: Arc<Notify>,
}

static SESSIONS: LazyLock<Mutex<HashMap<String, Session>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
static PENDING: LazyLock<Mutex<HashMap<u64, oneshot::Sender<Value>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
static NEXT_ID: AtomicU64 = AtomicU64::new(1);

/// A connected file, as the Settings screen and `figma_status` show it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectedFile {
    pub session: String,
    pub file: String,
    pub page: String,
    pub user: String,
    pub editor: String,
}

fn text_field(info: &Value, key: &str) -> String {
    info.get(key)
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_string()
}

/// The plugin said hello, or the person moved around in the file.
pub fn hello(session: &str, info: &Value) {
    let Ok(mut sessions) = SESSIONS.lock() else {
        return;
    };
    let now = Instant::now();
    let entry = sessions
        .entry(session.to_string())
        .or_insert_with(|| Session {
            file: String::new(),
            page: String::new(),
            user: String::new(),
            editor: String::new(),
            last_seen: now,
            last_active: now,
            queue: VecDeque::new(),
            notify: Arc::new(Notify::new()),
        });
    entry.file = text_field(info, "file");
    entry.page = text_field(info, "page");
    entry.user = text_field(info, "user");
    entry.editor = text_field(info, "editor");
    entry.last_seen = now;
    entry.last_active = now;
}

/// Whether a plugin session has said hello (Ship Lite may have restarted since).
pub fn is_known(session: &str) -> bool {
    SESSIONS.lock().is_ok_and(|s| s.contains_key(session))
}

/// The plugin said it is closing.
pub fn goodbye(session: &str) {
    if let Ok(mut sessions) = SESSIONS.lock() {
        sessions.remove(session);
    }
}

/// Wait for the next piece of work for one plugin session. `None` means
/// nothing arrived in time; the plugin simply polls again.
pub async fn next_command(session: &str) -> Option<Value> {
    let notify = {
        let mut sessions = SESSIONS.lock().ok()?;
        let entry = sessions.get_mut(session)?;
        entry.last_seen = Instant::now();
        if let Some(cmd) = entry.queue.pop_front() {
            return Some(cmd);
        }
        entry.notify.clone()
    };
    let _ = tokio::time::timeout(POLL_WAIT, notify.notified()).await;
    let mut sessions = SESSIONS.lock().ok()?;
    let entry = sessions.get_mut(session)?;
    entry.last_seen = Instant::now();
    entry.queue.pop_front()
}

/// The plugin finished a piece of work.
pub fn resolve(id: u64, result: Value) {
    let sender = PENDING.lock().ok().and_then(|mut p| p.remove(&id));
    if let Some(tx) = sender {
        let _ = tx.send(result);
    }
}

/// Files with the plugin running right now, busiest first.
pub fn connected_files() -> Vec<ConnectedFile> {
    let Ok(mut sessions) = SESSIONS.lock() else {
        return Vec::new();
    };
    sessions.retain(|_, s| s.last_seen.elapsed() < ALIVE);
    let mut files: Vec<(&String, &Session)> = sessions.iter().collect();
    files.sort_by_key(|(_, s)| std::cmp::Reverse(s.last_active));
    files
        .into_iter()
        .map(|(id, s)| ConnectedFile {
            session: id.clone(),
            file: s.file.clone(),
            page: s.page.clone(),
            user: s.user.clone(),
            editor: s.editor.clone(),
        })
        .collect()
}

pub const NOT_CONNECTED: &str = "No Figma file is connected. Ask the person to open the file in the Figma desktop app and run the Ship Lite Bridge plugin (Plugins > Development > Ship Lite Bridge). If they haven't set it up yet, it's in Ship Lite under Settings > Figma.";

/// Pick the file a call is for: the one whose name matches `file`, else the
/// one the person used most recently.
fn pick_session(file: Option<&str>) -> Result<String, String> {
    let files = connected_files();
    if files.is_empty() {
        return Err(NOT_CONNECTED.to_string());
    }
    match file.map(str::trim).filter(|f| !f.is_empty()) {
        Some(wanted) => files
            .iter()
            .find(|f| f.file.eq_ignore_ascii_case(wanted))
            .or_else(|| {
                let wanted = wanted.to_lowercase();
                files
                    .iter()
                    .find(|f| f.file.to_lowercase().contains(&wanted))
            })
            .map(|f| f.session.clone())
            .ok_or_else(|| {
                let open: Vec<&str> = files.iter().map(|f| f.file.as_str()).collect();
                format!(
                    "No connected Figma file is called \"{wanted}\". Connected: {}.",
                    open.join(", ")
                )
            }),
        None => Ok(files[0].session.clone()),
    }
}

/// Run one operation in a connected file and wait for its result.
pub async fn call(
    file: Option<&str>,
    op: &str,
    args: Value,
    timeout: Duration,
) -> Result<Value, String> {
    let session = pick_session(file)?;
    let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
    let (tx, rx) = oneshot::channel();
    PENDING
        .lock()
        .map_err(|_| "Figma bridge is unavailable.".to_string())?
        .insert(id, tx);
    {
        let mut sessions = SESSIONS
            .lock()
            .map_err(|_| "Figma bridge is unavailable.".to_string())?;
        let Some(entry) = sessions.get_mut(&session) else {
            return Err(NOT_CONNECTED.to_string());
        };
        entry
            .queue
            .push_back(json!({ "id": id, "op": op, "args": args }));
        entry.notify.notify_one();
    }
    match tokio::time::timeout(timeout, rx).await {
        Ok(Ok(result)) => {
            if result.get("ok").and_then(Value::as_bool) == Some(true) {
                Ok(result.get("value").cloned().unwrap_or(Value::Null))
            } else {
                Err(result
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("The Figma plugin reported an error.")
                    .to_string())
            }
        }
        _ => {
            if let Ok(mut pending) = PENDING.lock() {
                pending.remove(&id);
            }
            Err(format!(
                "Figma didn't answer within {}s. The plugin may have been closed, or the work is still running in Figma.",
                timeout.as_secs()
            ))
        }
    }
}

/// What Settings > Figma shows.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FigmaStatus {
    /// The plugin's manifest, for "Import plugin from manifest".
    pub manifest_path: Option<String>,
    pub files: Vec<ConnectedFile>,
}

#[tauri::command]
#[tracing::instrument(skip(app))]
pub async fn figma_status(
    app: tauri::AppHandle,
) -> Result<FigmaStatus, crate::errors::CommandError> {
    Ok(FigmaStatus {
        manifest_path: plugin::manifest_path(&app).map(|p| p.to_string_lossy().into_owned()),
        files: connected_files(),
    })
}

/// Show the plugin's manifest in Finder, ready for Figma's "Import plugin
/// from manifest".
#[tauri::command]
#[tracing::instrument(skip(app))]
pub async fn reveal_figma_plugin(app: tauri::AppHandle) -> Result<(), crate::errors::CommandError> {
    let Some(manifest) = plugin::manifest_path(&app) else {
        return Err(crate::errors::CommandError::expected(
            "The Figma plugin hasn't been written yet. Restart Ship Lite and try again.",
        ));
    };
    crate::utils::create_command("open")
        .arg("-R")
        .arg(manifest)
        .spawn()
        .map_err(|e| crate::errors::CommandError::expected(format!("Couldn't open Finder: {e}")))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn connect(session: &str, file: &str) {
        hello(
            session,
            &json!({ "file": file, "page": "Page 1", "user": "Adam" }),
        );
    }

    #[tokio::test]
    async fn a_call_reaches_the_named_file_and_returns_its_result() {
        connect("t-a", "Acme Website");
        connect("t-b", "Village Brand");

        let worker = tokio::spawn(async {
            let cmd = next_command("t-a").await.expect("work for Acme");
            assert_eq!(cmd["op"], "read");
            resolve(
                cmd["id"].as_u64().unwrap(),
                json!({ "ok": true, "value": { "name": "Home" } }),
            );
        });
        let value = call(Some("acme"), "read", json!({}), Duration::from_secs(5))
            .await
            .unwrap();
        worker.await.unwrap();
        assert_eq!(value["name"], "Home");
        goodbye("t-a");
        goodbye("t-b");
    }

    #[tokio::test]
    async fn an_unknown_file_names_the_connected_ones() {
        connect("t-c", "Example App");
        let err = call(Some("nope"), "read", json!({}), Duration::from_secs(1))
            .await
            .unwrap_err();
        assert!(err.contains("Example App"), "{err}");
        goodbye("t-c");
    }
}
