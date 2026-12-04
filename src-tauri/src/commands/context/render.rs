//! Pure rendering: Wispr Flow transcript lines + speaker map → a meeting
//! record in markdown, plus the project's INDEX.md. No I/O here, so it is
//! tested with fixtures and never needs Wispr installed.

use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;

/// One line of `refined.ndjson` / `live.ndjson`.
#[derive(Debug, Clone, Deserialize)]
pub struct TranscriptLine {
    #[serde(default)]
    pub timestamp: String,
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub speaker: Option<SpeakerRef>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SpeakerRef {
    pub id: Option<i64>,
    pub name: Option<String>,
}

/// Everything a meeting record is built from.
#[derive(Debug, Clone, Default)]
pub struct MeetingSource {
    pub wispr_id: String,
    pub title: String,
    /// `YYYY-MM-DD` the meeting started.
    pub date: String,
    pub duration_ms: Option<i64>,
    pub summary: Option<String>,
    pub notes: Option<String>,
    /// Raw `speakerMap` JSON from the Meetings row.
    pub speaker_map: Option<String>,
    pub lines: Vec<TranscriptLine>,
}

/// Parse ndjson, skipping lines that are blank or not transcript entries.
pub fn parse_ndjson(source: &str) -> Vec<TranscriptLine> {
    source
        .lines()
        .filter(|line| !line.trim().is_empty())
        .filter_map(|line| serde_json::from_str::<TranscriptLine>(line).ok())
        .filter(|line| !line.text.trim().is_empty())
        .collect()
}

/// `speakerMap` → speaker number → display name.
///
/// Shape: `{people:{uuid:{name}}, assignments:{"<n>":{consensus:uuid}}}`.
pub fn speaker_names(speaker_map: Option<&str>) -> HashMap<i64, String> {
    let mut names = HashMap::new();
    let Some(raw) = speaker_map else { return names };
    let Ok(map) = serde_json::from_str::<Value>(raw) else {
        return names;
    };
    let people = map.get("people").and_then(Value::as_object);
    let Some(assignments) = map.get("assignments").and_then(Value::as_object) else {
        return names;
    };
    for (number, assignment) in assignments {
        let Ok(number) = number.parse::<i64>() else {
            continue;
        };
        let person = ["consensus", "user", "mic"]
            .iter()
            .find_map(|key| assignment.get(*key).and_then(Value::as_str));
        let name = person
            .and_then(|uuid| people.and_then(|p| p.get(uuid)))
            .and_then(|p| p.get("name"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|n| !n.is_empty());
        if let Some(name) = name {
            names.insert(number, name.to_string());
        }
    }
    names
}

/// Distinct participant names, in speaking order.
pub fn participants(source: &MeetingSource) -> Vec<String> {
    let names = speaker_names(source.speaker_map.as_deref());
    let mut out: Vec<String> = Vec::new();
    for line in &source.lines {
        let name = speaker_label(line, &names);
        if !name.starts_with("Speaker ") && !out.contains(&name) {
            out.push(name);
        }
    }
    for name in names.values() {
        if !out.contains(name) {
            out.push(name.clone());
        }
    }
    out
}

fn speaker_label(line: &TranscriptLine, names: &HashMap<i64, String>) -> String {
    let speaker = line.speaker.as_ref();
    if let Some(name) = speaker
        .and_then(|s| s.name.as_deref())
        .map(str::trim)
        .filter(|n| !n.is_empty())
    {
        return name.to_string();
    }
    match speaker.and_then(|s| s.id) {
        Some(id) => names
            .get(&id)
            .cloned()
            .unwrap_or_else(|| format!("Speaker {}", id + 1)),
        None => "Speaker".to_string(),
    }
}

/// `mm:ss` → `00:mm:ss`, `h:mm:ss` → `0h:mm:ss`; anything else is kept.
fn clock(timestamp: &str) -> String {
    let parts: Vec<&str> = timestamp.trim().split(':').collect();
    match parts.as_slice() {
        [m, s] => format!("00:{:0>2}:{:0>2}", m, s),
        [h, m, s] => format!("{:0>2}:{:0>2}:{:0>2}", h, m, s),
        _ => timestamp.trim().to_string(),
    }
}

/// `"Acme — Homepage kickoff!"` → `"acme-homepage-kickoff"`.
pub fn slugify(title: &str) -> String {
    let mut slug = String::new();
    let mut dash = false;
    for ch in title.chars() {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
            dash = false;
        } else if !dash && !slug.is_empty() {
            slug.push('-');
            dash = true;
        }
    }
    let slug = slug.trim_end_matches('-');
    let slug: String = slug.chars().take(60).collect();
    if slug.is_empty() {
        "meeting".to_string()
    } else {
        slug.trim_end_matches('-').to_string()
    }
}

pub fn file_name(source: &MeetingSource) -> String {
    format!("{}-{}.md", source.date, slugify(&source.title))
}

fn duration_label(ms: Option<i64>) -> Option<String> {
    let minutes = ms.filter(|ms| *ms > 0)? / 60_000;
    Some(if minutes >= 60 {
        format!("{}h {}m", minutes / 60, minutes % 60)
    } else {
        format!("{}m", minutes.max(1))
    })
}

pub fn yaml_str(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

/// The meeting record. Consecutive lines by one speaker merge into a turn.
pub fn render_meeting(source: &MeetingSource) -> String {
    let names = speaker_names(source.speaker_map.as_deref());
    let people = participants(source);
    let mut out = String::new();

    out.push_str("---\n");
    out.push_str("type: meeting\n");
    out.push_str(&format!("title: {}\n", yaml_str(&source.title)));
    out.push_str(&format!("date: {}\n", source.date));
    if let Some(duration) = duration_label(source.duration_ms) {
        out.push_str(&format!("duration: {duration}\n"));
    }
    if !people.is_empty() {
        let list: Vec<String> = people.iter().map(|p| yaml_str(p)).collect();
        out.push_str(&format!("participants: [{}]\n", list.join(", ")));
    }
    out.push_str("source: wispr-flow\n");
    out.push_str(&format!("wispr_id: {}\n", source.wispr_id));
    out.push_str("---\n\n");
    out.push_str(&format!("# {}\n\n", source.title));

    if let Some(summary) = source
        .summary
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        out.push_str("## Summary\n\n");
        out.push_str(summary);
        out.push_str("\n\n");
    }
    if let Some(notes) = source
        .notes
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        out.push_str("## Notes\n\n");
        out.push_str(notes);
        out.push_str("\n\n");
    }

    out.push_str("## Transcript\n\n");
    if source.lines.is_empty() {
        out.push_str("_No transcript was available for this meeting._\n");
        return out;
    }
    let mut current: Option<(String, String, String)> = None; // (speaker, start, text)
    let flush = |turn: Option<(String, String, String)>, out: &mut String| {
        if let Some((speaker, start, text)) = turn {
            out.push_str(&format!(
                "**[{}] {}:** {}\n\n",
                clock(&start),
                speaker,
                text.trim()
            ));
        }
    };
    for line in &source.lines {
        let speaker = speaker_label(line, &names);
        match current.as_mut() {
            Some((who, _, text)) if *who == speaker => {
                text.push(' ');
                text.push_str(line.text.trim());
            }
            _ => {
                flush(current.take(), &mut out);
                current = Some((
                    speaker,
                    line.timestamp.clone(),
                    line.text.trim().to_string(),
                ));
            }
        }
    }
    flush(current.take(), &mut out);
    out
}

/// What INDEX.md lists for one context item (read back from its frontmatter).
#[derive(Debug, Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContextItem {
    pub file: String,
    /// meeting | note | link | image | file
    pub kind: String,
    pub title: String,
    pub date: String,
    pub duration: Option<String>,
    pub participants: Vec<String>,
    pub wispr_id: Option<String>,
    /// Image/PDF kept next to the record, relative to the context folder.
    pub attachment: Option<String>,
    /// For images/PDFs: pending | done | failed.
    pub summary_state: Option<String>,
    /// First sentence of the summary (or of a note), for the index and panel.
    pub gist: Option<String>,
}

/// Read the frontmatter + first summary sentence back out of a record.
pub fn parse_record(file: &str, markdown: &str) -> ContextItem {
    let mut record = ContextItem {
        file: file.to_string(),
        // Records from before Context existed are all meetings.
        kind: "meeting".to_string(),
        title: file.trim_end_matches(".md").to_string(),
        ..Default::default()
    };
    let mut lines = markdown.lines();
    if lines.next() == Some("---") {
        for line in lines.by_ref() {
            if line == "---" {
                break;
            }
            let Some((key, value)) = line.split_once(':') else {
                continue;
            };
            let value = value.trim();
            let unquote = |v: &str| v.trim_matches('"').replace("\\\"", "\"");
            match key.trim() {
                "title" => record.title = unquote(value),
                "date" => record.date = value.to_string(),
                "duration" => record.duration = Some(value.to_string()),
                "wispr_id" => record.wispr_id = Some(value.to_string()),
                "type" => record.kind = value.to_string(),
                "attachment" => record.attachment = Some(unquote(value)),
                "summary" => record.summary_state = Some(value.to_string()),
                "participants" => {
                    record.participants = value
                        .trim_start_matches('[')
                        .trim_end_matches(']')
                        .split("\", \"")
                        .map(unquote)
                        .filter(|p| !p.is_empty())
                        .collect();
                }
                _ => {}
            }
        }
    }
    // Notes and links have no summary: their gist is the first line of content.
    let gist_start = markdown
        .find("## Summary\n\n")
        .or_else(|| markdown.find("## Content\n\n"))
        .map(|i| i + 12);
    if let Some(start) = gist_start {
        let body = &markdown[start..];
        let first = body
            .lines()
            .map(|l| l.trim_start_matches(['-', '*', '#', ' ']))
            .find(|l| !l.trim().is_empty())
            .unwrap_or("");
        let sentence = first.split(". ").next().unwrap_or(first);
        let gist: String = sentence.chars().take(140).collect();
        if !gist.trim().is_empty() {
            record.gist = Some(gist.trim().to_string());
        }
    }
    record
}

pub fn render_index(records: &[ContextItem]) -> String {
    let mut out = String::from(
        "# Context\n\nPrivate outside context for this project: meetings, notes, emails, screenshots, files and links (git-ignored, never committed).\nNewest first. Open a file for the full text; images and PDFs live in `files/`, with a written summary in their record.\n\n| Date | Type | Item | People | Gist |\n| --- | --- | --- | --- | --- |\n",
    );
    for r in records {
        out.push_str(&format!(
            "| {} | {} | [{}]({}) | {} | {} |\n",
            r.date,
            r.kind,
            r.title.replace('|', "/"),
            r.file,
            r.participants.join(", ").replace('|', "/"),
            r.gist.clone().unwrap_or_default().replace('|', "/"),
        ));
    }
    out
}

pub const BRIEF_TEMPLATE: &str = "# Project brief\n\nA living record of this project, kept up to date from its context (meetings, emails, screenshots, files).\nMaintained by the agent when you ask it to catch up; edit freely.\n\n## Goals\n\n## Requirements\n\n## Decisions\n<!-- - 2026-10-09 — Decision (from: context-file.md) -->\n\n## Open questions\n\n## Action items\n<!-- - [ ] Owner — task (from: context-file.md) -->\n\n## People\n";

#[cfg(test)]
mod tests {
    use super::*;

    const MAP: &str = r#"{"people":{"p1":{"name":"Alex Rivera","origin":"calendar","platform":null},"p2":{"name":"Sam Lee","origin":"calendar","platform":null}},"assignments":{"0":{"consensus":"p1","user":null,"mic":null},"1":{"consensus":"p2","user":null,"mic":null}}}"#;

    fn source(lines: &str) -> MeetingSource {
        MeetingSource {
            wispr_id: "m-1".into(),
            title: "Acme — Homepage kickoff!".into(),
            date: "2026-10-09".into(),
            duration_ms: Some(31 * 60_000),
            summary: Some("- Homepage hero gets a new headline. More later.".into()),
            notes: None,
            speaker_map: Some(MAP.into()),
            lines: parse_ndjson(lines),
        }
    }

    #[test]
    fn maps_speaker_numbers_to_names_and_merges_turns() {
        let md = render_meeting(&source(concat!(
            r#"{"id":"1","timestamp":"00:12","text":"Hi all.","speaker":{"id":0,"source":"refined","name":null}}"#,
            "\n",
            r#"{"id":"2","timestamp":"00:15","text":"Let's start.","speaker":{"id":0,"source":"refined","name":null}}"#,
            "\n",
            r#"{"id":"3","timestamp":"01:02","text":"Sounds good.","speaker":{"id":1,"source":"refined","name":null}}"#,
            "\n",
            r#"{"id":"4","timestamp":"1:02:03","text":"Unknown.","speaker":{"id":5,"source":"refined","name":null}}"#,
            "\n",
        )));
        assert!(md.contains("**[00:00:12] Alex Rivera:** Hi all. Let's start."));
        assert!(md.contains("**[00:01:02] Sam Lee:** Sounds good."));
        assert!(md.contains("**[01:02:03] Speaker 6:** Unknown."));
        assert!(md.contains("participants: [\"Alex Rivera\", \"Sam Lee\"]"));
        assert!(md.contains("duration: 31m"));
    }

    #[test]
    fn skips_blank_and_malformed_lines() {
        let lines = parse_ndjson("\n{not json}\n{\"timestamp\":\"00:01\",\"text\":\"  \"}\n{\"timestamp\":\"00:02\",\"text\":\"ok\"}\n");
        assert_eq!(lines.len(), 1);
    }

    #[test]
    fn records_round_trip_through_the_index() {
        let md = render_meeting(&source(
            r#"{"timestamp":"00:01","text":"Hello","speaker":{"id":1,"name":null}}"#,
        ));
        let record = parse_record(&file_name(&source("")), &md);
        assert_eq!(record.file, "2026-10-09-acme-homepage-kickoff.md");
        assert_eq!(record.title, "Acme — Homepage kickoff!");
        assert_eq!(record.wispr_id.as_deref(), Some("m-1"));
        assert_eq!(record.participants, vec!["Sam Lee", "Alex Rivera"]);
        assert_eq!(
            record.gist.as_deref(),
            Some("Homepage hero gets a new headline")
        );
        let index = render_index(&[record]);
        assert!(index.contains("[Acme — Homepage kickoff!](2026-10-09-acme-homepage-kickoff.md)"));
    }

    #[test]
    fn empty_transcript_still_renders() {
        let md = render_meeting(&source(""));
        assert!(md.contains("_No transcript was available"));
    }

    #[test]
    fn slugs_are_safe() {
        assert_eq!(slugify("  ../../etc  "), "etc");
        assert_eq!(slugify("???"), "meeting");
    }
}
