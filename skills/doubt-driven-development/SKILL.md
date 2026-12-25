---
name: doubt-driven-development
description: "Subjects non-trivial decisions, plans, designs, or code changes to a fresh-context adversarial review before they stand. Use when assumptions need cross-examination, hidden failure modes matter, or correctness outweighs speed."
---

# Doubt-Driven Development

A confident answer is not a correct one. Separate two memory models while course-correction is still cheap: the **Elephant** (context-heavy author/resolver) drafts and reconciles, while a **Goldfish** (stateless, zero-context adversarial reviewer) tries to disprove the artifact without prior conversation history.

## When to Use

Apply when a decision is non-trivial (at least one holds):

- Introduces or modifies branching logic.
- Crosses a module, process, or service boundary.
- Asserts a property the compiler or type system cannot verify (concurrency, idempotence, ordering, invariants).
- Depends on context a future reader cannot see.
- Carries irreversible blast radius (production deploy, data migration, public API change).

**When NOT to use:**

- Mechanical operations (renaming, formatting, file moves).
- Clear, unambiguous user instructions.
- Reading or summarizing existing code.
- One-line changes with obvious correctness.
- Pure tooling operations (running tests, listing files).
- Requests prioritizing speed over verification.

## Hard Boundaries

- **Fresh context required (strict Goldfish isolation):** The reviewer must run in a genuinely isolated fresh context (a separate session or stateless process). If your runtime cannot spawn one (such as under nested subagent limits), stop and tell the user — a review in the same context is not a fresh-context review.
- **Read-only reviewer:** Reviewers must never edit files in the target repository; emit findings only to stdout or external scratch.
- **No conclusion leakage:** Pass `ARTIFACT + CONTRACT (+ CHECKLIST)` only — never pass `CLAIM` or prior reasoning.
- **No shell interpolation:** Never interpolate raw artifact text into shell-quoted arguments (backticks, `$(...)`, quotes risk truncation or injection). Read files directly or pipe prompts via stdin.
- **No silent skips or failovers:** In interactive mode, never silently skip the second-opinion offer; on CLI failure, halt and surface the error rather than silently failing over to another review tool.

## Workflow

### Step 1: CLAIM — Surface what stands

State the decision and why it matters in 2–3 lines:

```text
CLAIM: "<one concrete assertion>"
WHY THIS MATTERS: "<failure impact if wrong>"
```

If you cannot write it that compactly, sharpen the decision before scrutinizing it.

### Step 2: EXTRACT — Smallest reviewable unit

Isolate the **artifact** (diff, snippet, or 3–5 sentence decision) and **contract** (constraints it must satisfy) with reasoning stripped. If the unit cannot be held in mind in one read, decompose first.

**Pre-flight grounding:** Before Cycle 1, verify cited file paths, headings, line numbers, and symlinked targets directly against disk. Test every new read-only shell/verification snippet once — including negative cases (missing path, partial match, optional directory absent) — so no command fails open.

### Step 3: DOUBT — Invoke fresh-context adversarial review

Use this prompt verbatim so it overrides balanced/praise-oriented defaults:

```text
Adversarial review. Find what is wrong with this artifact.
Assume the author is overconfident. Look for:
- Unstated assumptions
- Edge cases not handled
- Hidden coupling or shared state
- Ways the contract could be violated
- Existing conventions this might break
- Failure modes under unexpected input

Reviewer Evidence & Coverage Rules (MANDATORY):
1. Command-Backed Citations: Copy every quote and line number directly from a command (`grep -n`, `sed -n`) or line-numbered view run in THIS run.
2. Post-Compaction Re-Read: After any context compaction or summary resume, re-run inspection commands before reporting quotes, line numbers, statuses, or rule IDs.
3. Command-Backed Coverage & Checklists: Derive every count or coverage claim from command output in this run, and answer every CHECKLIST item with the command run and observed result.

Do NOT validate. Do NOT summarize. Find issues, or state explicitly that none were found after thorough examination.

ARTIFACT: <file paths or excerpt>
CONTRACT: <constraints>
CHECKLIST (optional): <item-by-item list>
```

For multi-reviewer panels, run each reviewer in an isolated zero-context process or session with zero cross-visibility.

**Second-opinion / cross-model check:** A single model shares blind spots with the author. In **interactive** mode, when not already using a decoupled second-opinion model, explicitly ask: *"Review complete. Want to run a decoupled second-opinion review, or skip?"* Confirm the CLI binary exists and responds cleanly before every invocation, pass files directly or via stdin, and halt on error. In **non-interactive** mode, skip cross-model and announce: *"Cross-model skipped: non-interactive context."*

### Step 4: RECONCILE — Verify and classify findings

Before classifying, batch parallel reads/searches to verify every cited quote, line number, status, rule ID, and coverage count against the source file. Treat any scope or checklist item lacking command-backed evidence as **unreviewed** and re-run before passing. When merging multi-reviewer panels, preserve finding IDs and reviewer attribution (marking duplicates).

Classify each verified finding in strict precedence order:

1. **Contract misread** — contract was unclear or incomplete; fix the contract first.
2. **Valid + actionable** — real defect requiring an artifact change.
3. **Valid trade-off** — real issue whose fix cost exceeds acceptance cost; document explicitly for the user.
4. **Noise** — false flag under missing context; note whether adding context prevents recurrence.

When folding fixes back, keep the artifact scannable: factor multi-clause rules exceeding `~600–800` chars into labeled sub-bullets, keep scope headers and sign-off summaries concise, preserve full normative parity, and run a full-file/sibling `rg` sweep for renamed terms or changed invariants before re-looping.

### Step 5: STOP — Bounded loop

Stop when:

- Findings are trivial or already considered, **or**
- The cycle cap is reached (**default: 3 cycles**, unless overridden by the caller or host config; escalate rather than lifting the bound — if the artifact still has substantive issues, return to Step 2 and decompose), **or**
- The user explicitly overrides.

**Doubt-theater check:** If 2+ cycles surface substantive findings and zero are classified as actionable, stop and escalate.

## Verification

- [ ] Non-trivial `CLAIM` + `WHY THIS MATTERS` stated before scrutiny.
- [ ] Pre-flight disk/path/snippet grounding completed; `ARTIFACT + CONTRACT (+ CHECKLIST)` passed without `CLAIM` or reasoning.
- [ ] Fresh-context read-only reviewer ran with the verbatim adversarial prompt and command-backed evidence rules.
- [ ] Second-opinion cross-model review explicitly offered (interactive) or skipped with announcement (non-interactive); zero silent failovers.
- [ ] Every quote, line number, structural reference, and coverage count verified against source; unreviewed scope re-run before passing.
- [ ] Findings classified via the 4-class precedence; reconciled edits kept scannable with sibling `rg` sweep completed.
- [ ] Stop condition met (trivial findings, cycle cap (default 3), user override, or doubt-theater escalation).
