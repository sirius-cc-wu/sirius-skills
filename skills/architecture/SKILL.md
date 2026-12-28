---
name: architecture
description: Analyze architectural factors and design or review logical layers, package dependencies, and scenario-based architecture views using Larman's approach. Use for consequential system structure decisions, quality tradeoffs, or concise architecture documentation.
---

# Make architecture decisions traceable to requirements

Start with significant scenarios, quality requirements, constraints, existing `accepted` ADRs in `docs/decisions/` (e.g., via `bun run okf:ls docs/decisions`), and the current implementation. Architecture is shaped by reliability, performance, variability, skills, and cost as well as functional behavior. Work within the existing architecture unless the task calls for broader change.

## Identify and resolve the factors

For each influential factor, record its source, measurable response, conditions, variation, impact, priority, and uncertainty. Distinguish variation already required from a plausible future evolution point. Do not protect every imaginable change.

- **Subdomain investment filter (Core / Supporting / Generic):** Invest deep domain modeling and custom abstractions only in **Core** subdomains that differentiate the system. Keep **Supporting** subdomains simple and direct, and reuse or buy off-the-shelf solutions for **Generic** concerns.

Convert vague goals into testable questions. For example, “fast checkout” needs a workload, measurement boundary, and response target. If a target is unavailable, propose one as an assumption for review rather than attributing it to stakeholders.

Compare candidate solutions against the factors. Record the decision, alternatives, rationale, consequences, and an experiment or observation that could falsify it. Respect fixed constraints first, then business goals, then other preferences. Architectural work during elaboration includes executable tests of risky decisions.

## Structure the logical design

- Group responsibilities into cohesive layers or packages appropriate to the system. Typical concerns include presentation, application coordination, domain behavior, technical services, and general foundations; this is not a required folder hierarchy.
- Keep business rules out of UI objects and concrete UI dependencies out of domain objects.
- Define allowed dependency directions. Use a cohesive facade for a subsystem when useful; a package that merely groups related types does not automatically need one.
- For upward notification, use an abstraction such as an observer contract. Distinguish runtime message direction from static source dependency.
- Identify package cycles. Consider regrouping strongly related types or extracting a genuinely stable interface to break a harmful cycle.
- Group types that collaborate or change together. Place reusable abstractions where their dependents do not inherit unrelated volatile dependencies.
- Avoid introducing remote calls, independently deployed services, or a new persistence framework merely to implement a logical layer.
- **Deep modules over shallow wrappers:** Prefer deep modules (simple, narrow public interfaces hiding substantial complexity) over shallow pass-through wrappers whose interface is nearly as complex as their implementation.
- **Pull complexity downward & define errors out of existence:** Absorb unavoidable complexity inside the owning module rather than leaking coordination knobs onto callers, and shape APIs so impossible edge-case errors disappear instead of multiplying caller error branches.

Read [architecture views and factors](references/views-and-factors.md) for documentation structure and quality scenarios.

## Deliver and validate

Provide a focused factor/decision record, a logical dependency view, and the important cross-boundary scenario. Add process, deployment, data, security, or other views only where they answer real questions. Keep living architecture blueprints (`docs/architecture/<subsystem>.md`) self-contained: state every active rule and boundary natively (`A1..An`), optionally linking to `accepted` ADRs for *why* (never substituting `"see ADR-XXX"` for stating a rule, and never citing `superseded`/`deprecated` ADRs as active constraints).

- Include a brief **GRASP Basis** column in the module/component responsibility layout table (Larman Ch. 17 & 25: `Information Expert`, `Creator`, `Controller`, `Low Coupling`, `High Cohesion`, `Polymorphism`, `Pure Fabrication`, `Indirection`, `Protected Variations`) so reviewers can audit why each responsibility lives where it does.
- Include public interface or port declarations and compact, body-less type or protocol skeletons when the type system expresses key architectural invariants (ownership, state transitions, concurrency contracts). Exclude verbatim implementation bodies and private field dumps that duplicate source code; express control flow with tables or diagrams instead. Consult language-specific references under `references/` when available (e.g. [Rust notation](references/rust.md), [TypeScript notation](references/typescript.md)).
- Include a concise **Verification & Testability Boundary** defining host-testable IoC/fault-injection seams, deterministic clocks/barriers, and how OS/environment fallback branches are exercised without `#[cfg(test)]` production backdoors or wall-clock sleeps. Explicitly separate host-verifiable behavior from target/environment-only checks, noting any inherited process or singleton isolation limits.
- **Single-source rule (anti-rule-echo):** Give each architectural parameter, timer, mode, or protocol detail one canonical owner (either the invariant list or the detail sub-document, linked by ID) instead of repeating it across factor tables, abstraction mappings, invariants, and sub-documents. Keep factor tables focused on trade-offs and rejected alternatives, and cite upstream requirement IDs rather than re-typing black-box requirement or check-order tables.

When embedding Mermaid diagrams for GitHub rendering, double-quote `flowchart` node labels containing special characters (`id["Label (Info)"]`), but in `sequenceDiagram` blocks never use semicolons (`;`) inside `Note` or message lines and omit double quotes (`"..."`) and arrow tokens (`->`, `-->`) from `participant X as ...` aliases and message labels.

Trace each architectural mechanism back to its motivating requirement and its evidence. Check the implementation's actual dependency graph where available. Distinguish demonstrated properties from proposed designs: a diagram of redundancy does not prove recoverability, and a cache does not prove acceptable response time or freshness.

Preserve the distinction between a logical layer, an operating-system process, a physical node, and a deployable artifact. One process can contain many logical layers, and one logical service can have multiple deployments.

## Source

Distilled and paraphrased from Larman, *Applying UML and Patterns*, third edition, chapters 13, 17, 25, 33–34, 36–37, and 39; supplied PDF pp. 313–335, 734–780, 819–832, and 869–888. Page positions are 1-based. Deep-module, complexity-downward, and error-elimination heuristics draw from Ousterhout, *A Philosophy of Software Design* (2nd ed.); the Core/Supporting/Generic investment filter draws from Khononov, *Learning Domain-Driven Design*. Decision-record and implementation-validation wording is a practical adaptation of technical memos and executable architectural investigation.
