---
name: ketchup
description: "Produces a read-only catch-up digest of what changed on a branch, session, or open PR while away or since the user's last reply, highlighting decisions and sign-offs waiting on the human. Classifies new PR commits mid-review into normative rules changed versus examples or wording only, using visuals first and tight action items. Never edits files, runs jobs, or posts comments."
---

# Ketchup (Catch-Up & Human Decision Inbox)

## Overview

Bring the operator up to speed after stepping away, or mid-review on an active PR or spec, without making them wade through logs, commit hashes, or tool chatter. `ketchup` speaks in `bro`'s plain human voice, puts visuals before prose, keeps the story short, and turns every waiting human call into a self-contained decision card.

## When to Use

- The operator asks to catch up (`ketchup`, `/ketchup`, "what did I miss?", "what needs my call?", "catch me up on this PR or branch").
- Work continued across tools, subagents, or new commits since the operator's last explicit message.
- An open PR or specification received new commits mid-review and the operator needs to know what changed normatively versus wording only.

### When NOT to Use

- When the operator wants to create or push a pull request; use `create-pr`.
- When the operator wants a full five-axis PR review with findings to publish; use `review-pr`.
- When the operator wants a paced section-by-section walkthrough of a diff; use `walkthrough-me`.
- When the operator wants subsystem architecture (`how`), historical intent (`why`), or layered teaching (`teach`).

## Core Rules

1. **Strictly read-only.** Never edit files, run build/test/deploy jobs, stage commits, or post GitHub comments. Inspect only what is needed to summarize state accurately.
2. **Anchor on the operator's last explicit message.** Summarize only what changed since the operator's last explicit message (or last reviewed commit). If invoked at the start of a fresh session with no prior baseline, ask once or state the assumed baseline explicitly. Ignore automated tool noise, polling retries, and internal subagent chatter.
3. **Speak in `bro`'s voice.** Use plain spoken words and short sentences with zero jargon. Drop commit hashes, file paths, and internal commands unless the operator needs a specific identifier or link to act.
4. **Open with the waiting status.** Start with one short sentence stating what waits on the operator right now, or stating plainly that nothing waits on them.
5. **Visuals first.**
   - Show inline screenshots or videos first when runtime visuals already exist.
   - Otherwise, use tiny Mermaid diagrams (**at most 6 boxes, at most 8 words per box**) for flows, PR stacks, or before/after states. Use `flowchart TD` for narrow terminals and `flowchart LR` for wide surfaces.
   - Never use Markdown tables as visuals, and never repeat in text what the visual already shows.
6. **Story short, decisions complete.** Keep the "what happened" narrative under ~100 words. Spend detail on **Action Items**, which are strictly calls *only* the human can make (approvals, merges, option forks, irreversible writes). Never list tasks the agent can still do itself as human action items.
7. **Mid-Review Delta Classification.** When catching up on an open PR or spec that received new commits since the operator last looked, inspect the commit range from their last point to `HEAD` (or use `git range-diff` / flag the history rewrite if a force-push or rebase made the prior commit no longer an ancestor of `HEAD`). Explicitly group sections into:
   - **Normative changed (re-read)**
   - **Examples/wording only (safe to skip)**
   - **Untouched**
   Include a commit-delta comparison link (or exact base..head range link) so the operator can jump straight to the new normative diff.
8. **Self-contained Action Items (~30 words/item).** For every waiting decision:
   - **Approval / merge / single call:** state the call, your pick, what changes for users, evidence, risk (even when low), and link.
   - **Option fork:** state every option's gain and cost side by side, your pick, and link.

## Workflow

1. **Find the baseline.** Locate the operator's last explicit message in the session (or the last commit/review point the operator inspected). If started in a fresh session with no prior baseline, ask once or state the assumed baseline explicitly.
2. **Gather read-only delta state.** Check git log/diff, PR status/commits/checks, or existing screenshots/outputs created since that baseline. Do not mutate state or execute build/test jobs.
3. **Classify mid-review deltas (when applicable).** If an open PR or spec changed since the operator's last look, inspect the commit range between their last point and `HEAD`. If the branch was force-pushed or rebased so the prior commit is no longer an ancestor of `HEAD`, inspect `git range-diff` or flag the rewrite rather than failing on a missing diff. Classify changed sections into **Normative changed (re-read)**, **Examples/wording only (safe to skip)**, and **Untouched**, and capture the commit-delta link.
4. **Filter for human-only calls.** Discard any task the agent can complete autonomously. Keep only approvals, merges, option forks, or irreversible external actions.
5. **Draft visuals first.** Select existing screenshots/videos or build a tiny Mermaid diagram (<= 6 boxes, <= 8 words per box; `TD` for terminal, `LR` for wide UI). Remove any text that duplicates the visual.
6. **Compose in `bro` voice.**
   - Line 1: one short sentence stating what waits on the operator (or that nothing does).
   - Visual block (if needed).
   - What happened (< ~100 words, plain language, no noise).
   - Mid-Review Delta section (only when catching up on a revised open PR/spec).
   - **Action Items** (omit if nothing waits on the operator; ~30 words each, self-contained with call, pick, user impact, evidence, risk, and link, or option fork gain/cost side by side).
