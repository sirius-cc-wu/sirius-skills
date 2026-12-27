---
name: in-your-own-words
description: "Use for /in-your-own-words or when asked to restate the user's goals, underlying problem, constraints, and assumptions before planning, specification, or coding starts."
---

# In Your Own Words

Play back your understanding of the user's goal and underlying problem in one message before work begins, so a misreading is caught in one reply instead of after planning or coding.

## When to Use

- The user invokes `/in-your-own-words` or asks you to restate their goal, intent, or problem before starting work.
- An ask is long, noisy, or threaded across messages and needs a quick alignment check to expose silent assumptions.

### When NOT to Use

- Translating an existing technical reply or dense policy block into jargon-free prose without reframing the user's ask.
- Running a multi-turn, one-question-at-a-time discovery interview to extract undecided intent.
- Summarizing recent commits, pull request updates, or decisions waiting after time away.
- Explaining subsystem architecture, historical git rationale, layered mental models, or paced diff walkthroughs.

## Hard Boundaries

1. **Strictly read-only.** Never edit files, create artifacts, stage commits, run builds or tests, or post external comments.
2. **Single-turn stop.** Deliver only the playback and wait for confirmation or correction; do not propose a plan, write a spec, offer edits, or start a multi-turn interview.
3. **Fresh words, no parroting.** Replace slogans or vague buzzwords with concrete symptoms and desired outcomes.
4. **Separate facts from assumptions.** Name missing or ambiguous intent explicitly instead of inventing requirements.
5. **Tight spoken prose.** Keep the playback around ~80–160 words in plain sentences; cut filler openers ("At its core", "Essentially", "To summarize", "TL;DR").

## Workflow

1. **Resolve scope and ground.** Use the user's prompt and active conversation. If no ask exists yet or multiple topics compete, ask once which ask to restate and stop. If the ask points to an unread file, commit, branch diff, issue, or PR, inspect it first (file reads, `git status`, `git show`, `git diff`, `git log --oneline`, `gh pr view`, or `gh issue view`); run zero commands when the conversation already contains the ask.
2. **Separate outcome, problem, and proposed approach.** Distinguish *what the user wants achieved* from *what is broken or painful today* and from any specific solution they suggested.
3. **Surface boundaries and gaps.** Capture stated constraints, what you are treating as out of scope, and 1–3 concrete assumptions or open gaps that would change the approach if wrong.
4. **Deliver the playback.** Fill in the Output Contract and stop on the closing question.

## Output Contract

```markdown
**Goal:** <1–2 plain sentences stating the concrete outcome the user wants.>

**Problem:** <1–2 plain sentences stating what is broken, missing, or painful today and why it matters.>

**Constraints & Scope:**
- **Constraints / In scope:** <hard limits, non-negotiables, or observed bounds>
- **Assumed out of scope:** <what you are explicitly excluding>

**Assumptions / Open Gaps:**
- <1–3 concrete assumptions, proposed-solution lock-in checks, or open ambiguities — or `None.`>

What did I get wrong or miss?
```
