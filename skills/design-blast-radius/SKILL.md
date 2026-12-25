---
name: design-blast-radius
description: "Estimates implementation blast radius from requirement specs, architecture designs, RFCs, or spec PR drafts against the real codebase before coding, surfacing Added/Improved/Affected user-facing capabilities, an Affected Subsystems Impact table (existing modified vs. minimal-hook/visibility-only vs. new isolated) flagging unexpected boundary leaks reviewers may reject, and attributing hot-file churn, complexity multipliers, and LOC bands back to individual rules and invariants so the operator can drop, delegate, defer, relax, or stack scope into reviewable PRs. Supports --browser mode to generate an interactive local HTML scope simulator with clickable Keep/Drop/Defer toggles, a live Build-vs-Value SVG dependency graph, and real-time review budget calculation."
---

# Design Blast Radius

Pre-code, read-only skill that prices requirement rules (`R1..Rn`) and architectural invariants (`A1..An`) against the actual target codebase **before** implementation begins.

**Core question:** *What user-facing capabilities does this spec add, improve, or affect; which exact subsystems are touched (and will any cross-boundary touch surprise reviewers?); which 20% of rules drive 80% of the projected diff; and what can we drop/delegate, defer to a future proposal, relax, or stack before writing code?*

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
- **Scratch-only HTML artifacts:** Any `--browser` HTML artifact belongs strictly in conversation scratch space (`<appDataDir>/brain/<conversation-id>/scratch/blast-radius-<slug>.html`) or an OS temp directory fallback (`$TMPDIR`), never inside the target repository.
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

### Pass 3 — Capability Inventory, Affected Subsystems, Attribution Table & Pareto Callout

First, emit a concise **Capability Inventory** listing every user-facing capability (`C1..Cn`) as **`Added`**, **`Improved`**, or **`Affected`** in plain English (with mapped rules, rough LOC band, and an explicit operator question such as *"Already covered by another tool, or defer to a future proposal?"*). Because the LLM cannot see the operator's full external workflow, this surface lets the operator drop, delegate, or defer whole capabilities directly.

Alongside the inventory, analyze two distinct dependency axes between capabilities (emitting a compact Mermaid `flowchart TD` when `>= 3` capabilities exist) and call out pure-leaf candidates (zero incoming `Requires` and weak/no `Value Coupling`) as the cleanest cuts:

- **Build Dependency (`Requires`, solid `-->`):** Capability A literally cannot function without B (cutting B forces cutting A).
- **Value Coupling (`Pairs with` / `Amplifies`, dashed `-.->`):** Capability A builds and runs without B, but loses major usefulness or introduces workflow friction unless paired with B (cutting B is safe only if another tool or habit fills the gap).

Next, emit an **Affected Subsystems Impact** table whose row count matches the exact subsystem count cited in the Verdict (never mismatch a summary count against finer internal sub-labels). For each top-level subsystem record: `#`, `Subsystem`, `Status` (`Existing (Modified)` | `Existing (Minimal Hook / Visibility-Only)` | `New (Isolated)`), `Exact Files Touched / Added` (with `wc -l` on existing files), `What Changes (and What Stays Untouched)`, and `Reviewer Friction / Boundary-Leak Risk` — explicitly flagging unexpected edits to sensitive or unrelated shared subsystems (e.g., a gateway, shared dispatcher, or sibling service) that reviewers are likely to push back on. Follow it with a 1-line **Isolation Takeaway** estimating what % of the projected diff sits in new isolated files vs. existing modified subsystems.

Then attribute projected cost back to individual rules and invariants (not just one grand total):

- Use **calibrated LOC bands** (combined prod + test):
  - `S`: `<250L`
  - `M`: `250–600L`
  - `L`: `600–1,500L`
  - `XL`: `>1,500L`
- Record subsystems touched, hot files (`>800L` with exact `wc -l`), multipliers hit, band, and estimated % share.
- Explicitly flag (a) any **whole capability overlapping an adjacent tool or deferrable to a future proposal** (`Drop / Delegate / Defer`) and (b) any **late defensive additions or edge-case rules** that pushed a row into `L`/`XL` or pulled in an extra subsystem (`Candidate`).
- Evaluate the total against the **Human Review Budget** (default per-PR target unless overridden by the operator):
  - `<= 1,200–1,500` total LOC (prod + test)
  - `<= 15` changed files
  - `<= 2` subsystems per PR
- Call out the **top 2–3 Pareto cost drivers** responsible for ~70–80% of total diff size.

### Pass 4 — Interactive Dial-Back Negotiation

For every `L`/`XL` row or driver pushing the plan over the Human Review Budget, evaluate **`Lever 0` first**, then present **Levers A/B/C**:

- **Lever 0 — Drop, Delegate, or Defer Whole Capability (Product Scope):** Propose removing a whole capability entirely when it overlaps an adjacent workflow tool (delegate) or isn't needed for the immediate goal (defer to a future `docs/proposals/` item). State the capability cut, covering tool or deferred proposal target, estimated LOC/subsystem savings, and workflow handoff or deferral impact. If clearly core/unique, note `"N/A — core/unique"` briefly so the operator can still override based on external workflow knowledge.
- **Lever A — Relax / Trim Rule (Requirements):** State the simplified rule, estimated LOC and subsystem savings, and the explicit residual risk accepted.
- **Lever B — Narrow / Defer Architecture Boundary (Architecture):** Identify the seam, fallback, or hardening mechanism to keep local or defer to a follow-up ticket, with savings and trade-off.
- **Lever C — Lock Stacked-PR Slice Cap (Delivery):** When a rule is non-negotiable, define an explicit stacked-PR split (`S1 -> S2 -> ... -> Sn`, keeping any structural refactor in its own PR — never collapsing multiple slices and refactors into one monolithic PR) where each PR fits inside the review budget.

Recompute the attribution table live as the operator accepts, rejects, or adjusts levers until the agreed budget is locked.

## Interactive Browser Mode (`--browser`)

When invoked with `--browser` (or when the operator asks for an interactive HTML scope view), generate one self-contained, zero-CDN HTML simulator in scratch space instead of relying solely on static chat tables:

1. Sanitize `<slug>` to a lowercase single-segment slug matching `[a-z0-9-]+` (rejecting/stripping path separators, `..`, and whitespace) before writing `<appDataDir>/brain/<conversation-id>/scratch/blast-radius-<slug>.html` (or `$TMPDIR/blast-radius-<slug>.html` fallback — never inside the target repository).
2. Escape all untrusted repository or spec text (use DOM `textContent` for dynamic rendering and escape HTML/script delimiters in embedded JSON).
3. Include four synchronized interactive panels:
   - **Quick presets & live budget meter:** Recompute min–max LOC, % saved vs. baseline, active subsystems, and recommended stacked-PR count (`<= 1,500 LOC/PR`) in real time.
   - **Interactive SVG dependency graph:** Render solid `-->` arrows for **Build Dependency (`Requires`)** (auto-flagging broken dependents when a prerequisite is dropped/deferred) and dashed `-.->` arrows for **Value Coupling (`Pairs with` / `Amplifies`)** (showing an amber value-reduction warning when a partner is cut). Clicking a node highlights its edges and focuses its card.
   - **Capability cards (`C1..Cn`) + Lever A/B toggles:** Clickable `Keep` / `Drop / Delegate` / `Defer to Proposal` controls plus rule/boundary trim toggles showing live warnings and savings.
   - **Affected subsystems, hot-files table & one-click `Copy Decision`:** Show a live **Affected Subsystems** impact breakdown (existing modified vs. minimal-hook vs. new isolated, flagging unexpected boundary-leak warnings as capabilities/levers toggle) alongside hot files with real `wc -l` counts, and export a crisp paste-back summary (`Keep`, `Drop/Delegate`, `Defer to Proposal`, `Levers`, `Stack`) for chat.
4. Extract the inline `<script>` block to a temporary `.js` file, run `node --check`, delete the temporary `.js` file, and open the HTML file via `xdg-open`, `open`, or browser MCP (degrading gracefully with the `file://` link when headless).

## Output Template (Chat & PR Description)

```markdown
### Blast Radius Budget (Pre-Code Estimate)

- **Review Budget Target:** `<= 1,500 LOC` (prod + test) | `<= 15 files` | `<= 2 subsystems/PR`
- **Verdict:** `[Within Budget | Over Budget — Negotiate or Stack]`
- **Calibration Peer(s):** `<path/to/peer>` (`<wc -l>` LOC) [, `<PR #>`]
- **Missing Primitives / Platform Scope:** `<none | absent deps, Unix/Windows parity>`

#### Capability Inventory (Operator Cut / Delegate / Defer Check)

| ID & Capability (Plain English) | Change | Rules / Invariants | Est. Band | Requires (Build) | Pairs With / Amplifies (Value) | Already Covered Elsewhere / Defer? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `C1`: `<e.g., Line-by-line diff viewer>` | `Added` | `R4` | `L–XL` | `C0` | `none` | `<e.g., Covered by GitHub PR page? Drop/Defer?>` |

#### Capability Dependencies (`-->` Requires | `-.->` Pairs With / Amplifies)

```mermaid
flowchart TD
    C1["C1: <short label>"] --> C0["C0: <foundation>"]
    C2["C2: <short label>"] -. "pairs with" .-> C3["C3: <complement>"]
```

*(Cleanest cuts: pure leaves with zero incoming `Requires` and weak/no `Value Coupling`.)*

#### Affected Subsystems Impact (Boundary-Leak & Reviewer-Friction Check)

| # | Subsystem | Status | Exact Files Touched / Added | What Changes (and What Stays Untouched) | Reviewer Friction / Boundary-Leak Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `<e.g., Shared Gateway>` | `Existing (Modified)` | `<gateway.rs>` (`<N>L`) | `<what changes; untouched sibling files>` | `High — unexpected boundary leak (e.g., UDS feature touching DoIP gateway)` |
| **2** | `<e.g., Feature Core>` | `New (Isolated)` | `<N> new files in <dir>/` | `<owned domain logic>` | `Low — isolated` |

*(Isolation Takeaway: ~<X>% of projected diff lives in new isolated files; <Y> existing subsystem(s) take meaningful logic edits.)*

| Rule / Invariant | Subsystems | Hot Files (`>800L`) | Multipliers Hit | Est. Band (Prod + Test) | Share | Trade-off Flag |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `R1` + `A4` | `<subsys>` | `<file>` (`<N>L`) | Cross-subsys, Barrier | `XL (>1,500L)` | `~30%` | `Candidate` |
| `R2` | `<subsys>` | none (new) | DI seam, FFI | `L (600–1,500L)` | `~20%` | — |

#### Top Pareto Cost Drivers
1. **`R1` + `A4`** — <1-line reason it dominates the diff>

#### Dial-Back Options
- **`R1` + `A4`:**
  - **Lever 0 (Drop / Delegate / Defer):** <remove capability; rely on adjacent tool or move to `docs/proposals/`> → saves `<band/LOC>`, handoff/impact: `<impact>`
  - **Lever A (Relax rule):** <simplified rule> → saves `<band/LOC>`, risk: `<residual risk>`
  - **Lever B (Narrow boundary):** <defer/localize mechanism> → saves `<band/LOC>`, trade-off: `<trade-off>`
  - **Lever C (Stack PR cap):** `S1: ...`, `S2: ...`, `Refactor: ...` (separate PR)
```

## Verification

- [ ] Every cost row cites real target-repo paths and `wc -l` counts for touched existing files (no abstract estimates).
- [ ] At least 1–2 calibration peer modules/PRs from the same repo anchor the LOC bands.
- [ ] All 8 complexity multipliers were checked (including missing primitives/cross-platform gaps, stateful UI/E2E fan-out, and the `~1.0–1.5x` test overhead multiplier).
- [ ] Plain-English Capability Inventory lists every `Added` / `Improved` / `Affected` user-facing capability with an operator cut/delegate/defer prompt.
- [ ] Capabilities distinguish **Build Dependency (`Requires`, `-->`)** vs. **Value Coupling (`Pairs with` / `Amplifies`, `-.->`)** (with a Mermaid `flowchart TD` when `>= 3` capabilities exist) and identify safe cuttable leaves.
- [ ] **Affected Subsystems Impact** table matches the exact subsystem count in the Verdict, separates `Existing (Modified)` / `Existing (Minimal Hook / Visibility-Only)` / `New (Isolated)`, lists exact files and untouched neighbors, gives the 1-line isolation takeaway, and flags unexpected cross-boundary touches reviewers may reject.
- [ ] Late defensive additions or edge-case rules pushing scope into `L`/`XL` are explicitly flagged as trade-off candidates.
- [ ] Whole-capability `Drop / Delegate / Defer` (`Lever 0`) was evaluated first for every `L`/`XL` item (or marked `"N/A — core/unique"` so the operator can still override).
- [ ] Top 2–3 Pareto cost drivers and Levers 0/A/B/C are presented for every `L`/`XL` or over-budget item.
- [ ] Budget table and slice caps live in chat / PR description only — zero delivery roadmaps or review checklists written into living requirement or architecture prose.
- [ ] If `--browser` was requested, the HTML simulator lives strictly outside the target repo, uses zero CDNs, escapes dynamic text via `textContent`, and passes `node --check` on its extracted `<script>`.
