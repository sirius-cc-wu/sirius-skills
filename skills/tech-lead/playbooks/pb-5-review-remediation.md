# Playbook 5: Review Remediation (Gate 2 & PR Findings)

**Trigger:** Unresolved PR comments, Gate 2 review findings, or security audit issues.
**Alpha Progression:** *Work* → *Concluded (Targeted)*.

## Steps

1. **Review Intake & Audit**
   - Run multi-axis review using `code-review-and-quality` or `review-pr`, or ingest Gate 2 reviewer findings.
   - Surface findings with stable identifiers (`R1`, `R2`), severities, governing invariants, and locations.

2. **Mandatory Holistic Pattern Sweep & Sibling Symmetry Audit**
   - When a finding identifies a recurring smell or anti-pattern (such as test hooks in production files, leaky abstractions, unhandled errors, visibility mismatches, dead code, or compiler warnings), **do not scope the fix to only the cited line or file**.
   - Sweep the git diff and touched packages/crates for every sibling instance of that anti-pattern.
   - **Sibling Path Symmetry Audit:** When introducing an IoC seam, error boundary, or timeout to a capability, audit direct sibling dependencies in the same caller to prevent accidental architectural asymmetry. If a sibling is intentionally left concrete, record the rationale in the task brief or ADR.
   - Consolidate all discovered occurrences into one unified remediation scope (`R1.1`, `R1.2`, ...) so the builder resolves every site in one round.

3. **Human Selection Gate**
   - Present consolidated findings to the operator. Operator selects authorized must-fix IDs. When review feedback requests cross-module structural refactoring unrelated to the PR's core behavior, route it to a follow-up **PB-9** slice rather than bloating the active PR.

4. **Builder Remediation Dispatch (Mode B)**
   - Dispatch builder subagent in Mode B (Scoped Remediation) in an isolated worktree with the authorized IDs and full sibling site list.
   - Enforce Pure Production APIs (first-class Dependency Injection seams; zero test hooks or conditional test switches in `src/`), visibility matching signatures, and live caller wiring.
   - Builder reproduces the defect with a failing test, applies the minimal fix, compiles with zero warnings under fatal warning flags (`-D warnings` / `-Werror` / `strict: true`), and generates a Remediation Disposition Report.

5. **Confirm & Re-verify**
   - Inspector re-verifies the fix, validates zero compiler warnings, and confirms a clean diff and passing tests.
   - **Option 3B (Single-Lane Non-Behavioral Gate 2 Re-Verification):** When Gate 2 Round 1 passed one lane cleanly at `<prev-sha>` and the other lane raised **only strictly non-behavioral findings**, Thinker may re-verify with `bun scripts/goldfish-runner.ts --stage gate2 --lane <failing-lane> --diff <prev-sha> [--context <hil2-override>] [--checklist <file>] --cwd <worktree> <remediated-files...>` (retaining `--context` when an HIL #2 override applies and `--checklist` when `<failing-lane>` is `spec-qualification` or checklist-scoped) **only after** Thinker directly verifies: (a) a clean worktree (`git status --porcelain`), (b) full parity between `<remediated-files...>` and `git diff --name-only <prev-sha>`, and (c) via `git diff <prev-sha>` plus Builder's fatal-warning test/build output that edits touched solely comments, docstrings, formatting, or local/private identifiers (never test function names, doc-linked/public symbols, production logic, test assertions, or contracts), and records both `<prev-sha>` and `<new-sha>` plus the diff check in the Stage 5 qualification report (`ADR-005 I2`). Whenever production logic, tests, contracts, or public/test identifiers change, always re-run both Gate 2 lanes.
   - When posting remediation replies on GitHub PR threads, leave commit SHAs unquoted (without backticks) so GitHub autolinks them.
