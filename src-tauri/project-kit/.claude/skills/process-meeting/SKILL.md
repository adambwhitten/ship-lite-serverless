---
name: process-meeting
description: Turn meeting notes or a transcript into shared project knowledge. Use when given a meeting file or notes and asked to process, share, file, or pull decisions out of a meeting.
---

# Process a meeting

Input: a path to meeting notes, or pasted notes.

1. Copy the notes to `docs/meetings/<YYYY-MM-DD>-<short-topic>.md`. Remove passwords,
   keys, tokens and anything that looks like a credential, replacing them with
   `[removed]`. Keep everything else.
2. Pull out four lists, quoting or pointing to the line each item came from:
   - **Decisions** (someone with authority clearly agreed)
   - **Proposals** (suggested, not agreed)
   - **Action items** (who, what, by when if said)
   - **Open questions**
3. Show the lists to the person and ask about each decision and proposal: approve, keep as
   proposed, or drop. Never mark anything Approved yourself.
4. Add the kept items to `docs/DECISIONS.md` as new numbered entries (next D-###), newest
   first, with status, date, who decided and a link to the meeting file. If one replaces an
   older decision, mark the older one **Superseded** and link both ways.
5. Commit the meeting file and `docs/DECISIONS.md` with the subject
   `Notes from <topic> meeting`. If on `main`, create `<name>/meeting-<YYYY-MM-DD>` first.
6. List the action items so the person can copy them into Asana.
