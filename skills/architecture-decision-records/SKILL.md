---
name: architecture-decision-records
description: Author and maintain concise Architecture Decision Records (ADRs) capturing accepted architectural choices, consequences, and system invariants. Use when establishing significant technical decisions, interface boundaries, protocols, or irreversible system designs.
---

# Architecture Decision Records (ADR) Authoring

## Overview

An **Architecture Decision Record (ADR)** is an authoritative, binding contract that captures a significant technical decision, the context that necessitated it, its consequences, and the system invariants it establishes.

In `thinker`, ADRs are **concise decision logs** (`<= 6 KB` ceiling; typically `1.5–4 KB` — never pad a short decision to hit a minimum) answering *why X beat Y* and recording trade-offs and system invariants. Under Essence concurrent alpha progression, ADRs support **`status: "draft"` → `status: "accepted"`** maturation from **two authorized `accepted` sources**:
* **Seeded `draft` ADR *(provisional, mutable, non-binding)*:** Captures a concrete architectural decision already settled during Requirements or Architecture (human-settled or Gate-1-driven — never speculative AI brainstorms, which stay in `docs/proposals/`). Carries no `verified:` block, is excluded from Gate 2 enforcement and `docs/architecture/` links, remains surfaced in `okf:overview` (`draft` attention), and must graduate to `accepted` (via either authorized source below) or be deleted/marked `deprecated`.
* **Evidence-Proven `accepted` ADR *(default, Thinker-triggered)*:** Promoted from `draft` or authored with/right after Gate-2-verified implementation, completed investigation/prototype spikes, or brownfield specification recovery.
* **Pre-Build Human-Led `accepted` ADR *(operator-triggered)*:** Locked before implementation **only** when explicitly requested by the human decision owner to bind a settled, irreversible protocol, security, regulatory, or governance constraint. Must carry explicit provenance (at least one of: `generated.by: "human:<id>"`, a `status: "accepted"` `docs/proposals/` entry in frontmatter `sources:`, or an explicit operator-request record in both the standalone PR description and Gate 1 `--context`) and must ship in a standalone `docs/` PR outside the host workflow's normal feature PR and sign-off cap.

Thinker never autonomously opens speculative upfront `accepted` or `proposed` ADRs. Lifecycle is `draft` (provisional seed) → `accepted | superseded | deprecated`; ready-for-review `accepted` ADR PRs carry truthful `verified: { by: "process:gate-1", at: "<ISO-8601>" }` (never forging `human:<id>`). Keep `accepted` bodies immutable, use pure supersession only, and name affected subsystems in plain prose.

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
* Replace changed decisions exclusively with **pure supersession**: create a new self-contained ADR (`supersedes: "ADR-XXX"` or `supersedes: ["ADR-XXX", "ADR-YYY"]` in YAML frontmatter) that **restates every surviving clause** so readers never need the replaced ADR(s). Update **only YAML frontmatter** on each replaced ADR (`status: "superseded"`, `superseded_by: "ADR-ZZZ"`). Never use `amends`/`amended_by` or repeat superseded IDs inside `description` or body prose.
* **Pre-draft corpus sweep:** Before drafting a superseding ADR, `grep` `docs/decisions/` for other `status: "accepted"` ADRs referencing the superseded ID or holding conflicting clauses, and `grep` traced `docs/requirements/` + `docs/architecture/` for contradictory clauses so all sibling updates land in Pass 1 (avoiding multi-round Gate 1 churn).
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
4. **Draft or promote the authoritative record:** Seed a mutable `status: "draft"` ADR (no `verified:`) if a concrete choice settles early during Requirements/Architecture, or wait until Gate 2 or spikes prove the decision (unless operator-triggered **Pre-Build Human-Led `accepted` ADR** with provenance). Before promoting to `accepted`, run the pre-draft corpus sweep when superseding, and keep it a concise single-decision ADR (`<= 6 KB` ceiling; never pad) stating *why X beat Y*, direct context, and binding invariants—plain-prose subsystems, zero debate journals or blueprints (proposals belong in `docs/proposals/`).
5. **Establish traceability:** Reference requirements/accepted proposals via frontmatter `sources:` or plain prose; put `supersedes:` / `superseded_by:` strictly in YAML frontmatter.
6. **Submit for approval:** Keep provisional seeds `status: "draft"` (no `verified:`); when graduating to immutable `accepted`, set `status: "accepted"` + `verified: { by: "process:gate-1", at: "<ISO-8601>" }`, clear Gate 1 (`doubt-driven-development`), and open a PR for sign-off.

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
generated: { by: "<producer>/<model>|human:<id>", at: "YYYY-MM-DDTHH:MM:SSZ" }
verified: { by: "process:<gate-id>|human:<id>", at: "YYYY-MM-DDTHH:MM:SSZ" } # omit while status is draft
supersedes: "" # optional string or list, e.g. "ADR-001" or ["ADR-010", "ADR-013"]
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
| **PR / Git-Diff Changelog** | Listing deleted files, removed symbols, or line-count deltas inside the ADR body. | Record enduring architectural invariants only; deleted files and diff stats belong in git commits and PR descriptions. |
| **Alternatives Matrices** | Including full pros/cons tables of rejected tools (e.g., MongoDB vs PostgreSQL). | Keep the ADR focused purely on the selected architecture. Move comparisons to the Technical Design. |
| **Chronological Journaling** | "On Monday we thought X, then the team lead suggested Y, so on Tuesday we agreed on Z." | Delete the journal. State only the current authoritative decision. Provenance belongs in git commit logs. |
| **Zombie Comparisons** | Contrasting every single sentence against legacy behavior. | Describe the target state directly as positive invariant behavior. |
| **Mutable Architecture Links in ADRs** | Linking from immutable ADRs to mutable `docs/architecture/*.md` paths that later split or rename. | Name affected subsystems in plain prose inside ADRs; keep links strictly one-way from `docs/architecture/` → `accepted` ADRs. |
| **Partial Amendments (`amends`/`amended_by`)** | Adding 1-hop delta amendment fields that let reviewers miss overridden clauses. | Keep accepted bodies immutable and use pure supersession (`status: "superseded"`, `superseded_by: "ADR-YYY"`) strictly in YAML frontmatter. |
| **Speculative Upfront / Proposed ADR** | Thinker autonomously drafting a brainstorm ADR (or setting `status: "proposed"`) before a decision is settled. | Put open alternatives in `docs/proposals/`; use mutable non-binding `status: "draft"` only for concrete decisions settled early; graduate to immutable `accepted` after Gate 2 (or standalone operator-locked Pre-Build Human-Led ADR with explicit provenance). |
| **Redundant Body Status/Date** | Repeating YAML frontmatter `status:` or `date:` in a `## Status` heading or `Status:`/`Date:` body lines. | Keep YAML frontmatter as the single source of truth; omit body `Status:`/`Date:` sections cleanly. |
| **Vague Ambiguity** | Using non-committal words like "we should consider", "might explore". | Use binding declarative voice: "The service initiates...", "The controller rejects...". |

---

## Verification

Before committing any ADR, verify against this checklist:
- [ ] **Solely Final Decision**: Does the ADR omit debate history, pros/cons tables, and rejected options?
- [ ] **Pure Text Policy**: Does the ADR omit Mermaid diagrams, visual topologies, and composition tables?
- [ ] **One-Way Dependency & Plain-Prose Subsystems**: Does the ADR name affected subsystems in plain prose without linking mutable `docs/architecture/` file paths?
- [ ] **Authorized Source, Ceiling-Only Length & Lifecycle**: Is the ADR `<= 6 KB` (not padded, zero deletion/PR changelog), single-decision, using either mutable `status: "draft"` (provisional seed, no `verified:`, unlinked from `docs/architecture/`) or immutable `status: "accepted"` + truthful `verified` (`process:gate-1`; no `proposed`, no forged `human:<id>`) from an authorized source (evidence-proven post-Gate 2 / spike / brownfield spec recovery or operator-locked pre-build with explicit provenance), with zero `amends`/`amended_by` fields and superseded IDs strictly in YAML frontmatter?
- [ ] **Self-Contained Supersession & Corpus Sweep**: If superseding, does the ADR restate all surviving rules standalone (string or list `supersedes:` in YAML only), and did a pre-draft `grep` sweep clear conflicting `accepted` ADRs and traced living docs?
- [ ] **OKF v0.2 Frontmatter & Single-Source Status**: Does the ADR include required frontmatter (`type`, `title`, `description`, `status`, `generated`, `verified`) without redundant `## Status`, `Status:`, or `Date:` body lines?
- [ ] **Active Voice**: Are decisions expressed as direct, positive system behaviors?
- [ ] **Numbering**: Is the sequential ID correct and non-colliding?
- [ ] **Traceability**: Are affected subsystems named in plain prose and relevant requirements/source links included (without linking mutable `docs/architecture/` file paths)?
