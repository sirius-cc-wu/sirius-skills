# Playbook 2: Tier 2 Feature Slice (Streamlined TDD)

**Trigger:** New capabilities, syntax additions, or business rules localized within an established crate/component boundary (skip ADR unless an architectural fork arises, in which case author a concise ADR strictly post-implementation — never upfront).
**Alpha Progression:** *Requirements* → *Acceptable*, *Work* → *Prepared* *(Architecture already selected)*.
**Pre-Build Human Sign-Off (`<= 1` HIL PR + Fast-Track):** Bundle localized requirements + any localized architecture mapping/glossary edits into **at most one** pre-build HIL PR cleared by Gate 1 (`ADR-010 D2`); eligible `<= 3`-file non-boundary changes may use the Small-Change Fast-Track.

## Steps

1. **Intake & Rule Capture**
   - Ingest issue or feature context.
   - **Small-Change Fast-Track (`ADR-010 D2`):** If the change touches `<= 3` code/test files (excluding `docs/requirements/` and `docs/execution/`) with zero protocol, wire, schema, security, `docs/architecture/`, or ADR-override scope, capture `R1..Rn` rules + failing acceptance examples in `docs/requirements/<module-id>.md`, obtain explicit approval in chat, commit `docs/requirements/` pre-Builder on the slice branch, waive pre-code Gate 1 (`ADR-009 D1` exception), and jump directly to Step 3 (Gate 2 verifies rules and code together).
   - Otherwise, map user steps and variations (`feature-mapping`) and extract thin business rules (`R1`, `R2`...) via `example-mapping` in `docs/requirements/<module-id>.md` (plus any localized `docs/architecture/<subsystem>.md` Abstraction-to-Evidence Mapping or lazy `docs/glossary.md` edits) inside an isolated worktree (`bun scripts/worktree.ts create docs/<slug> [base]`).
     - **Black-box boundary:** Keep `docs/requirements/<module-id>.md` strictly in external domain/protocol terms — zero internal source file paths, struct/method names, design-smell tables (which belong in Layer 2b `docs/architecture/`), or Layer 3 ADR amendment clauses/IDs.
     - **Living in-place spec:** For multi-phase initiatives or new rules on an existing module, update `docs/requirements/<module-id>.md` (or `<module-id>/<topic>.md`) in-place inside the Step 1–2 HIL worktree rather than creating phase-stacked patch files (`*-phase2.md` superseding `*-phase1.md`); keep phase transition deltas/`Why` in `docs/proposals/`, PR descriptions, and post-implementation `docs/decisions/`; keep body prose timeless and self-contained without delivery-phase or proposal-only jargon (`Phase 2`, `non-Phase-2`, `HIL #1` checklists; outbound header provenance links are fine).

2. **Gate 1 Review & MANDATORY HUMAN SIGN-OFF (`<= 1` Pre-Build HIL PR)**
   - **Autonomous Gate 1 Review (Zero-HIL):** Before opening or presenting the GitHub Pull Request for human sign-off, Thinker **must** run `bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design --checklist scratch/<R1..Rn-checklist>.md docs/requirements/<module-id>.md [<companion-doc>...]` (per `ADR-005 D7`) and reconcile all verified findings autonomously per `AGENTS.md` Gate 1 Timing.
   - **Editorial Compression (`doc-simplification`):** After Gate 1 converges and strictly **before** committing/pushing (`Open PR`), run `doc-simplification` when bloated or repetitive; if structural passes (`Passes 1-4`) alter normative rule tables or prose, run `bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate1 --kind design --parity-only` (`--scope ... --context <baseline>` or `--diff <ref>`) before commit/push.
   - **MANDATORY HUMAN SIGN-OFF (`<= 1` Pre-Build HIL PR):** Confirm `git diff --name-only <base>...HEAD -- 'docs/*/index.md'` is empty, commit, push, and open **one** GitHub Pull Request bundling `docs/requirements/<module-id>.md` (plus any split `<topic>.md`) with any localized `docs/architecture/` mapping or `docs/glossary.md` edits (refreshing PR title/description via `gh pr edit` if Gate 1 changed rules/scope), present the journey flow, rules summary, and PR URL for async review before planning or implementation, run the post-rebase duplicate-term check and commit `status: "accepted"` + `verified` pre-merge if glossary files changed, and prune the worktree upon merge. For follow-up commits while this HIL PR is open, follow Cross-Cutting Practice #3 (**Mid-Review Delta Receipt & Review Bookmark**) in [SKILL.md](../SKILL.md).

3. **Just-in-Time Execution Plan & Pre-Flight Grounding (Zero-HIL, Zero Gate 1)**
   - Package a just-in-time per-slice execution plan in `docs/execution/<slice>.md` (`planning-and-task-breakdown`), linking the governing rules and any architecture mapping without duplicating them.
   - Run **local pre-flight grounding** on `docs/execution/<slice>.md` (verify target file paths, symbol wiring, verification commands, and `bun run okf:validate` when configured) before Step 4 Builder dispatch—never run Gate 1 on `docs/execution/` (`ADR-010 D1`).

4. **Builder Dispatch (Mode A)**
   - Verify clean pre-dispatch state (`git status --porcelain`).
   - Allocate isolated worktree: `bun scripts/worktree.ts create <branch-name> [base]`.
   - Commit `docs/execution/<slice>.md` (and `docs/requirements/<module-id>.md` pre-Builder after chat approval when using the Small-Change Fast-Track) on the slice branch, then dispatch builder subagent with the Example Mapping rules, explicit file scope, read-only `docs/glossary.md` / `docs/glossary/<context>.md` (if present), and any human-approved Step 2 HIL PR ADR override record (`--context`); builder executes Red-Green-Refactor TDD, verifies with the test runner under fatal warning flags, and commits atomically via explicit paths.

5. **Acceptance Verification, Gate 3 & Post-Impl ADR**
   - Verify 100% of defined rules pass in the builder's test matrix (and via Gate 2 qualification via `bun /home/ccwu/thinker/scripts/goldfish-runner.ts --stage gate2` when configured, passing any `docs/glossary.md` or human-approved HIL ADR override via `--context`), then clean up ephemeral `docs/execution/<slice>.md` post-qualification (`ADR-010 D1`).
   - Pass the cross-cutting Gate 3 check (see `SKILL.md`) whenever a runtime verification harness exists or before cutting any release tag.
   - Package the completed deliverable or open a PR via `create-pr`.
   - **Post-Implementation ADR (only if an architectural fork arose, unless `--no-adr`):** Author the concise (`3–6 KB`, 1–2 page), text-only `accepted` ADR in `docs/decisions/adr-XXX-<slug>.md` via `architecture-decision-records` strictly after verified implementation (never upfront) in an isolated `docs/` worktree, clear autonomous Gate 1 (`--kind design`), and ship it via PR-backed human sign-off (pruning the worktree upon merge).
