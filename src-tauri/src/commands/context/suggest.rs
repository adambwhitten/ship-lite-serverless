//! Rank Wispr meetings for a project. Pure and cheap: the picker calls it on
//! every open. Signals, strongest first:
//!   1. a project-name token (or the client prefix, `acme` in
//!      `cir-acme-emails`) appears in the meeting title or summary;
//!   2. someone who was in a meeting already attached to this project spoke;
//!   3. recency, as a tie-breaker.

use super::wispr::WisprMeeting;

/// Words in a project name worth matching on.
pub fn project_tokens(project_name: &str) -> Vec<String> {
    // Generic words that would match half of anyone's meetings.
    const NOISE: &[&str] = &[
        "app",
        "site",
        "web",
        "website",
        "new",
        "the",
        "and",
        "studio",
        "project",
        "test",
        "demo",
        "old",
        "dev",
        "v2",
        "landing",
        "page",
        "api",
        "brand",
        "agency",
        "email",
        "emails",
        "design",
        "marketing",
        "mobile",
        "account",
        "portal",
        "blog",
        "theme",
        "store",
        "shop",
        "clone",
    ];
    let mut tokens: Vec<String> = project_name
        .split(|c: char| !c.is_ascii_alphanumeric())
        .map(str::to_ascii_lowercase)
        .filter(|t| t.len() >= 3 && !NOISE.contains(&t.as_str()))
        .collect();
    tokens.dedup();
    tokens
}

pub fn score(meeting: &WisprMeeting, tokens: &[String], known_people: &[String]) -> u32 {
    let haystack = format!(
        "{} {}",
        meeting.title.to_ascii_lowercase(),
        meeting
            .summary_preview
            .clone()
            .unwrap_or_default()
            .to_ascii_lowercase()
    );
    let title = meeting.title.to_ascii_lowercase();
    let mut score = 0;
    for token in tokens {
        if title.contains(token.as_str()) {
            score += 10;
        } else if haystack.contains(token.as_str()) {
            score += 2;
        }
    }
    let known: Vec<String> = known_people
        .iter()
        .map(|p| p.to_ascii_lowercase())
        .collect();
    score += 4 * meeting
        .participants
        .iter()
        .filter(|p| known.contains(&p.to_ascii_lowercase()))
        .count() as u32;
    score
}

/// Indices into `meetings` worth suggesting, best first. Ties keep the
/// incoming (newest-first) order.
pub fn suggest(
    meetings: &[WisprMeeting],
    project_name: &str,
    known_people: &[String],
) -> Vec<usize> {
    let tokens = project_tokens(project_name);
    let mut ranked: Vec<(usize, u32)> = meetings
        .iter()
        .enumerate()
        .map(|(i, m)| (i, score(m, &tokens, known_people)))
        // A summary mention alone (2) isn't enough; a title match (10) or a
        // known participant (4 each) is.
        .filter(|(_, s)| *s >= 4)
        .collect();
    ranked.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    ranked.into_iter().map(|(i, _)| i).take(8).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn meeting(title: &str, people: &[&str]) -> WisprMeeting {
        WisprMeeting {
            title: title.into(),
            participants: people.iter().map(|p| p.to_string()).collect(),
            ..Default::default()
        }
    }

    #[test]
    fn project_tokens_drop_noise() {
        assert_eq!(project_tokens("acme-agency"), vec!["acme"]);
        assert_eq!(project_tokens("cir-acme-emails"), vec!["cir", "acme"]);
        assert_eq!(project_tokens("mgc-mondamin"), vec!["mgc", "mondamin"]);
    }

    #[test]
    fn a_summary_mention_alone_is_not_a_suggestion() {
        let mut m = meeting("Website CMS review", &[]);
        m.summary_preview = Some("Acme mentioned in passing".into());
        assert!(suggest(&[m], "acme-agency", &[]).is_empty());
    }

    #[test]
    fn title_matches_and_known_people_rank_first() {
        let meetings = vec![
            meeting("Weekly sync", &["Jordan"]),
            meeting("Mondamin homepage review", &[]),
            meeting("Catch-up", &["Dana Fox"]),
        ];
        let ranked = suggest(&meetings, "mgc-mondamin", &["dana fox".into()]);
        assert_eq!(ranked, vec![1, 2]);
    }
}
