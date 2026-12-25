---
name: design-blast-radius
description: "Estimates implementation blast radius from requirement specs, architecture designs, RFCs, or spec PR drafts against the real codebase before coding, attributing projected subsystems, hot-file churn, complexity multipliers, and LOC bands back to individual rules and invariants so the operator can negotiate, relax, defer, or stack scope into reviewable PRs."
---

# Design Blast Radius

Pre-code, read-only skill that prices requirement rules (`R1..Rn`) and architectural invariants (`A1..An`) against the actual target codebase **before** implementation begins.

**Core question:** *Which 20% of rules or architectural boundaries are driving 80% of the projected diff and cross-subsystem edits, and what can we relax, defer, or stack before writing code?*

## When to Use

- Before approving or implementing requirement specs, architecture designs, RFCs, or spec PR drafts (e.g., `docs/requirements/`, `docs/architecture/`, or RFC files).
- Whenever you want to estimate the blast radius of a proposed design or trim a planned change down to a human-reviewable diff.

**When NOT to use:**

- Post-code PR diff audits (when the implementation diff already exists).
- Post-code runtime diff regression checks.
- Small, localized 1–3 file fixes with no boundary, protocol, or security changes.

## Hard Boundaries

- **Strictly read-only during analysis:** Never edit production source files or run build/test loops while estimating blast radius.
- **No abstract guessing:** Every cost row must cite real target-repo paths, `wc -l` counts on touched existing files, and 1–2 existing calibration peer modules (or prior PRs) in the same repository.
- **Keep spec docs clean:** Place the Blast Radius Budget table and stacked-PR slice caps in **chat or the PR description** — never embed delivery roadmaps, slice plans, or review checklists inside living requirement or architecture prose.
- **Operator-authorized edits only:** Modify requirement or architecture documents only *after* the operator explicitly picks a dial-back option during negotiation.

## Workflow (4 Grounded Passes + Interactive Negotiation)

### Pass 1 — Codebase Seam & Hot-File Reconnaissance

For each rule cluster and architectural invariant, inspect the actual target repository:

- Map which **crates, packages, or subsystems** must change or add files.
- Measure every touched existing file with `wc -l` and flag **oversized files (`>800L`)** and large inline-test blocks likely to trigger structural extraction or relocation churn.
- Pick **1–2 existing peer modules or recent PRs** in the same repository as concrete LOC calibration anchors (e.g., an existing service, codec, or store of comparable shape).
- Inspect dependency manifests (`Cargo.toml`, `package.json`, etc.) for **missing primitives** (e.g., Git, diffing, file-watcher, or DB crates/packages) and **cross-platform targets** (e.g., Unix + Windows conditional dependencies), plus current frontend and E2E suite size (e.g., `app.js`, Playwright specs).

### Pass 2 — Complexity Multiplier Scan

Score every rule and invariant against the 8 code-explosion multipliers:

1. **Cross-subsystem / singleton coupling:** Crosses crate, process, gateway, or shared singleton boundaries (e.g., routing tables, connection registries, IPC bridges).
2. **Below-stdlib / OS / FFI hardening:** Requires raw syscalls, custom `unsafe` wrappers, symlink/TOCTOU guards, atomic temp-file primitives, or platform fallback paths.
3. **Async / blocking / cancellation bridging:** Combines blocking thread pools (e.g., `spawn_blocking`), drain barriers, timers, cancellation tokens, or deterministic virtual-clock harnesses.
4. **Shared dispatcher / compatibility bridge fan-out:** Edits shared routing loops, request classifiers, or dual-stack legacy/compatibility bridges.
5. **Testability seam fan-out (DI / fakes):** Each new dependency-injection port trait or OS fallback branch adds configurable fakes and fallback test suites. Include the **`~1.0–1.5x` test overhead multiplier** for thorough unit, integration, and E2E coverage when projecting total PR LOC.
6. **Brownfield test-extraction / structural churn:** Touches an existing `>800L` file whose inline tests or orchestration logic will be split or relocated alongside the feature.
7. **Missing primitive / cross-platform gap:** Required capabilities (Git, diffing, file watching, embedded DB/persistence) are absent from `Cargo.toml`/`package.json`, or Unix + Windows parity is active (`libc` + `windows-sys`, path/permission semantics).
8. **Stateful frontend & E2E fan-out:** Expands a minimal UI (e.g., a few-hundred-line vanilla JS/CSS layer) into multi-mode views, DOM state/scroll preservation, inline editors, live sync, and corresponding browser E2E suites (e.g., Playwright).

### Pass 3 — Rule-to-Blast-Radius Attribution Table & Pareto Callout

Attribute projected cost back to individual rules and invariants (not just one grand total):

- Use **calibrated LOC bands** (combined prod + test):
  - `S`: `<250L`
  - `M`: `250–600L`
  - `L`: `600–1,500L`
  - `XL`: `>1,500L`
- Record subsystems touched, hot files (`>800L` with exact `wc -l`), multipliers hit, band, and estimated % share.
- Explicitly flag any **late defensive additions or edge-case rules** that pushed a row into `L`/`XL` or pulled in an extra subsystem (marking them as trade-off candidates).
- Evaluate the total against the **Human Review Budget** (default per-PR target unless overridden by the operator):
  - `<= 1,200–1,500` total LOC (prod + test)
  - `<= 15` changed files
  - `<= 2` subsystems per PR
- Call out the **top 2–3 Pareto cost drivers** responsible for ~70–80% of total diff size.

### Pass 4 — Interactive Dial-Back Negotiation

For every `L`/`XL` row or driver pushing the plan over the Human Review Budget, present **3 concrete levers**:

- **Lever A — Relax / Trim Rule (Requirements):** State the simplified rule, estimated LOC and subsystem savings, and the explicit residual risk accepted.
- **Lever B — Narrow / Defer Architecture Boundary (Architecture):** Identify the seam, fallback, or hardening mechanism to keep local or defer to a follow-up ticket, with savings and trade-off.
- **Lever C — Lock Stacked-PR Slice Cap (Delivery):** When a rule is non-negotiable, define an explicit stacked-PR split (`S1 -> S2 -> ... -> Sn`, keeping any structural refactor in its own PR — never collapsing multiple slices and refactors into one monolithic PR) where each PR fits inside the review budget.

Recompute the attribution table live as the operator accepts, rejects, or adjusts levers until the agreed budget is locked.

## Output Template (Chat & PR Description)

```markdown
### Blast Radius Budget (Pre-Code Estimate)

- **Review Budget Target:** `<= 1,500 LOC` (prod + test) | `<= 15 files` | `<= 2 subsystems/PR`
- **Verdict:** `[Within Budget | Over Budget — Negotiate or Stack]`
- **Calibration Peer(s):** `<path/to/peer>` (`<wc -l>` LOC) [, `<PR #>`]
- **Missing Primitives / Platform Scope:** `<none | absent deps, Unix/Windows parity>`

| Rule / Invariant | Subsystems | Hot Files (`>800L`) | Multipliers Hit | Est. Band (Prod + Test) | Share | Trade-off Flag |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `R1` + `A4` | `<subsys>` | `<file>` (`<N>L`) | Cross-subsys, Barrier | `XL (>1,500L)` | `~30%` | `Candidate` |
| `R2` | `<subsys>` | none (new) | DI seam, FFI | `L (600–1,500L)` | `~20%` | — |

#### Top Pareto Cost Drivers
1. **`R1` + `A4`** — <1-line reason it dominates the diff>

#### Dial-Back Options
- **`R1` + `A4`:**
  - **Lever A (Relax rule):** <simplified rule> → saves `<band/LOC>`, risk: `<residual risk>`
  - **Lever B (Narrow boundary):** <defer/localize mechanism> → saves `<band/LOC>`, trade-off: `<trade-off>`
  - **Lever C (Stack PR cap):** `S1: ...`, `S2: ...`, `Refactor: ...` (separate PR)
```

## Verification

- [ ] Every cost row cites real target-repo paths and `wc -l` counts for touched existing files (no abstract estimates).
- [ ] At least 1–2 calibration peer modules/PRs from the same repo anchor the LOC bands.
- [ ] All 8 complexity multipliers were checked (including missing primitives/cross-platform gaps, stateful UI/E2E fan-out, and the `~1.0–1.5x` test overhead multiplier).
- [ ] Late defensive additions or edge-case rules pushing scope into `L`/`XL` are explicitly flagged as trade-off candidates.
- [ ] Top 2–3 Pareto cost drivers and Levers A/B/C are presented for every `L`/`XL` or over-budget item.
- [ ] Budget table and slice caps live in chat / PR description only — zero delivery roadmaps or review checklists written into living requirement or architecture prose.
