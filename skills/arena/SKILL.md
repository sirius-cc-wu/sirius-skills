---
name: arena
description: "Spawn N parallel candidates at the same design or architectural task, cross-judge against an explicit rubric, pick a base, and graft the strongest parts of the losers into it. Use for /arena, 'arena this', or when competing architectural directions should be explored before committing to an ADR or execution plan."
---

# Arena (Competitive Design & Synthesis)

Open a checklist with one entry per phase (**Frame**, **Fan out**, **Cross-judge**, **Pick a base**, **Graft**, **Verify**) before launching candidates.

## When to Use

- Between **Playbook 6 (Investigation Spike)** and **Playbook 1 (Architectural)** when 2+ genuinely distinct architectural approaches exist (e.g., upstream `[patch.crates-io]` vs. repo-local lifecycle hook) and locking in the wrong shape would be costly.
- When a non-trivial spec, API boundary, or refactor would benefit from independent zero-context ("goldfish") proposals rather than anchoring on the first idea.
- Autonomously during **PB-1 Step 4 (Living Architecture)** before drafting `docs/architecture/<subsystem>.md` whenever a design hits an objective trigger: (1) irreversible persisted, wire, or ABI format; (2) 2+ competing architectural shapes remain open after PB-6 or Step 2 requirements; (3) 3+ crates/layers touched together; or (4) safety-critical, hardware, or concurrency lifecycle.

## Model & Runtime Integration (`~/.config/thinker/config.yaml`)

- **Open-Ended Design Arenas (Default — 3-Family Phase B Fan Out)**: Spawn 1 isolated read-only candidate per model family in parallel across independent CLIs and quota pools (degrading cleanly if a CLI is unavailable):
  - **Candidate A (`agy`)**: `agy --sandbox --mode plan --dangerously-skip-permissions --model gemini-4-neon-<budget> --print "..."` (Google Gemini quota)
  - **Candidate B (`claude`)**: `claude -p --model opus --effort high --permission-mode plan --no-session-persistence --disable-slash-commands` (Opus 5.6; Anthropic quota)
  - **Candidate C (`codex`)**: `codex exec -m gpt-6.2-sol --effort high --sandbox read-only --ephemeral --web-search disabled --no-read-memories -C <cwd> -o <out>` (explicit `--effort high` since default is `low`; never pass `--add-dir` as it grants write access; OpenAI quota; use `gpt-6.3-astra` only as explicit opt-in override for irreversible/safety-critical forks)
- **Fixed-Option Comparisons (Pre-Assigned Option A vs. Option B)**: May run single-CLI via `agy` using the Reviewer model from `~/.config/thinker/config.yaml` (`gemini-4-neon-<budget>` in `gemini` mode; `claude-opus-5-5-<min(budget, high)>` in `claude` mode) when structural divergence is already explicitly assigned.
- **Zero-Context ("Goldfish") Isolation & Cross-Judge Independence**: Each candidate runs in its own read-only process, writes only to external scratch (or an isolated worktree for code arenas), and never reads another candidate's output. The Phase C judge reads only the rubric and anonymous candidate paths (`Candidate A`, `Candidate B`, `Candidate C`), never the parent coordinator's preference; prefer a judge from a different model family than the leading candidate.

---

## Phase A: Frame

1. **State the target artifact** each candidate is producing (design proposal, module boundary, ADR draft, or prototype).
2. **Derive the rubric**: 3–6 concrete, gradeable criteria for what success looks like on *this* task (e.g., *failure-mode safety*, *diff/maintenance footprint*, *CI/build impact*, *testability*). Candidates see only the task and grounding—not the rubric weights—unless specific constraints are part of the problem statement.
3. **Assign isolated outputs**: Give each candidate its own external output location (`<appDataDir>/brain/<conversation-id>/scratch/arena/<slug>/candidate-<n>.md` or `$TMPDIR/arena/<slug>/candidate-<n>.md` for design arenas, never inside the target repository; or an isolated worktree via `bun scripts/worktree.ts create` for code arenas).

## Phase B: Fan Out

Launch all $N$ candidates in parallel (using the 3-family `agy` + `claude` + `codex` fan-out above for open-ended arenas, or single-CLI `agy` for fixed-option comparisons), each receiving:
- The exact problem statement and shared grounding paths (e.g., investigation report, target source files, CI config).
- Its assigned design direction (if comparing explicit options) or open prompt (if exploring divergent solutions).
- Instructions to write its proposal to its isolated output path and include a brief rationale noting alternatives considered and rejected.

If a candidate produces no output, proceed with $N-1$ and note the dropout.

## Phase C: Cross-Judge

Once all Phase B candidates complete, launch one read-only judge (via `agy`, `claude`, or `codex`, preferring a different model family than the leading candidate) with:
- The Phase A rubric.
- The candidate output paths (labeled `Candidate A`, `Candidate B`, ...).
- Instructions to score each candidate criterion-by-criterion against the rubric, cite concrete risks/strengths from each file, and recommend a base with rationale.

The judge runs in parallel with the coordinator's own end-to-end reading of the candidates.

## Phase D: Pick a Base

Read every candidate end-to-end and compare your criterion-by-criterion scoring with the Cross-Judge's verdict:
- Agreement confirms the base.
- Disagreement means either a bias or an ambiguous rubric—read both rationales before deciding.
- Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the smaller diff, cleaner boundary, or lower maintenance surface.

## Phase E: Graft

Walk each losing candidate once more for 1–2 concrete ideas worth porting into the chosen base (e.g., a race-condition guard, CI safety check, or companion fix).
- Fold each graft in coherently under one mental model; never paste conflicting mechanisms together.
- If candidates converge on one shape, ship the consensus shape with no graft. If they diverge because the problem was underspecified, reframe Phase A and re-run.

## Phase F: Verify & Hand Off

- Verify the synthesized design against the rubric and repo invariants (zero-warning builds, Pure Production API, CI compatibility).
- For **Playbook 1 / Playbook 2**: Record the chosen architecture in `docs/architecture/` (and `docs/proposals/` when an RFC is needed), run **Gate 1 (`bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design <target_files...>`)**, and then author the per-slice `docs/execution/<slice>.md` brief (local pre-flight only, zero Gate 1) before dispatching a Builder; author the concise `accepted` ADR in `docs/decisions/` after implementation passes Gate 2.

## Outputs

Present a concise synthesis summary containing:
- The rubric scores and chosen base (plus the Cross-Judge verdict).
- Each graft ported from losing candidates (and what was rejected and why).
- Recommended next Playbook step (e.g., PB-1 Architecture + Gate 1, then ephemeral Execution Plan + Builder, followed by a post-Gate 2 ADR).
