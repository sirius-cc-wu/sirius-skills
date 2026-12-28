---
name: system-behavior
description: Derive black-box system sequence diagrams, black-box state lifecycle diagrams, and optional selective operation contracts (linked to SSD arrows) from scenarios. Use to clarify external system events, observable lifecycles, and subtle multi-entity state changes before object design; not to catalog CRUD/CLI operations or specify internal service collaborations.
---

# Specify the system boundary and observable effects

Start with a selected use-case path, a defined system boundary, and the relevant domain vocabulary. If inputs are incomplete, work with a clearly labeled partial scenario rather than inventing a complete requirement set.

## Derive system events

1. Identify the external actors that directly interact with the system on this path.
2. Read the scenario in order. Extract events crossing the system boundary and relevant returned information. Distinguish an actor's intent from a particular device gesture.
3. Name input events as operations at the intent level, with meaningful parameters: `borrowItem(itemId)` rather than `scanBarcode()` unless scanning itself is the domain operation.
4. Draw the system as one black-box participant in a system sequence diagram (SSD). Include supporting external systems when their interaction matters. Do not open the box into controllers, services, or databases.
5. Show repetition, significant conditions, and results needed to understand the chosen path. Model important alternate paths separately or with readable fragments.
6. Draw a focused black-box state lifecycle diagram per stateful domain entity whenever the trigger in **Draw black-box state lifecycle diagrams** below is met.
7. Define ambiguous parameter types, formats, units, and returned values lazily in `docs/glossary.md` (or `docs/glossary/<context>.md`) per `model-discovery` (`references/glossary-format.md`) when shared across documents or contexts.
- When rendering the SSD as a Mermaid `sequenceDiagram`, never use semicolons (`;`) inside `Note` or message lines (Mermaid treats `;` as a statement delimiter), and omit double quotes (`"..."`) and arrow tokens (`->`, `-->`) from `participant X as ...` aliases and message labels.

The SSD identifies a system interface. Its `System` lifeline does not require a software class named `System` or a single implementation object responsible for all operations.

## Draw black-box state lifecycle diagrams

- **Required trigger:** Add one focused black-box state lifecycle diagram per stateful domain entity whenever requirements define **>= 3 observable states** (for example, `Unreviewed` / `Reviewed` / `Updated`, `draft` / `published` / `resolved`, or `waiting` / `completed` / `dismissed`) **or** **explicit transition guards, illegal-transition rules, or orthogonal flags** (for example, `orphaned` or a branch-frozen read-only lock). Skip trivial 2-state on/off toggles with no illegal transitions.
- **Operator's words and black-box boundary:** Label states and transition arrows in the human or external actor's own words (what the actor sees or triggers)—never internal structs, mutexes, threads, or implementation enums.
- **Readability budget:** Keep each diagram focused (aim for `<= 20` transitions). Draw one small diagram per stateful entity (separate orthogonal flags cleanly instead of building one tangled megachart) and inline it at the top of its governing rule section by default (since rules are primary and diagrams serve human understanding of those rules; group in a dedicated Lifecycle section only when a single diagram spans multiple rules equally).
- **Renderer choice:** Use Mermaid `stateDiagram-v2` for clean linear or branching lifecycles; prefer fenced `plantuml` (`hide empty description`) when self-loops, multi-edge labels, or guard notes collide in Mermaid's layout, escaping repeated `--` CLI flags as `~--` so PlantUML Creole does not render strikethrough.
- **Diagram-prose parity:** Every state, guard, and transition shown must match a prescriptive rule or example, and every illegal transition or orthogonal flag must trace to a rule.

## Add contracts selectively

**Omitting operation contracts is the default** when prescriptive rules and failing acceptance examples (`example-mapping`) already define observable behavior. Never build a full-API or full-CLI `OC-*` catalog that echoes startup, list, export, or single-entity CRUD rules.

Write a selective operation contract (typically **0–2 per specification**) **only** when a single **SSD system operation** atomically mutates multiple domain entities or states and a compact before/after checklist clarifies invariants not obvious from one rule alone. Every contract **must** cross-reference its exact SSD and arrow, and the SSD arrow **must** tag that operation/contract ID (for example, `OC-1 resolve_card`).

Use:

- **Operation:** signature and parameter meanings.
- **Cross-references:** owning SSD ID and arrow (plus governing rule IDs).
- **Preconditions:** noteworthy facts assumed to hold before invocation.
- **Postconditions:** domain-state changes true after successful completion.

Describe postconditions declaratively, preferably as completed changes: instances created or deleted, attributes changed, and links formed or broken. State the identities involved. A new instance usually needs associations as well as attribute values.

Do not write an algorithm, name implementation methods, prescribe SQL, or specify memory allocation. Do not claim that a successful contract defines failure behavior; describe failures and preserved guarantees separately when the scenario requires them. Do not hide required validation by declaring the checked condition a precondition. Keep contracts single-source: reference existing requirement rule IDs for shared validation or error catalogs rather than re-enumerating them across multiple contracts, reserving contract cells for noteworthy domain state changes.

If a contract discovers a missing concept or relationship, revise the domain model. If legal event order is complex, add a focused state machine; do not force ordering rules into unrelated contracts.

## Deliver and review

Provide the SSD, any focused black-box state lifecycle diagram, necessary contracts, and any newly exposed requirement questions. Inside a requirements spec, place SSDs and any selective operation contracts above the prescriptive rules and acceptance examples (map before the law), and inline each focused state lifecycle diagram at the top of its governing rule section. Trace each event back to the scenario and each postcondition to a domain concept. Walk a concrete before/after state through the contract and confirm that identities, links, and relevant invariants agree.

Read [worked contract](references/worked-contract.md) for an example and common omissions.

## Source

Distilled and paraphrased from Larman, *Applying UML and Patterns*, third edition, chapters 10, 11, and 31; supplied PDF pp. 272–307 and 683–689. Positions are 1-based PDF pages. Explicit failure-guarantee checks are practical additions to the book's primarily successful-operation examples.
