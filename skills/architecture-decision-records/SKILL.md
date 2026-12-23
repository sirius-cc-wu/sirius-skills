---
name: architecture-decision-records
description: Author and maintain concise Architecture Decision Records (ADRs) capturing accepted architectural choices, consequences, and system invariants. Use when establishing significant technical decisions, interface boundaries, protocols, or irreversible system designs.
---

# Architecture Decision Records (ADR) Authoring

## Overview

An **Architecture Decision Record (ADR)** is an authoritative, binding contract that captures a significant technical decision, the context that necessitated it, its consequences, and the system invariants it establishes.

In `thinker`, ADRs are **concise, immutable decision logs** (`3–6 KB`, 1–2 pages) answering *why X beat Y* and recording accepted trade-offs and system invariants. They originate from **two authorized sources**:
* **Evidence-Proven ADR *(default, Thinker-triggered)*:** Authored with or right after Gate-2-verified implementation, completed investigation/prototype spikes, or brownfield specification recovery.
* **Pre-Build Human-Led ADR *(operator-triggered)*:** Authored before implementation **only** when explicitly requested by the human decision owner to lock a settled, irreversible protocol, security, regulatory, or governance constraint. Must carry explicit provenance (at least one of: `generated.by: "human:<id>"`, a `status: "accepted"` `docs/proposals/` entry in frontmatter `sources:`, or an explicit operator-request record in both the standalone PR description and Gate 1 `--context`) and must ship in a standalone `docs/` PR outside the host workflow's normal feature PR and sign-off cap.

Thinker must never autonomously open speculative upfront ADRs (`draft` or `proposed`). Lifecycle is strictly `accepted | superseded | deprecated` (no `proposed` status; `draft` is only for WIP iteration when requested by a human reviewer). Ready-for-review ADR PRs use `status: "accepted"` with truthful `verified: { by: "process:gate-1", at: "<ISO-8601>" }` (never forging `human:<id>`). Keep accepted bodies immutable and use **pure supersession only** (`status: "superseded"`, `superseded_by: "<ADR-ID>"` strictly in YAML frontmatter — never `amends`/`amended_by` and never placing superseded IDs inside Context prose). Name affected subsystems in plain prose rather than linking to mutable `docs/architecture/` file paths.

---

## The Prime Directive: Final Decision Only

> [!IMPORTANT]
> **An ADR records solely the accepted final decision and its direct rationale.**
> It does **NOT** contain debate journals, meeting minutes, pros/cons comparison tables, rejected alternatives matrices, or visual diagrams.

### Pure Text Policy: Zero Mermaid or Visual Topologies
An ADR is an immutable legal statute, not a visual blueprint:
* **ADRs are pure declarative text**: State the context, decisions (`D1..Dn`), consequences, and binding invariants (`I1..In`).
* **Zero Mermaid or wiring diagrams**: Visual component topologies, box-and-wire flowcharts, and composition matrices belong exclusively in the living architecture document (`docs/architecture/<subsystem>.md`), never in the ADR.

### One-Way Dependency: Living Architecture → Accepted ADRs
The dependency between ADRs and Architecture documents is strictly one-way so immutable records never rot when blueprints evolve:
* **ADRs name affected subsystems in plain prose** rather than linking to mutable `docs/architecture/` file paths.
* **Living architecture documents (`docs/architecture/<subsystem>.md`)** consult existing `accepted` ADRs as fixed constraints, state every active rule natively (`A1..An`) so the blueprint stands on its own, and may link to `accepted` ADRs for *why* (never substituting `"see ADR-XXX"` for stating a rule, and never citing `draft`, `superseded`, or `deprecated` ADRs as active constraints).

### Pure Supersession Only (Immutable Accepted Body)
* Once an ADR reaches `status: "accepted"`, its body stays immutable (pure typo/formatting fixes excepted).
* Replace changed decisions exclusively with **pure supersession**: create a new single-decision ADR (`supersedes: "ADR-XXX"` in YAML frontmatter) and update **only YAML frontmatter** on the replaced ADR (`status: "superseded"`, `superseded_by: "ADR-YYY"`). Do **not** use retired `amends`/`amended_by` fields or repeat superseded IDs inside Context prose.
* Keep target-repo ADR links in `docs/architecture/` updated to point only to `accepted` ADRs (validated by `bun run okf:validate`).

### Where Do Alternatives and Debates Belong?
* **Proposals (`docs/proposals/<slug>.md`)**: Explore competing options, problem framing, alternatives, and trade-offs before committing to a direction.
* **Living Architecture (`docs/architecture/<subsystem>.md`)**: Define living topologies, composition roots, external boundaries, internal port seams, and native rules (`A1..An`).
* **Doubt Cycle Records (`doubt-driven-development`)**: Subject assumptions, security boundaries, and failure modes to adversarial Gate 1 challenge.
* **The ADR (`docs/decisions/adr-*.md`)**: Records strictly the **final consensus and accepted policy**. Once a decision is made, downstream engineers and maintainers need an unambiguous statement of the law, not a chronicle of the legislative debate.

---

## When to Use

Author an ADR whenever a technical choice meets any of these criteria:
* Introduces, alters, or deprecates a core system boundary, communication protocol, or IPC interface.
* Selects a primary persistence model, data format, serialization strategy, or cryptographic foundation.
* Defines concurrency, process lifecycle, signal handling, or resource disposal models.
* Imposes non-negotiable security, isolation, or permission constraints.
* Represents an architectural decision that would be expensive or breaking to reverse later.

**When NOT to write an ADR:**
* Routine code refactoring within existing architectural boundaries.
* Cosmetic UI/styling adjustments or minor copy changes.
* Internal implementation details of a single private function.

---

## Workflow

```text
Discovery ──► Architecture & Specs ──► Implementation ──► Qualification (Gate 2) ──► ADR (Stage 5)
```

1. **Identify the decision boundary:** Confirm that the technical choice introduces a durable system constraint, interface boundary, persistence model, or irreversible trade-off.
2. **Consult artifact budget and layout:** Before creating a standalone ADR, apply
   [Artifact Selection Budget](../select-technical-artifacts/references/artifact-selection-budget.md).
   Store the record in the target project's canonical decision directory (e.g. `docs/decisions/`). Follow
   [Markdown Artifact Frontmatter](../design-repository-artifact-layout/references/markdown-artifact-frontmatter.md).
3. **Verify sequence and numbering:** Check existing ADR numbers to avoid collisions (`adr-XXX-short-slug.md`).
4. **Draft the authoritative record:** Wait until implementation (Gate 2) or spikes prove the decision in code (unless the operator explicitly triggers a **Pre-Build Human-Led ADR** with recorded provenance), then author a concise single-decision ADR (`3–6 KB`, 1–2 pages) strictly recording the final accepted decision, *why X beat Y*, direct context, and binding invariants. Omit debate transcripts, chronological journals, and detailed design blueprints; name affected subsystems in plain prose rather than linking to mutable `docs/architecture/` paths; pre-implementation proposals belong in `docs/proposals/`, never in `docs/decisions/`.
5. **Establish traceability:** Reference governing requirements or accepted proposals via YAML frontmatter `sources:` / plain prose; use `supersedes:` / `superseded_by:` strictly in YAML frontmatter when replacing an older accepted ADR (pure supersession only — never `amends`/`amended_by`).
6. **Submit for approval:** Set `status: "accepted"` on Ready-for-Review ADR PRs with truthful `verified: { by: "process:gate-1", at: "<ISO-8601>" }` (never forging `human:<id>`; use `status: "draft"` only for WIP iteration when requested; `proposed` remains retired), clear autonomous design review (`doubt-driven-development` via the host workflow's isolated design-review gate), and open a PR for human sign-off.

---

## Artifact Structure & Numbering

Before creating an ADR, inspect the target project's conventions:
* **Location**: Store in the target repository's canonical decision directory (e.g. `docs/decisions/`).
* **Naming**: `adr-XXX-short-kebab-slug.md` using continuous zero-padded three-digit numbers (e.g. `adr-024-background-service-stop-command.md`).
* **Sequence Integrity**: Always verify the latest ADR number in the target repository to prevent collisions with concurrent branches.

---

## Standard ADR Template

Every ADR must follow this clean, four-part structure:

```markdown
---
type: "Architecture Decision"
title: "ADR-XXX: Direct Title of the Decision"
description: "Concise summary of the accepted architectural choice and its core rationale."
id: "ADR-XXX"
status: "accepted" # accepted | superseded | deprecated
date: "YYYY-MM-DD"
tags: [architecture, decision, subsystem-name]
generated: { by: "human:sirius", at: "YYYY-MM-DDTHH:MM:SSZ" }
verified: { by: "human:sirius", at: "YYYY-MM-DDTHH:MM:SSZ" }
supersedes: "" # optional, e.g. "ADR-001"
superseded_by: "" # optional, set when superseded
---

# ADR-XXX: Direct Title of the Decision

## Context

Describe the technical problem, user requirement, or system constraint that necessitated this decision. State the facts, requirements, and system boundaries plainly without narrative fluff or chronological journal entries.

## Decision

State the accepted architectural choice clearly using direct, active declarative statements:
1. What components, protocols, data models, or interfaces are introduced or changed.
2. How state transitions, lifecycles, or concurrency boundaries are governed.
3. What security, permission, or isolation rules are enforced.

## Consequences

Detail the concrete results of this decision:
- What capabilities and guarantees are established.
- What trade-offs or constraints are explicitly accepted.
- What invariants must be preserved by subsequent implementations.

## Trace

- Affected subsystems: `<subsystem-name>` *(plain prose; do not link mutable `docs/architecture/` file paths)*
- Requirements / source: [`<module-id>`](../requirements/<module-id>.md)
```

---

## Anti-Patterns & Prohibitions

| Anti-Pattern | Why It Dilutes the Contract | Correct Discipline |
| :--- | :--- | :--- |
| **Visual Diagrams & Topologies** | Embedding Mermaid flowcharts, box-and-wire topologies, or composition roots in the ADR. | Keep the ADR purely declarative text. Put structural blueprints and diagrams in `docs/architecture/<subsystem>.md`. |
| **Lazy ADR Delegation / Superseded Links** | Citing `"follow ADR-XXX"` instead of stating the rule natively in `docs/architecture/`, or leaving links pointing to `superseded`/`deprecated` ADRs. | State active rules natively (`A1..An`) in `docs/architecture/`, link only to `accepted` ADRs for rationale, and update links when superseding. |
| **Alternatives Matrices** | Including full pros/cons tables of rejected tools (e.g., MongoDB vs PostgreSQL). | Keep the ADR focused purely on the selected architecture. Move comparisons to the Technical Design. |
| **Chronological Journaling** | "On Monday we thought X, then the team lead suggested Y, so on Tuesday we agreed on Z." | Delete the journal. State only the current authoritative decision. Provenance belongs in git commit logs. |
| **Zombie Comparisons** | Contrasting every single sentence against legacy behavior. | Describe the target state directly as positive invariant behavior. |
| **Mutable Architecture Links in ADRs** | Linking from immutable ADRs to mutable `docs/architecture/*.md` paths that later split or rename. | Name affected subsystems in plain prose inside ADRs; keep links strictly one-way from `docs/architecture/` → `accepted` ADRs. |
| **Partial Amendments (`amends`/`amended_by`)** | Adding 1-hop delta amendment fields that let reviewers miss overridden clauses. | Keep accepted bodies immutable and use pure supersession (`status: "superseded"`, `superseded_by: "ADR-YYY"`) strictly in YAML frontmatter. |
| **Speculative Upfront / Proposed ADR** | Thinker autonomously drafting an ADR (or setting `status: "proposed"`) before code or spikes prove the decision. | Put pre-implementation proposals in `docs/proposals/` and living design in `docs/architecture/`; author an evidence-proven ADR after Gate 2 (only operator-triggered Pre-Build Human-Led ADRs with explicit provenance ship standalone pre-build). |
| **Redundant Body Status/Date** | Repeating YAML frontmatter `status:` or `date:` in a `## Status` heading or `Status:`/`Date:` body lines. | Keep YAML frontmatter as the single source of truth; omit body `Status:`/`Date:` sections cleanly. |
| **Vague Ambiguity** | Using non-committal words like "we should consider", "might explore". | Use binding declarative voice: "The service initiates...", "The controller rejects...". |

---

## Verification

Before committing any ADR, verify against this checklist:
- [ ] **Solely Final Decision**: Does the ADR omit debate history, pros/cons tables, and rejected options?
- [ ] **Pure Text Policy**: Does the ADR omit Mermaid diagrams, visual topologies, and composition tables?
- [ ] **One-Way Dependency & Plain-Prose Subsystems**: Does the ADR name affected subsystems in plain prose without linking mutable `docs/architecture/` file paths?
- [ ] **Authorized Source, Pure Supersession & Lifecycle**: Is the ADR `3–6 KB` (1–2 pages), single-decision, either evidence-proven (post-Gate 2 / spike / brownfield recovery) or operator-initiated pre-build with explicit provenance, using merge-ready `status: "accepted"` + truthful `verified` (`process:gate-1`; no `proposed`, no forged `human:<id>`), with zero `amends`/`amended_by` fields and superseded IDs strictly in YAML frontmatter?
- [ ] **OKF v0.2 Frontmatter & Single-Source Status**: Does the ADR include required frontmatter (`type`, `title`, `description`, `status`, `generated`, `verified`) without redundant `## Status`, `Status:`, or `Date:` body lines?
- [ ] **Active Voice**: Are decisions expressed as direct, positive system behaviors?
- [ ] **Numbering**: Is the sequential ID correct and non-colliding?
- [ ] **Traceability**: Are affected subsystems named in plain prose and relevant requirements/source links included (without linking mutable `docs/architecture/` file paths)?
