---
name: architecture-decision-records
description: Author and maintain concise Architecture Decision Records (ADRs) capturing accepted architectural choices, consequences, and system invariants. Use when establishing significant technical decisions, interface boundaries, protocols, or irreversible system designs.
---

# Architecture Decision Records (ADR) Authoring

Record binding architectural decisions as concise, single-decision logs (`<= 6 KB` / `<= 6,000` UTF-8 bytes; typically `1.5–4 KB`) answering *why X beat Y* and stating accepted trade-offs and invariants.

## When to Use

Author an ADR when a choice:
- Introduces, alters, or deprecates a core system boundary, communication protocol, or IPC interface.
- Selects a primary persistence model, data format, serialization strategy, or cryptographic foundation.
- Defines concurrency, process lifecycle, signal handling, or resource disposal models.
- Imposes non-negotiable security, isolation, or permission constraints.
- Is expensive or breaking to reverse later.

**When NOT to write an ADR:** routine refactoring within existing boundaries, cosmetic UI/styling or copy changes, or private details of one internal function.

## Hard Boundaries & Lifecycle Rules

1. **Final decision only, pure text:** Record solely the accepted decision, direct rationale, consequences, and binding invariants (`I1..In`) in active declarative voice. Never include debate journals, pros/cons or alternatives matrices, PR/git-diff changelogs, zombie comparisons against legacy behavior, vague non-committal language, Mermaid diagrams, visual topologies, or composition tables (open options live in `docs/proposals/`; topologies and blueprints live in `docs/architecture/`).
2. **Ceiling-only size & single decision:** Keep each ADR single-decision and `<= 6,000` UTF-8 bytes. Never pad a short decision to meet a minimum.
3. **One-way dependency:** Name affected subsystems in plain prose inside ADRs—never link to mutable `docs/architecture/` file paths. Living architecture documents state active rules natively (`A1..An`) and may link one-way only to `status: "accepted"` ADRs for rationale (never substituting `"see ADR-XXX"` for stating a rule, and never citing `draft`, `superseded`, or `deprecated` ADRs as active constraints).
4. **Immutable accepted body & pure supersession:** Once `status: "accepted"`, keep the body immutable (pure typo/formatting fixes excepted). Replace changed decisions exclusively with a new self-contained ADR declaring `supersedes: "ADR-XXX"` (or a YAML list) and restating every surviving clause standalone. Update **only YAML frontmatter** on each replaced ADR (`status: "superseded"`, `superseded_by: "ADR-ZZZ"`). Never use `amends`/`amended_by` or repeat superseded IDs inside `description` or body prose.
5. **Pre-draft corpus sweep:** Before drafting a superseding ADR, `grep` `docs/decisions/` for other `accepted` ADRs citing the superseded ID or holding conflicting clauses, and `grep` traced `docs/requirements/` and `docs/architecture/` for contradictory clauses so all sibling updates land together.
6. **Authorized lifecycle (`draft` → `accepted | superseded | deprecated`):** Never use `status: "proposed"` and never autonomously open speculative upfront `accepted` ADRs.
   - **Seeded `draft` ADR** *(provisional, mutable, non-binding)*: Captures a concrete decision already settled early (never speculative brainstorms). Carries no `verified:` block, stays excluded from enforcement and `docs/architecture/` links, remains visible in corpus catalog checks, and must graduate to `accepted` below or be deleted/`deprecated`.
   - **Evidence-Proven `accepted` ADR** *(default)*: Promoted from `draft` or authored with/after verified implementation, completed investigation or prototype spikes, or brownfield specification recovery.
   - **Pre-Build Human-Led `accepted` ADR** *(operator-triggered only)*: Locked pre-implementation only when explicitly requested by the human decision owner for a settled, irreversible protocol, security, regulatory, or governance constraint. Must carry explicit provenance (`generated.by: "human:<id>"`, a `status: "accepted"` proposal in `sources:`, or an explicit operator-request record in both the standalone PR description and design-review context) and ship in a standalone `docs/` PR outside the normal feature PR cap.
7. **Frontmatter truth & sequence integrity:** Keep YAML frontmatter as the single source of truth for `status:` and `date:` (omit redundant `## Status`, `Status:`, or `Date:` body lines). Record truthful `verified:` on ready-for-review `accepted` ADRs without forging `human:<id>`. Store ADRs as `adr-XXX-short-kebab-slug.md` in the repo's canonical decision directory using continuous non-colliding three-digit IDs.

## Workflow

1. Confirm the choice meets **When to Use** and respects **Hard Boundaries & Lifecycle Rules**.
2. Consult [Artifact Selection Budget](../select-technical-artifacts/references/artifact-selection-budget.md) and [Markdown Artifact Frontmatter](../design-repository-artifact-layout/references/markdown-artifact-frontmatter.md) before creating a standalone file.
3. Check existing ADR numbers in `docs/decisions/` to pick the next non-colliding `adr-XXX-short-kebab-slug.md`.
4. Seed a mutable `status: "draft"` ADR if settled early, or wait until implementation verification or spikes prove the decision (unless operator-triggered Pre-Build Human-Led). Run the pre-draft `grep` corpus sweep whenever superseding.
5. Link requirements or accepted proposals via frontmatter `sources:` or plain prose; place `supersedes:` / `superseded_by:` strictly in YAML frontmatter.
6. Keep provisional seeds as `status: "draft"` (no `verified:`); when graduating to `accepted`, set truthful `verified:`, pass fresh-context adversarial design review and repository validation checks, and open a PR for sign-off.

## Standard ADR Template

```markdown
---
type: "Architecture Decision"
title: "ADR-XXX: Direct Title of the Decision"
description: "Concise summary of the accepted choice and its core rationale."
id: "ADR-XXX"
status: "accepted" # draft | accepted | superseded | deprecated
date: "YYYY-MM-DD"
tags: [architecture, decision, subsystem-name]
generated: { by: "<producer>/<model>|human:<id>", at: "YYYY-MM-DDTHH:MM:SSZ" }
verified: { by: "process:<review-gate>|human:<id>", at: "YYYY-MM-DDTHH:MM:SSZ" } # omit while status is draft
supersedes: "" # optional string or list
superseded_by: "" # optional, set when superseded
---

# ADR-XXX: Direct Title of the Decision

## Context

State the technical problem, requirement, or constraint plainly.

## Decision

State the accepted choice in active declarative sentences:
1. Components, protocols, data models, or interfaces introduced or changed.
2. State transitions, lifecycles, or concurrency boundaries governed.
3. Security, permission, or isolation rules enforced.

## Consequences

- Guarantees established.
- Trade-offs or constraints explicitly accepted.
- Invariants subsequent implementations must preserve.

## Trace

- Affected subsystems: `<subsystem-name>` *(plain prose; no mutable `docs/architecture/` links)*
- Requirements / source: [`<module-id>`](../requirements/<module-id>.md)
```

## Verification

- Run `wc -c <adr-file>` and confirm `<= 6,000` UTF-8 bytes.
- Run a `grep` sweep over `docs/decisions/`, `docs/requirements/`, and `docs/architecture/` confirming zero stale references to superseded or non-`accepted` ADRs and zero mutable `docs/architecture/` links inside the ADR.
- Run repository frontmatter/link validation (when configured) and confirm exit `0`.
