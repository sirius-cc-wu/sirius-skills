---
name: arena
description: "Spawn N parallel candidates at the same design or architectural task, cross-judge against an explicit rubric, pick a base, and graft the strongest parts of the losers into it. Use for /arena, 'arena this', or when competing architectural directions should be explored before committing to an ADR or execution plan."
---

# Arena (Competitive Design & Synthesis)

Open a checklist with one entry per phase (**Frame**, **Fan out**, **Cross-judge**, **Pick a base**, **Graft**, **Verify**) before launching candidates.

## When to Use

- After investigation or requirements discovery, when 2+ genuinely distinct architectural approaches exist (e.g., upstream `[patch.crates-io]` vs. repo-local lifecycle hook) and locking in the wrong shape would be costly.
- When a non-trivial spec, API boundary, or refactor would benefit from independent zero-context ("goldfish") proposals rather than anchoring on the first idea.
- Before drafting an architecture blueprint whenever a design hits a high-leverage trigger: (1) irreversible persisted, wire, or ABI format; (2) 2+ competing architectural shapes remain open; (3) 3+ crates/layers touched together; or (4) safety-critical, hardware, or concurrency lifecycle.

## Model & Runtime Independence

- **Model & Runner Binding**: Concrete candidate models, CLI runners, reasoning budgets, and read-only sandbox flags come from the consuming workflow or user configuration — never hardcode model IDs or vendor-specific CLI commands in this skill.
- **Open-Ended Design Arenas (Default — Multi-Family Phase B Fan Out)**: Spawn 1 isolated, read-only, zero-context ("goldfish") candidate per configured model family in parallel across independent runners/quota pools (degrading cleanly to the available families if fewer are configured).
- **Fixed-Option Comparisons (Pre-Assigned Option A vs. Option B)**: May run on a single configured model when structural divergence is explicitly assigned by the coordinator.
- **Cross-Judge Independence**: Each candidate writes only to external scratch (or an isolated worktree for code arenas) and never reads another candidate's output. The Phase C judge runs read-only, reads only the rubric and anonymous candidate paths (`Candidate A`, `Candidate B`, …), never sees the coordinator's preference, and should use a different model family than the leading candidate when available.

---

## Phase A: Frame

1. **State the target artifact** each candidate is producing (design proposal, module boundary, ADR draft, or prototype).
2. **Derive the rubric**: 3–6 concrete, gradeable criteria for what success looks like on *this* task (e.g., *failure-mode safety*, *diff/maintenance footprint*, *CI/build impact*, *testability*). Candidates see only the task and grounding—not the rubric weights—unless specific constraints are part of the problem statement.
3. **Assign isolated outputs**: Give each candidate its own external output location (`<appDataDir>/brain/<conversation-id>/scratch/arena/<slug>/candidate-<n>.md` or `$TMPDIR/arena/<slug>/candidate-<n>.md` for design arenas, never inside the target repository; or an isolated git worktree for code arenas).

## Phase B: Fan Out

Launch all $N$ candidates in parallel (using the configured multi-family runners for open-ended arenas, or a single configured model for fixed-option comparisons), each receiving:
- The exact problem statement and shared grounding paths (e.g., investigation report, target source files, CI config).
- Its assigned design direction (if comparing explicit options) or open prompt (if exploring divergent solutions).
- Instructions to write its proposal to its isolated output path and include a brief rationale noting alternatives considered and rejected.

If a candidate produces no output, proceed with $N-1$ and note the dropout.

## Phase C: Cross-Judge

Once all Phase B candidates complete, launch one independent read-only judge (preferring a different model family than the leading candidate) with:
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
- Record the chosen architecture in `docs/architecture/` (and `docs/proposals/` when an RFC is needed) and hand it off to your project's design review, implementation, and ADR workflow.

## Outputs

Present a concise synthesis summary containing:
- The rubric scores and chosen base (plus the Cross-Judge verdict).
- Each graft ported from losing candidates (and what was rejected and why).
- Recommended next step (e.g., record the synthesized architecture and hand off to design review or implementation).
