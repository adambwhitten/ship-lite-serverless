//! Read-only access to Wispr Flow's local meeting store.
//!
//! Wispr keeps everything under `~/Library/Application Support/Wispr Flow/`:
//! the `Meetings` table in `flow.sqlite`, and each meeting's transcript as
//! `meetings/<id>/refined.ndjson` (`live.ndjson` before refinement). We query
//! with macOS's own `/usr/bin/sqlite3` in read-only mode — no driver to bundle,
//! and nothing we do can write to Wispr's database.

use crate::errors::CommandError;
use crate::external_command::run_with_timeout;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tokio::process::Command;

use super::render::{parse_ndjson, MeetingSource};

pub fn wispr_dir() -> Option<PathBuf> {
    dirs::home_dir().map(|home| home.join("Library/Application Support/Wispr Flow"))
}

fn database_uri() -> Result<String, CommandError> {
    let db = wispr_dir()
        .map(|dir| dir.join("flow.sqlite"))
        .filter(|db| db.is_file())
        .ok_or_else(|| {
            CommandError::expected(
                "Wispr Flow isn't installed on this Mac, or hasn't recorded a meeting yet.",
            )
        })?;
    Ok(format!("file:{}?mode=ro", db.display()))
}

/// Run one read-only query and return its rows as JSON objects.
async fn query(sql: &str) -> Result<Vec<serde_json::Value>, CommandError> {
    let mut cmd = Command::new("/usr/bin/sqlite3");
    cmd.args(["-readonly", "-json", &database_uri()?, sql]);
    let output = run_with_timeout(cmd, "sqlite3 (Wispr Flow meetings)", 15).await?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(CommandError::expected(format!(
            "Couldn't read Wispr Flow's meetings: {}",
            stderr.trim()
        )));
    }
    parse_rows(&String::from_utf8_lossy(&output.stdout))
}

/// `sqlite3 -json` prints nothing at all for zero rows.
pub fn parse_rows(stdout: &str) -> Result<Vec<serde_json::Value>, CommandError> {
    if stdout.trim().is_empty() {
        return Ok(Vec::new());
    }
    serde_json::from_str(stdout)
        .map_err(|e| CommandError::expected(format!("Unexpected Wispr Flow data: {e}")))
}

fn sql_string(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

/// Participant names straight from the speaker map, in SQL.
const PEOPLE_SQL: &str = "(select group_concat(json_extract(p.value, '$.name'), '|') from json_each(case when json_valid(m.speakerMap) then m.speakerMap else '{}' end, '$.people') p)";

/// A meeting as listed in the picker.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WisprMeeting {
    pub id: String,
    pub title: String,
    /// `YYYY-MM-DD HH:MM:SS.sss +00:00` as Wispr stores it.
    pub created_at: String,
    pub duration_ms: Option<i64>,
    pub participants: Vec<String>,
    pub has_transcript: bool,
    pub summary_preview: Option<String>,
}

pub fn transcript_path(meeting_id: &str) -> Option<PathBuf> {
    // Meeting ids are UUIDs; refuse anything that could walk the filesystem.
    if meeting_id.is_empty()
        || !meeting_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return None;
    }
    let dir = wispr_dir()?.join("meetings").join(meeting_id);
    ["refined.ndjson", "live.ndjson"]
        .iter()
        .map(|name| dir.join(name))
        .find(|path| path.is_file())
}

fn duration(row: &serde_json::Value) -> Option<i64> {
    let recorded = row.get("recordedMs").and_then(|v| v.as_i64());
    if recorded.is_some_and(|ms| ms > 0) {
        return recorded;
    }
    None
}

fn meeting_from_row(row: &serde_json::Value) -> WisprMeeting {
    let s = |key: &str| row.get(key).and_then(|v| v.as_str()).map(str::to_string);
    let id = s("id").unwrap_or_default();
    WisprMeeting {
        has_transcript: transcript_path(&id).is_some(),
        title: s("title").unwrap_or_else(|| "Untitled meeting".into()),
        created_at: s("createdAt").unwrap_or_default(),
        duration_ms: duration(row),
        participants: s("people")
            .map(|p| {
                p.split('|')
                    .map(str::trim)
                    .filter(|n| !n.is_empty())
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default(),
        summary_preview: s("summaryPreview").filter(|p| !p.trim().is_empty()),
        id,
    }
}

/// Newest meetings first, optionally filtered by a title/summary/person search.
pub async fn list_meetings(
    search: Option<&str>,
    limit: u32,
) -> Result<Vec<WisprMeeting>, CommandError> {
    let filter = search
        .map(str::trim)
        .filter(|q| !q.is_empty())
        .map(|q| {
            let like = sql_string(&format!("%{q}%"));
            format!(
                " and (m.title like {like} or m.summary like {like} or {PEOPLE_SQL} like {like})"
            )
        })
        .unwrap_or_default();
    let sql = format!(
        "select m.id, m.title, m.createdAt, m.recordedMs, substr(m.summary, 1, 280) as summaryPreview, {PEOPLE_SQL} as people \
         from Meetings m where m.isDeleted = 0 and m.isTourDemo = 0{filter} \
         order by m.createdAt desc limit {}",
        limit.clamp(1, 500)
    );
    Ok(query(&sql).await?.iter().map(meeting_from_row).collect())
}

/// Everything needed to write one meeting record.
pub async fn load_meeting(meeting_id: &str) -> Result<MeetingSource, CommandError> {
    if transcript_path(meeting_id).is_none()
        && !meeting_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err(CommandError::expected(
            "That isn't a Wispr Flow meeting id.",
        ));
    }
    let sql = format!(
        "select id, title, createdAt, recordedMs, summary, notes, speakerMap from Meetings where id = {} limit 1",
        sql_string(meeting_id)
    );
    let rows = query(&sql).await?;
    let row = rows
        .first()
        .ok_or_else(|| CommandError::expected("That meeting is no longer in Wispr Flow."))?;
    let s = |key: &str| row.get(key).and_then(|v| v.as_str()).map(str::to_string);
    let lines = match transcript_path(meeting_id) {
        Some(path) => parse_ndjson(&tokio::fs::read_to_string(&path).await.map_err(|e| {
            CommandError::expected(format!("Couldn't read the transcript file: {e}"))
        })?),
        None => Vec::new(),
    };
    Ok(MeetingSource {
        wispr_id: meeting_id.to_string(),
        title: s("title").unwrap_or_else(|| "Untitled meeting".into()),
        date: s("createdAt")
            .map(|c| c.chars().take(10).collect())
            .unwrap_or_else(|| "undated".into()),
        duration_ms: duration(row),
        summary: s("summary"),
        notes: s("notes"),
        speaker_map: s("speakerMap"),
        lines,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_sqlite_json_output() {
        assert!(parse_rows("").unwrap().is_empty());
        let rows = parse_rows(r#"[{"id":"a-1","title":"Kickoff","createdAt":"2026-10-09 15:00:00.000 +00:00","recordedMs":1800000,"summaryPreview":"Hero","people":"Alex|Sam"}]"#).unwrap();
        let meeting = meeting_from_row(&rows[0]);
        assert_eq!(meeting.title, "Kickoff");
        assert_eq!(meeting.participants, vec!["Alex", "Sam"]);
        assert_eq!(meeting.duration_ms, Some(1_800_000));
    }

    #[test]
    fn rejects_ids_that_could_escape_the_meetings_folder() {
        assert!(transcript_path("../../etc").is_none());
        assert!(transcript_path("").is_none());
    }

    #[test]
    fn quotes_sql_strings() {
        assert_eq!(sql_string("o'brien"), "'o''brien'");
    }
}
