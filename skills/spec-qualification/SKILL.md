---
name: spec-qualification
description: Qualifies an implemented change, Builder Execution Report, and git diff against its governing behavioral specification (contracts, rules), anti-phantom call paths, and Architecture Decision Records (ADRs) to issue a binary Verified or Unverified verdict without executing builds directly.
---

# Spec Qualification

## Overview

`spec-qualification` audits an implemented change to confirm that it strictly fulfills its governing behavioral specifications and preserves architectural invariants.

It is a **contractual acceptance gate**, distinct from general code review (`code-review-and-quality`):
- `code-review-and-quality` evaluates **code craftsmanship & health** (readability, simplicity, security, maintainability).
- `spec-qualification` evaluates **contractual conformance** (rule traceability, assertion authenticity, ADR invariants, anti-phantom call paths).

### The Independent Inspector Rule
The evaluator operates as a **non-executing inspector**:
- **Cognitive & Context Isolation**: The evaluator must be independent of the author/implementer and operate with read-only inspection tools.
- **Evidence-Based Inspection**: The evaluator audits the code diff and execution receipts (test logs, pass/fail counts, coverage evidence). It does not compile or run test runners directly.
- **Two-Lane Goldfish Pairing**: Runs concurrently in **Lane 2** alongside `code-review-and-quality` in **Lane 1**, each executed by a separate fresh-context ("goldfish") `agy` read-only reviewer process so contract qualification and code craftsmanship are audited independently.

### Command-Backed Reviewer Evidence, Coverage Checklists & Convergence
To prevent hallucinated quotes, wrong line numbers, unbacked coverage claims, or non-converging review loops:
1. **Command-Backed Citations**: Every reviewer must copy every quote and every line number directly from the output of a command (`grep -n`, `sed -n`) or line-numbered file view executed in the same run, naming the exact file and line number.
2. **Post-Compaction Re-Read**: After a context compaction, or when resuming from a summary, a reviewer must run its inspection commands again before reporting any quote, line number, status, or structural reference (such as a rule ID `R1..Rn` or a conformance table row). It must never write its report without tool calls after a compaction.
3. **Checklist-Backed Coverage Evidence & Review Lanes**: Every count, breakdown, or coverage claim (e.g., "100% Example Mapping rule coverage" or "all N rows verified") must come from command output of the same run, and the report must list the files and commands inspected. The orchestrator must pass the list of specification rules (`R1, R2, ...`) or conformance rows as an explicit checklist, and the reviewer must answer each checklist item with the command it ran and the result. When two or more reviewers run, the orchestrator may assign each reviewer a focused review lane whose checklists together cover the whole scope.
4. **Class-Once Findings & Invariant-Complete Remediation**: Each reviewer finding about a defect must state the invariant that the defect breaks and list every sibling site in the reviewed artifacts where the same invariant is broken or must hold. When routing to review remediation, the brief must carry the invariant and every sibling site so the Builder fixes all of them in one round.
5. **Orchestrator Verification, Bounded Retries & Convergence**: Before issuing a canonical `VERIFIED` or `UNVERIFIED` verdict, the orchestrator must verify every cited quote, line number, status, structural reference, and coverage count against its source file (and tool trace where available). Any missing report or unreviewed scope must be re-run **at most once** before asking the operator, and the gate must never pass with unreviewed scope. A gate runs at most `review.max_rounds` fix rounds (default 2) on one artifact set; if the last allowed round still requires a change, or if a finding repeats a previously fixed causal theme, the orchestrator stops, records `converged: false` (when at the round limit), and escalates to the operator with the five-element format (original requirement, requested change and whether it adds to the contract, smallest compliant change, consequences of accepting/declining, and recommendation).

---

## Required Ingest Artifacts

Before qualifying a change, obtain and review:
1. **Normative Behavioral Specification & Living Architecture**: `docs/requirements/<module-id>.md` (system operations, postconditions, and Example Mapping rules $R_1, R_2, \dots$) and `docs/architecture/<subsystem>.md` (boundaries, internal seams, and native rules `A1..An`).
2. **Pre-Existing Governing ADRs**: Boundary invariants, prohibited shortcuts, and layer rules from accepted ADRs governing the subsystem (new ADRs for the current change are authored post-Gate 2 at Stage 5, except standalone operator-triggered Pre-Build Human-Led ADRs). Gate 2 audits against `docs/requirements/`, `docs/architecture/`, and active clauses of pre-existing `accepted` ADRs, **excluding**:
   - superseded ADRs (`status: "superseded"` with `superseded_by` in YAML frontmatter), and
   - older ADR invariants recorded in the human-approved HIL #2 `docs/architecture/<subsystem>.md` (`## Pending ADR Supersessions` note approved in Draft PR #2) passed via `--context docs/architecture/<subsystem>.md` to both Gate 2 lanes (never an unapproved zero-HIL `docs/execution/` waiver alone; carried across intermediate stacked slices until Thinker ships the superseding ADR using pure supersession and cleans up the blueprint note after the terminal slice passes Gate 2, mandatory even when `--no-adr` is set).
3. **Execution Report**: Test runner output, pass/fail counts, and commit hashes.
4. **Code Diff**: All modified production and test files.

> **Never Qualify Against Proposals**: Do **not** qualify implementations against frozen point-in-time proposals (`docs/proposals/`, `docs/rfcs/`, or `docs/intent/`). Proposals are historical decision inputs, not living specifications; only accepted Layer 2 artifacts (`docs/requirements/`, `docs/architecture/`) and pre-existing accepted ADRs (`docs/decisions/`) govern Gate 2 verdicts. Treat `docs/glossary.md` / `docs/glossary/` strictly as terminology context.

---

## The Core Qualification Criteria

### 1. Rule Traceability (100% Coverage)
- Every specification rule ($R_1, R_2, \dots$) must map to an explicit, passing automated test.
- Negative edge cases and boundary conditions must be explicitly verified with expected error states.
- Zero unverified or skipped specification rules allowed.

### 2. Assertion Authenticity
- Inspect test source code: tests must prove observable postconditions, state transitions, or domain events.
- Reject vacuous assertions (e.g. `expect(true).toBe(true)`), tautologies, or assertions that test only mock mechanics rather than domain outcomes.

### 3. Architecture & ADR Invariant Fidelity
- Inspect production code diff against `docs/architecture/` (native rules `A1..An`) and active `accepted` ADRs (excluding superseded ADRs and invariants recorded in the human-approved HIL #2 `docs/architecture/` `## Pending ADR Supersessions` note).
- Verify that declared architectural boundaries (e.g. Hexagonal ports & adapters, domain isolation, aggregate consistency boundaries) are preserved.
- Reject unauthorized shortcuts, bypassing of defined adapters, or unapproved dependencies.

### 4. Anti-Phantom Call Paths (Live Integration)
- Trace the static and dynamic call graph of all newly introduced production functions, methods, and configurations.
- Verify that every new capability has an active caller in production runtime paths.
- Any function or method called solely by unit tests or test mocks is dead code / a phantom feature and must be rejected (`UNVERIFIED`).
- **Stacked PR Scaffolding Exception**: In an intermediate slice of an approved multi-PR stack, uncalled crate-internal items are permitted if:
  1. Annotated with `#[allow(dead_code)] // Scaffolding: consumed in Slice <N> (PR #<ID>)`.
  2. Verified by authentic unit tests proving observable state transitions.
  3. Encapsulated as `pub(crate)` (not leaked to `pub`).
  4. Obligated to be wired into production callers and stripped of `allow(dead_code)` in the terminal PR.

### 5. Pure Production API & Visibility Audit
Audit the changeset for encapsulation leaks and test intrusion:
- **No Test Pollution in Production**: Confirm zero test-only backdoors, test hooks, or `#[cfg(test)]` branches in production code (`src/`). Check the diff via `git diff origin/main...HEAD -- '**/src/**' | grep -E '^(\+).*#\[cfg\(.*test.*\)\]'`. Reject any newly introduced or retained test conditional compilation in production code. Reject any `#[allow(dead_code)]` unless qualifying an intermediate stacked PR satisfying Pillar 4's *Stacked PR Scaffolding Exception*.
- **Capability Colocation**: Verify that newly introduced abstraction traits, strategy interfaces, ports, and factories reside in their governing domain capability module rather than being dislocated inside consumer/caller files.
- **Signature Visibility Matching**: Verify method visibility does not leak private types (reject `pub fn` taking `pub(crate)` types, which cause `private_interfaces` warnings).
- **Live Seam Wiring**: Verify that newly introduced Dependency Injection seams have active callers in live production paths, rejecting mock-only phantom seams.

### 6. Zero-Warning Compiler & Linter Verification
Audit Builder evidence for fatal-warning cleanliness:
- **Fatal Warning Cleanliness**: Inspect Builder Execution Reports to confirm builds ran with fatal warning flags (`-D warnings`, `-Werror`, strict mode).
- **Zero Escaped Warnings**: Any active compiler or linter warning in touched crates requires an immediate `UNVERIFIED` verdict.

---

## Workflow

```text
Execution Report + Diff + Rule Checklist (R1..Rn)
           │
           ▼
[Step 1: Rule Traceability] ──────► Map every spec rule (R1, R2...) to tests with command + result
           │
           ▼
[Step 2: Assertion Authenticity] ─► Verify tests prove real domain postconditions (file:line citations)
           │
           ▼
[Step 3: Arch & ADR Audit] ────────► Verify declared architectural constraints (file:line citations)
           │
           ▼
[Step 4: Anti-Phantom Audit] ─────► Verify live production callers for all new code
           │
           ▼
[Step 5: Citation & Coverage Check]► Orchestrator verifies all quotes, lines, and checklist items
           │
           ▼
[Step 6: Verdict & Report] ───────► Issue VERIFIED or UNVERIFIED with report
```

---

## Verdicts & Return Routing

Verdicts are strictly binary: **`VERIFIED`** or **`UNVERIFIED`**.

### When `VERIFIED`
All specification rules have authentic passing test evidence, ADR invariants are preserved, and anti-phantom call path checks pass.
* **Action**:
  1. Update specification frontmatter: set `status: implemented`, and record verification metadata `verified: { by: "human:<id>", at: "<ISO-8601>" }` or `{ by: "process:qualification", at: "<ISO-8601>" }`.
  2. Author the durable qualification report in `docs/verification/qualification-<module-id>.md`.
  3. Re-index stage directories using OKF utility (`bun scripts/okf.ts index docs`).
  4. Unblock downstream integration or trigger pull request publication (`create-pr`).

### When `UNVERIFIED`
Route findings deterministically to the responsible phase:

| Failure Category | Root Cause | Return Destination | Action Required |
| :--- | :--- | :--- | :--- |
| **Implementation Defect** | Test failed, vacuous assertion, missing edge case | **Implementation** | Fix implementation or add genuine test assertions. |
| **Phantom Code** | New production function has no caller outside unit tests | **Implementation** | Connect capability to live execution path or remove dead code. |
| **Architectural Breach** | Violated architecture seam, ADR pattern, or unauthorized dependency | **Implementation** | Refactor code to comply with `docs/architecture/` and active `accepted` ADRs (never revert an invariant recorded in the human-approved HIL #2 `docs/architecture/` `## Pending ADR Supersessions` note). |
| **Test Intrusion / Visibility Leak** | Test backdoor, test hook in production, visibility mismatch | **Implementation** | Move test utilities to test modules, expose pure DI seam, match visibility. |
| **Compiler Warning** | Escaped compiler or linter warning under fatal flags | **Implementation** | Fix warnings with fatal warning flags enabled. |
| **Specification Gap** | Contradictory rules, missing error contracts | **Spec Author (HIL #1 Re-Entry)** | Halt and land an HIL #1 requirements-amendment PR (plus a fresh HIL #2 PR if architecture changes), rebase the slice branch, update `docs/execution/<slice>.md`, and run local pre-flight grounding before resuming. |
| **Architectural Defect** | Living architecture or active accepted ADR proves infeasible or contradictory | **Architecture / ADR** | Halt and update PR #2 `docs/architecture/<subsystem>.md` for renewed HIL #2 approval (rebase slice, update `docs/execution/<slice>.md`, run local pre-flight grounding), and author a superseding ADR using pure supersession if replacing an existing accepted ADR. |

---

## Qualification Report Template

Save all qualification reports to `docs/verification/qualification-<module-id>.md` conforming to [OKF v0.2](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md):

```markdown
---
type: "Qualification Report"
title: "Qualification Report: [Slice / Module Name]"
description: "Specification qualification audit for [Slice/Module Name] against [Spec ID] and [ADR-XXX]."
status: "accepted" # accepted if VERIFIED, draft if UNVERIFIED
date: "YYYY-MM-DD"
requirements: "[path/to/docs/requirements/<module-id>.md]"
architecture: "[path/to/docs/architecture/<subsystem>.md]"
governing_adrs: "[path(s) to docs/decisions/adr-XXX-*.md, or none]"
implementation_revision: "[commit SHA]"
verdict: "[VERIFIED | UNVERIFIED]"
generated: { by: "agent/thinker", at: "YYYY-MM-DDTHH:MM:SSZ" }
verified: { by: "human:sirius", at: "YYYY-MM-DDTHH:MM:SSZ" }
---

# Qualification Report: [Slice Name]

## 1. Executive Summary
- **Governing Spec**: `[spec path]`
- **Governing ADR**: `[adr path]`
- **Implementation Revision**: `[commit SHA]`
- **Final Verdict**: **[VERIFIED | UNVERIFIED]**

## 2. Behavioral Compliance Matrix
| Rule # | Rule Description | Test Location | Test Status | Audit Assessment |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | [Happy path description] | `tests/...::test_...` | PASS | Valid assertion of postcondition |
| **R2** | [Edge case description] | `tests/...::test_...` | PASS | Valid rejection handling |
| **R3** | [Boundary description] | `tests/...::test_...` | PASS | Valid boundary check |

## 3. Test Integrity & Assertion Authenticity
- [ ] Every rule maps to a genuine passing automated test.
- [ ] Assertions verify observable state changes/events, not mock mechanics.
- [ ] Zero vacuous, tautological, or skipped tests.

## 4. Architectural Invariant Audit (Living Architecture & Accepted ADRs)
- [ ] Governing ADR invariants and boundaries are strictly maintained.
- [ ] Domain logic remains isolated from transport/persistence.
- [ ] Zero unauthorized dependencies or bypassed adapters.

## 5. Anti-Phantom Call-Path Audit
- [ ] Every new production function/method has an active caller in live runtime code.
- [ ] Zero functions called solely by unit tests or mocks.

## 6. Pure Production API & Visibility Audit
- [ ] Zero test backdoors, test hooks, or conditional compilation switches in production files.
- [ ] Method visibility matches signature types (no `private_interfaces` leaks).

## 7. Zero-Warning Verification Audit
- [ ] Build succeeds with zero warnings under fatal warning flags (`-D warnings` / `-Werror`).

## 8. Findings & Return Path (if UNVERIFIED)
- **Failure Category**: `[Execution Defect | Phantom Code | Architectural Breach | Test Intrusion / Visibility Leak | Compiler Warning | Specification Gap | Architectural Defect]`
- **Return Destination**: `[Builder | Spec Author (HIL #1 Re-Entry) | Architect / Lead]`
- **Action Items**:
  1. [Specific issue that must be addressed before re-qualification]

## 9. Conclusion & Next Steps
[Detailed conclusion explaining why the slice is verified or what steps are required next.]
```
