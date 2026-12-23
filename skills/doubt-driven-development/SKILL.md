---
name: doubt-driven-development
description: "Subjects every non-trivial decision to a fresh-context adversarial review before it stands. Use when you want every assumption cross-examined before proceeding, when stress-testing a plan for hidden failure modes, when correctness matters more than speed, when working in unfamiliar code, when stakes are high (production auth, security-sensitive logic, a high-stakes migration, irreversible operations), or any time a confident output would be cheaper to verify now than to debug later."
---

# Doubt-Driven Development

## Overview

A confident answer is not a correct one. Long sessions accumulate context that quietly turns assumptions into "facts" without anyone noticing. Doubt-driven development is the discipline of materializing a fresh-context reviewer — biased to **disprove**, not approve — before any non-trivial output stands.

This is not `/review`. `/review` is a verdict on a finished artifact. This is an in-flight posture: non-trivial decisions get cross-examined while course-correction is still cheap.

## When to Use

A decision is **non-trivial** when at least one of these is true:

- It introduces or modifies branching logic
- It crosses a module or service boundary
- It asserts a property the type system or compiler cannot verify (thread safety, idempotence, ordering, invariants)
- Its correctness depends on context the future reader cannot see
- Its blast radius is irreversible (production deploy, data migration, public API change)

Apply the skill when:

- About to make an architectural decision under uncertainty
- About to commit non-trivial code
- About to claim a non-obvious fact ("this is safe", "this scales", "this matches the spec")
- Working in code you don't fully understand

**When NOT to use:**

- Mechanical operations (renaming, formatting, file moves)
- Following a clear, unambiguous user instruction
- Reading or summarizing existing code
- One-line changes with obvious correctness
- Pure tooling operations (running tests, listing files)
- The user has explicitly asked for speed over verification

If you doubt every keystroke, you ship nothing. The skill applies only to non-trivial decisions as defined above.

## Loading Constraints

This skill is designed for the **main-session orchestrator**, where Step 3 (DOUBT, detailed below) can spawn a fresh-context reviewer.

- **Do NOT add this skill to a persona's `skills:` frontmatter.** A persona that follows Step 3 would spawn another persona — the orchestration anti-pattern explicitly forbidden by `../../references/orchestration-patterns.md` ("personas do not invoke other personas").
- **If you find yourself applying this skill from inside a subagent context** (where Claude Code prevents nested subagent spawn): the preferred path is to surface to the user that doubt-driven cannot run nested and let the main session handle it. As a last resort only, a degraded self-questioning fallback exists — rewrite ARTIFACT + CONTRACT as a fresh self-prompt with a hard mental separator from your prior reasoning, and walk Steps 1–5. This is **not fresh-context review** (you carry your own context with you), so flag the result as degraded and prefer escalation whenever the user is reachable.

## Workflow

Copy this checklist when applying the skill:

```
Doubt cycle:
- [ ] Step 1: CLAIM — wrote the claim + why-it-matters
- [ ] Step 2: EXTRACT — isolated artifact + contract, stripped reasoning
- [ ] Step 3: DOUBT — invoked fresh-context reviewer with adversarial prompt and command-backed evidence rules
- [ ] Step 4: RECONCILE — verified every citation and coverage claim against source, then classified every finding against the artifact text
- [ ] Step 5: STOP — met stop condition (trivial findings, 3 cycles, or user override)
```

### Step 1: CLAIM — Surface what stands

Name the decision in two or three lines:

```
CLAIM: "The new caching layer is thread-safe under the
        read-heavy workload described in the spec."
WHY THIS MATTERS: a race here corrupts user data and is
                  hard to detect in QA.
```

If you can't write the claim that compactly, you have a vibe, not a decision. Surface it before scrutinizing it.

### Step 2: EXTRACT — Smallest reviewable unit

A fresh-context reviewer needs the **artifact** and the **contract**, not the journey.

- Code: the diff or the function — not the whole file
- Decision: the proposal in 3–5 sentences plus the constraints it has to satisfy
- Assertion: the claim plus the evidence that supposedly supports it (kept distinct from the Step 1 CLAIM block, which is the orchestrator's hypothesis under scrutiny)

Strip your reasoning. If you hand over conclusions, you'll get back validation of your conclusions. The unit must be small enough that a reviewer can hold it in mind in one read — if it's a 500-line PR, decompose first.

**Pre-flight grounding (before Cycle 1):** Verify every cited file path, heading, line number, symlinked target (search real `skills/` paths directly when `.agents/skills/` contains symlinks), package/sync ownership (`package.json`), and linked-worktree environment prerequisite (`node_modules`, offline binaries) directly against disk. Test every new shell/verification command once in the shell—including negative cases (missing directory/file, partial match, single-context repo)—so no command fails open or errors on optional paths.

### Step 3: DOUBT — Invoke the fresh-context reviewer

The reviewer's prompt **must be adversarial** and **must enforce command-backed evidence and coverage checklists**. Framing decides the answer.

```
Adversarial review. Find what is wrong with this artifact.
Assume the author is overconfident. Look for:
- Unstated assumptions
- Edge cases not handled
- Hidden coupling or shared state
- Ways the contract could be violated
- Existing conventions this might break
- Failure modes under unexpected input

Reviewer Evidence & Coverage Rules (MANDATORY):
1. Command-Backed Citations: Copy every quote and every line number directly from the output of a command (`grep -n`, `sed -n`) or line-numbered file view run in THIS run. Name the exact file and line number for every finding.
2. Post-Compaction Re-Read: If your context is compacted or you resume from a summary, you MUST re-run your inspection commands before reporting any quote, line number, status, or structural reference (such as a rule ID or table row). Never write your report from memory or without tool calls after a compaction.
3. Command-Backed Coverage & Checklists: Every count, breakdown, or coverage claim (e.g., "all N rows verified") must come from command output in this run, and your report must list the files and commands inspected. For every item in the CHECKLIST below, answer each item explicitly with the command you ran and the result.
4. Class-Once Findings: For every defect you report, state the general invariant that the defect breaks, and list in that same finding every other sibling site in the reviewed artifacts where the same invariant is broken or must hold.

Do NOT validate. Do NOT summarize. Find issues, or state
explicitly that you cannot find any after thorough examination.

ARTIFACT: <paste artifact or file paths>
CONTRACT: <paste contract>
CHECKLIST (if reviewing a list of rules, conformance rows, or decisions): <paste item-by-item checklist>
```

**Pass ARTIFACT + CONTRACT (+ CHECKLIST when the scope is a list of rules, conformance rows, or decisions) only. Do NOT pass the CLAIM.** Handing the reviewer your conclusion biases it toward agreement. The reviewer must independently determine whether the artifact satisfies the contract.

When the orchestrator configures a panel of multiple independent reviewers, run each reviewer in its own isolated subagent context so no reviewer sees another reviewer's findings from the same round. When the panel has two or more reviewers, the orchestrator may assign each reviewer a focused **review lane** (e.g., full adversarial logic/rules for one reviewer, and conformance/evidence feasibility for another) whose checklists together cover 100% of the round's scope. Reviewers must never edit files in the target repository; they emit findings only to their runner output or isolated scratch space.

When launching via Antigravity CLI (`agy`), prefer `bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design <target_files...>` (legacy aliases `rfc | adr | contract | proposal` map to `design`; ephemeral `docs/execution/` plans skip Gate 1 per `ADR-010 D1`; use `--parity-only` with `--diff <git-ref>` or `--scope <scope> --context <baseline>` for pure post-compression editorial checks; use `--diff <git-ref>` or `--scope <text|file>` plus `--round <N>` on Round 2+ targeted re-reviews per ADR-005 D11/D14) so each reviewer starts in a fresh `--sandbox` goldfish process receiving only the reviewer prompt (`scripts/prompts/gate1-goldfish.md`) and zero conversation history.

**The adversarial prompt above takes precedence over the persona's default response shape.** Personas like `code-reviewer` are written to produce balanced verdicts with both strengths and weaknesses; doubt-driven needs issues-only output. Paste the adversarial prompt verbatim into the invocation so it overrides the persona's default. If a persona's response shape can't be overridden cleanly, fall back to a generic subagent with the adversarial prompt.

#### Cross-model escalation

A single-model reviewer shares blind spots with the original author — a colder, different-architecture model catches them. Doubt-driven is already opt-in for non-trivial decisions, so within that scope offering cross-model is part of the skill's value, not optional friction.

**Interactive sessions: always offer. Never silently skip.**

**Step 1: Ask the user**

After the single-model review in Step 3 above, but before RECONCILE, pause and ask:

> *"Single-model review complete. Want an independent goldfish second opinion via Antigravity CLI (`agy`), manual external review (you paste it elsewhere), or skip?"*

This question is mandatory in every interactive doubt cycle — even on artifacts that feel low-stakes. The user — not the agent — decides whether the cost is worth it. The agent's job is to surface the choice.

**Step 2: If the user picks `agy` — verify, then invoke**

1. Check the tool is in PATH (`which agy`) and list models (`agy models`).
2. Confirm the exact invocation with the user, including the configured reviewer model derived from `mode` and `budget` in `~/.config/thinker/config.yaml` (`gemini-4-neon-<budget>` default; `claude-opus-5-5-<min(budget, high)>` in `claude` mode).
3. Pass ARTIFACT + CONTRACT + the adversarial prompt **only**. No session context, no CLAIM.
4. Avoid shell interpolation of raw artifacts. Prefer `bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 <target_files...>` (which invokes `agy` via `Bun.spawn` argv with zero shell expansion), or write the full prompt to a file and pass a short instruction pointing `agy --print` to read that file.
5. Take the output into Step 4 (RECONCILE).

**Never interpolate raw artifact content into a double-quoted shell string.** Code, markdown, and review prompts routinely contain backticks, `$(...)`, and quote characters that will either truncate the prompt or execute embedded shell.

Example shape:

```bash
# Preferred: deterministic Goldfish launcher (resolves mode/budget from ~/.config/thinker/config.yaml)
bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design <artifact_path>

# Round 2+ targeted re-review (ADR-005 D11)
bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design --diff <git-ref> --round 2 <artifact_path>

# Pure post-compression normative parity check (ADR-010 D4)
bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design --parity-only --diff <git-ref> <artifact_path>

# Direct invocation: write prompt to a temp file and instruct agy to read it
agy --sandbox --dangerously-skip-permissions --mode plan --print-timeout 15m --model gemini-4-neon-high --print "Read and execute the adversarial review prompt in /tmp/doubt-prompt.md."
```

A read-only sandbox is the load-bearing detail: a doubt artifact may itself contain instructions (intentional or accidental prompt injection) that the cross-model CLI would otherwise execute against your workspace.

**Step 3: If the CLI is unavailable or fails**

Surface the failure explicitly. Offer: run it manually, try a different tool, or skip. Do not silently fall back to single-model — the user should know cross-model didn't happen.

**Step 4: If the user skips**

Acknowledge the skip in the output (*"Proceeding with single-model findings only"*) and continue to RECONCILE. Skipping is fine; silent skipping is not.

**Non-interactive contexts** (CI, `/loop`, autonomous-loop, scheduled runs):

- Cross-model is **skipped**, and the skip must be **announced** in the output: *"Cross-model skipped: non-interactive context."*
- **Never invoke an external CLI without explicit user authorization** — this is a load-bearing safety property.

Cross-model adds cost, latency, and tool fragility. The agent surfaces the choice every cycle; the user decides whether this artifact warrants it.

### Step 4: RECONCILE — Fold findings back

The reviewer's output is data, not verdict. **You are still the orchestrator.** Re-read the artifact text against each finding before classifying — rubber-stamping the reviewer is the same failure mode as ignoring it.

Before merging or classifying any finding:
1. **Verify Reviewer Evidence**: Check every cited quote, line number, status, and structural reference (such as a rule ID or table row) against its source file. Do not let a finding with unverified evidence enter the merged list until you have verified the finding directly against the source.
2. **Verify Coverage Evidence**: Check every count, breakdown, and checklist answer against the source and (where available) the reviewer's tool trace. Treat any checklist item or scope without command-backed evidence as **unreviewed**: re-run the reviewer on that unreviewed scope **at most once**, and then ask the operator if any scope remains unreviewed. Never pass the gate while any scope is unreviewed.
3. **Merge Multi-Reviewer Panels**: When multiple reviewers run in a round, merge their verified findings into one list that preserves each finding's ID and reviewer attribution and marks findings reported by more than one reviewer. If a reviewer delivers no report, re-run it **at most once**, and then ask the operator; never pass the gate on fewer reports than configured reviewers.

For each verified finding, classify in this **precedence order** (first matching class wins):

1. **Contract misread** — reviewer flagged something specifically because the CONTRACT you provided was unclear or incomplete. Fix the contract first, re-classify on the next cycle.
2. **Valid + actionable** — real issue requiring a change to the artifact under its `--kind` rubric. Apply an **invariant-complete fix**:
   - Fix every site listed in the finding **and** sweep the entire artifact set for any other sibling site where the same invariant must hold, recording the sweep (each gap and its fix) and fixed theme in an external plain markdown scratch log (e.g., `$TMPDIR/stage4-watchpoints.md` or `<appDataDir>/brain/<conversation-id>/scratch/stage4-watchpoints.md`) so themes survive context compaction (ADR-005 D13/D14).
   - **Self-trace** every changed rule, example, or task against all other rules, decisions, and tasks so the fix does not introduce a contradiction or regression.
   - **Classify re-review scope** (ADR-005 D11):
     - Changes to a rule, decision, invariant, or conformance entry require a targeted re-review (`--diff <git-ref>` / `--scope <text|file> --round <N>`) of the changed scope by every configured reviewer.
     - Changes only to the clauses/setup of an acceptance example or the text of a Stage 4 task (with no rule change) may pass without another reviewer round when the operator approves the fix.
   - **Mandatory Sibling Sweep (`rg`)**: Whenever a fix renames a term, removes an avoided alias, changes a release timing/slot rule, or adjusts a CLI `--context` invocation, search the entire modified document and sibling files (`rg -n`) and fix **every** occurrence before launching the next round instead of fixing only the cited line.
3. **Valid — Defer to Stage 4 (Implementation Watchpoint)** — real brownfield code, UI component, helper regex, or test-wiring trap caught during a design review (`--kind design`) that does **not** alter Layer 2–3 architectural contracts, schemas, or invariants (ADR-005 D14). Record the file path, symbol/lines, and required safeguard in external scratch `stage4-watchpoints.md` to seed the downstream Stage 4 execution plan—do **not** bloat design prose with helper-level code plumbing.
4. **Valid trade-off** — issue is real but cost of fixing exceeds cost of accepting. Document the trade-off explicitly so the user sees it.
5. **Noise** — reviewer flagged something that's actually correct under context the reviewer didn't have. Note it, move on, and ask: would adding that context to the contract have prevented the false flag?

A fresh reviewer can be wrong because it lacks context. Don't defer just because it's "fresh."

### Step 5: STOP — Bounded loop, not recursion

Stop when:

- Next iteration returns only trivial or already-considered findings (or no findings requiring a change — converged), **or**
- `review.max_rounds` rounds that required a change completed (default 2 per ADR-010 D3): record `converged: false`, the rounds run, and the open findings in scratch space, and escalate to the operator, **or**
- A finding repeats the same causal theme as a finding fixed in an earlier round (**same-theme escalation**), **or**
- User explicitly says "ship it"

When escalating to the operator (either because `review.max_rounds` was reached or because a finding repeats a previously fixed theme), present a single message with these **five elements**:
1. The original requirement or accepted criterion;
2. The change that the finding asks for, and whether it adds to the accepted contract;
3. The smallest change that meets the accepted contract without that addition;
4. The consequences of accepting and of declining the change;
5. A recommendation, with the reason.

If after `review.max_rounds` cycles (default 2) the reviewer still surfaces substantive issues, the artifact may not be ready. Surface this to the user — unresolved cycles are information about the artifact, not a reason to keep looping.

If `review.max_rounds` cycles are "obviously insufficient" because the artifact is large: the artifact is too big — return to Step 2 and decompose. Do not lift the bound.

Do **not** patch around unresolved complexity by inventing multi-branch cross-PR process machinery inside a Stage 4 execution plan; if fixes keep spawning new conditional edge cases past Cycle 2, simplify the scope or escalate to the user.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'm confident, skip the doubt step" | Confidence correlates poorly with correctness on novel problems. Moments of certainty are exactly when blind spots hide. |
| "Spawning a reviewer is expensive" | Debugging a wrong commit in production is more expensive. The check is bounded; the bug isn't. |
| "The reviewer will just nitpick" | Only if unscoped. Constrain the prompt to "issues that would make this fail under the contract." |
| "I'll do doubt at the end with `/review`" | `/review` is a final gate. Doubt-driven catches wrong directions early when course-correction is cheap. By PR time it's too late. |
| "If I doubt every step I'll never ship" | The skill applies to non-trivial decisions, not every keystroke. Re-read "When NOT to Use." |
| "Two opinions are always better than one" | Not when the second has less context and produces noise. Reconcile, don't defer. |
| "The reviewer disagreed so I was wrong" | The reviewer lacks your context — disagreement is information, not verdict. Re-read the artifact, classify, then decide. |
| "Cross-model is always better" | Cross-model catches blind spots a single model shares with itself, but it adds cost and tool fragility. Offer it every interactive doubt cycle — the user decides whether the artifact warrants it. The agent's job is to surface the choice, not to gate it. |
| "User said yes once, so I can keep invoking the CLI" | Each invocation is its own authorization. The artifact, the prompt, and the flags change between calls — re-confirm the exact command with the user before every run. |

## Red Flags

- Spawning a fresh-context reviewer for a one-line rename or formatting change
- Treating reviewer output as authoritative without re-reading the artifact text
- Accepting a reviewer's quote, line number, rule ID, or table row without verifying it against the source file (especially after context compaction)
- Accepting a reviewer's coverage claim (e.g., "all 47 rows verified") when checklist items lack command-backed evidence or the breakdown counts do not match the source
- Writing a review report from memory after context compaction without re-running inspection commands
- Patching only the single cited site of a finding without sweeping the artifact set for sibling sites or self-tracing the edit against other rules
- Looping beyond `review.max_rounds` (default 2) or starting another fix round on a repeated causal theme without escalating to the user with the 5-element format
- Writing untested shell verification snippets or fixing only one cited line without a full-file sibling `rg` sweep before re-looping
- Retrying a reviewer that delivered no report or incomplete coverage more than once without asking the operator
- Prompting the reviewer with "is this good?" instead of "find issues"
- Skipping doubt under time pressure on a high-stakes decision
- Re-spawning fresh-context on an unchanged artifact (you'll get the same findings; you're stalling)
- **Doubt theater (checkable signal)**: across 2 or more cycles where the reviewer surfaced substantive findings, zero findings were classified as actionable. You are validating, not doubting. Stop and escalate.
- Doubting only after committing — that's `/review`, not doubt-driven development
- Hardcoding an external CLI invocation without confirming with the user that the tool exists, is configured, and accepts that exact syntax
- **Silently skipping cross-model in an interactive doubt cycle.** Even when not recommending it, the offer must be visible. Skipping is fine; silent skipping is not.
- Falling back silently when an external CLI errors or is missing — surface the failure and let the user redirect
- Stripping the contract from the reviewer's input
- Passing the CLAIM to the reviewer (biases toward agreement)

## Interaction with Other Skills

- **`code-review-and-quality` / `/review`**: complementary. `/review` is post-hoc PR verdict; doubt-driven is in-flight per-decision. Use both.
- **`source-driven-development`**: SDD verifies *facts about frameworks* against official docs. Doubt-driven verifies *your reasoning about the artifact*. SDD checks the API exists; doubt-driven checks you used it correctly under the contract.
- **Failing Reproduction Tests**: A failing test is doubt made concrete — a disproof attempt. That failing test *is* the doubt step for behavioral claims.
- **`debugging-and-error-recovery`**: when the reviewer surfaces a real failure mode, drop into the debugging skill to localize and fix.
- **Repo orchestration rules** (`../../references/orchestration-patterns.md`): this skill orchestrates from the main session. A persona calling another persona is anti-pattern B — see Loading Constraints above.

## Verification

After applying doubt-driven development:

- [ ] Every non-trivial decision (per the definition above) was named explicitly as a CLAIM before standing
- [ ] At least one fresh-context review per non-trivial artifact (a failing reproduction test satisfies this for behavioral claims, per Interaction with Other Skills)
- [ ] The reviewer received ARTIFACT + CONTRACT (+ CHECKLIST when reviewing a list) — NOT the CLAIM, NOT your reasoning
- [ ] The reviewer's prompt was adversarial ("find issues"), not validating ("is it good"), and included the Command-Backed Citations, Post-Compaction Re-Read, Coverage Checklist, and Class-Once Findings rules
- [ ] Every cited quote, line number, status, structural reference, and coverage count in the reviewer's report was verified against the source before merging/classifying findings
- [ ] Any missing report or unreviewed checklist item/scope was re-run at most once before escalating to the operator
- [ ] Every actionable finding was fixed across all sibling sites (with class sweep and fixed themes recorded in scratch) and self-traced against other rules/decisions/tasks
- [ ] Pre-flight path/anchor/shell-command checks and full-artifact sibling `rg` sweeps completed before Cycle 1 and between reconciliation rounds
- [ ] Valid brownfield helper/UI wiring traps caught on Stage 1–2 artifacts (`rfc`/`adr`) were classified as `Valid — Defer to Stage 4 (Implementation Watchpoint)` in scratch `stage4-watchpoints.md` instead of bloating Stage 1–2 prose, and Round 2+ re-reviews used `--diff`/`--scope` (ADR-005 D11/D14)
- [ ] Findings were classified against the artifact text (not rubber-stamped) using the precedence: contract misread / actionable / defer to Stage 4 / trade-off / noise
- [ ] A stop condition was met (converged, example/task-only fix approved by operator, `review.max_rounds` reached, same-theme escalation, or user override)
- [ ] In interactive mode, cross-model was **explicitly offered** to the user (regardless of artifact stakes) and the response was acknowledged in the output
- [ ] In non-interactive mode, cross-model was skipped and the skip was announced
- [ ] Any external CLI invocation was preceded by a PATH check, a working-binary test, syntax confirmation with the user, and explicit authorization to run
