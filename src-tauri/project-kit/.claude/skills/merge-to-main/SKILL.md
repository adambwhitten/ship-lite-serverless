---
name: merge-to-main
description: Safely merge a branch or pull request into main, handling conflicts with the person. Use when someone says merge, merge into main, ship this branch, or land this PR.
---

# Merge into main

The person asking owns this merge. You do the work; they make the calls.

1. `git fetch origin`. Find the branch and its pull request
   (`gh pr view <branch> --json number,state,mergeable,headRefName`). Check it out.
2. If the branch was cut from another branch that has since been merged, rebase onto
   `origin/main` instead of merging, and say why in one sentence.
3. Otherwise run `git merge origin/main`.
4. For each conflicted file:
   - **Mechanical** (both sides added imports, lockfiles, formatting, generated files):
     resolve it, and list what you did.
   - **Real** (two people changed the same thing differently): stop. Use
     `git log --format='%an' origin/main -- <file>` to find the other author. Show both
     versions in plain words, ask "keep mine, keep theirs, or combine?", and give a message
     to paste to that person, like:
     "Hey Emily, your footer change and mine both touch the newsletter signup. Yours moves
     it above the socials, mine makes it one line. Which one should win?"
     Wait for the answer. Never pick for them.
5. Commit the merge, then run the project's build and checks. If anything fails, stop and
   explain.
6. Push the branch (a normal push), then merge the pull request
   (`gh pr merge <number> --merge --delete-branch`). Confirm it landed with
   `git log origin/main -3 --oneline`.
7. Switch to `main` and pull. Tell the person in one or two lines what landed.

Never force push without asking first (see AGENTS.md), and never push straight to `main`.
