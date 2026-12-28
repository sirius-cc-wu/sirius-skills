# Playbook 10: Brownfield Specification Recovery

**Trigger:** Reverse-engineering missing requirements, architecture designs, and ADRs from an already-implemented codebase (or converting descriptive/stale docs into a prescriptive normative baseline) with zero production code changes.
**Alpha Progression:** *Requirements* → *Acceptable (Recovered)*, *Software System* → *Architecture Documented & Baseline Audited*.

## Steps

1. **Pin Baseline, Subsystem Slice & Isolated Worktree (Zero Code Changes)**
   - Scope each recovery PR to one bounded subsystem/module slice (rather than whole-repo in one pass) so operator decision rounds and PR reviews remain tractable.
   - Record exact baseline revision (`git rev-parse HEAD`), target subsystem/module boundaries, exclusions, and named decision owner (operator).
   - Select target artifacts under the 4-layer taxonomy (`ADR-016`): `docs/requirements/<module-id>.md`, `docs/architecture/<subsystem>.md`, optional concise `docs/decisions/adr-XXX-<slug>.md`, and mandatory `docs/verification/conformance-<module-id>.md`.
   - Provision isolated worktree via `bun scripts/worktree.ts create docs/recover-<slug> [base]`.
   - **Constraint:** Zero production code edits; defects and conformance gaps become prioritized follow-up tasks (**PB-1**, **PB-3**, **PB-5**, or **PB-9**).

2. **Evidence Recovery (`vision` + `how` + `why`)**
   - **Mandatory Vision Ingestion (when present):** Read existing `VISION.md` (and `docs/vision-gap-analysis.md` if present) first as authoritative top-level intent evidence (goals, principles, non-goals, and known drift). If `VISION.md` is missing and project boundaries are unclear, optionally establish it first via `vision` + `interview-me`.
   - Use `how` to map runtime flows, external interfaces, module boundaries, state transitions, and call paths with source citations.
   - Use `why` to mine git history, PRs, commits, issues, and legacy docs for historical intent across the 5 epistemic confidence tiers.
   - Keep raw behavioral inventory in working notes (locator, evidence kind: `as-built` / `as-tested` / `as-documented` / `historical`, confidence); never commit descriptive inventories as specifications.

3. **Behavior Classification & Operator Decision Round (`recover-specification`)**
   - Classify every observed boundary behavior per `recover-specification` (`ADR-004 D2`):
     - **Intended:** Supported by `VISION.md` principles/non-goals or other independent intent evidence → normative `must`/`must not` rule + failing acceptance example.
     - **Accidental:** No intent evidence and no dependent callers → omit.
     - **Defect:** Violates approved `VISION.md` principles/non-goals, stated intent, a standard, or a safety/correctness invariant → record as `Gap` in the conformance record (never classify code violating `VISION.md` as `Undecided`); write a remedy rule only when cited intent, standard, or invariant uniquely determines it (otherwise route remedy as `Undecided`).
     - **Undecided:** Ambiguous intent or backed only by code/tests/dependent callers (callers prove impact, never intent per `ADR-004 I2`) → present options, caller consequences, and recommendation to the decision owner.
   - Obtain explicit operator sign-off on all `Undecided` items and undetermined defect remedies before writing rules for them. Deferred items remain Open Questions and never become rules (`ADR-004 I3`).

4. **Author Normative Artifacts & Baseline Conformance Record**
   - **Requirements (`docs/requirements/<module-id>.md`):** Prescriptive `must`/`must not` rules (`R1`, `R2`...) + failing acceptance examples via `recover-specification` (plus `system-behavior` for external black-box SSDs, wire or IPC schemas, and black-box state lifecycle diagrams for recovered stateful entities with `>= 3` observable states or explicit transition-guard, illegal-transition, or orthogonal-flag rules).
   - **Architecture (`docs/architecture/<subsystem>.md`):** Living blueprint via `architecture`, `api-and-interface-design`, and `model-discovery` (layering, composition roots, external boundaries, internal port seams, native rules `A1..An` stated self-contained with optional rationale links to accepted ADRs, zero "Current vs. Target" or "Known limitations" sections). Capture cross-document shared terms lazily in `docs/glossary.md` / `docs/glossary/<context>.md` per `skills/model-discovery/references/glossary-format.md`.
   - **ADRs (`docs/decisions/adr-XXX-<slug>.md`):** Concise (`<= 6 KB` / `<= 6,000` UTF-8 bytes; never pad), single-decision, pure-text `accepted` ADRs via `architecture-decision-records` only for lasting architectural forks/invariants backed by `why` evidence or operator decisions (plain-prose subsystem names without mutable `docs/architecture/` links; pure supersession only, zero `amends`/`amended_by`).
   - **Conformance Record (`docs/verification/conformance-<module-id>.md`):** Record every rule's baseline status (`Conforms`, `Partial`, `Gap`, or `Not verified`) with baseline source locators (`ADR-004 D3`). For every `Gap` (and `Partial`), record **Gap Category** (`Defect` / `Structural Debt` / `Architectural or Cross-Repo Migration`), **Priority** (`High` / `Medium` / `Low`), **Target Playbook** (`PB-1` / `PB-3` / `PB-5` / `PB-9`), and **Follow-up Owner** so the record acts directly as a prioritized remediation backlog. Never put implementation status inside Layer 2–3 normative artifacts (`ADR-004 I1`).
   - Apply OKF v0.2 frontmatter and validate (`bun run okf:validate`) when OKF tooling exists in the target repository (never commit per-stage `docs/*/index.md` updates in PRs).

5. **Gate 1: Adversarial Doubt & Conformance Verification**
   - Run fresh-context adversarial review via `doubt-driven-development` (`bun scripts/goldfish-runner.ts --stage gate1 --kind design --checklist <checklist> <target_files...>`).
   - Per `ADR-004 D4` and `ADR-005 D6–D7`, verify both:
     - Prescriptive rules, failing acceptance examples, intent traceability, and zero `recover-specification` red flags.
     - Every row of `docs/verification/conformance-<module-id>.md` against code at the pinned baseline with command-backed citations.
   - Reconcile all verified findings directly in `docs/`.
   - Run `doc-simplification` right after Gate 1 converges and strictly **before** opening the PR when bloated or repetitive (with a `--parity-only` D11 parity re-check if structural passes alter rules; never compress `docs/verification/conformance-<module-id>.md` locators or evidence tables).

6. **PR-Backed Human Sign-Off & Follow-Up Handoff**
   - Commit via explicit paths in the isolated worktree, push, open a GitHub PR, and present the PR link plus a summary of decided rules, open questions, and prioritized conformance gaps to the operator. For follow-up commits while this HIL PR is open, follow Cross-Cutting Practice #3 (**Mid-Review Delta Receipt & Review Bookmark**) in [SKILL.md](../SKILL.md).
   - Prune the worktree (`bun scripts/worktree.ts remove docs/recover-<slug> [-d]`) upon merge.
   - Route recorded conformance gaps by category and priority: `Defect` → **PB-3** (scoped fix) or **PB-5** (remediation), `Structural Debt` → **PB-9** (behavior-preserving refactoring), and `Architectural or Cross-Repo Migration` → **PB-1** (phased port/adapter or ecosystem migration).
