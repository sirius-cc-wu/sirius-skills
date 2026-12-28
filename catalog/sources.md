# Source Catalog

This catalog records the intellectual provenance of the collection separately
from deployable skill packaging. A source may inform several skills, and a skill
may distill concepts from several sources.

## Distilled Sources

Many book-distilled skills in this repository originate from [`sirius-cc-wu/distilled-practice`](https://github.com/sirius-cc-wu/distilled-practice) (Evans, Larman, Wynne/Smart/Rose/Nagy, and others).

| Source | Skills informed | Concepts distilled |
|---|---|---|
| Sirius repository history and accumulated repository workflow practice | `behavior-preserving-refactoring`, `create-pr`, `walkthrough-me` | Configuration ownership, verified structural improvement, convention-aware change publication, and revision- or snapshot-fixed code-change comprehension |
| Addy Osmani's `interview-me` and `idea-refine` at revision [`5a1b82d`](https://github.com/addyosmani/agent-skills/tree/5a1b82d6445d1e2f0abeea1072851419a50c0e5c) | `vision`, `design-repository-artifact-layout` | Optional requester-intent clarification and candidate-direction refinement; the confirmed idea remains candidate input |
| ISO/IEC/IEEE 42010 architecture-description practice, Simon Brown's C4 model, SEI quality-attribute scenario practice, and accumulated Sirius architecture guidance | `design-software-architecture` | Stakeholder-question-driven architecture views, architecturally significant requirements, system context, major component and deployment boundaries, measurable quality scenarios, candidate trade-offs, minimal documentation, and verification evidence |
| Sirius durable-artifact and risk-driven delivery practice | `select-technical-artifacts`, `design-repository-artifact-layout`, `iterative-risk-driven-development` | Value, ownership, and lifecycle selection gates; executable-first dispositions; repository-first convention discovery; artifact lifecycle separation; minimal layouts; canonical paths; linking; migration; risk-driven objective selection; boundary-sensitive refactoring gates; native responsibility, ownership, and verification coordination; parent-outcome reconciliation; validation; Rust lifecycle pressure; and authorized commit boundaries |
| Craig Larman, *Applying UML and Patterns* | `architecture`, `system-behavior`, `specify-quality-constraints`, `software-design-language-adaptation`, `design-rust-lifecycles`, `behavior-preserving-refactoring`, `vision`, `architecture-decision-records` | Iterative scope framing, project vision, use cases, supplementary requirements, glossaries, domain models, system sequence diagrams, operation contracts, GRASP responsibility reasoning adapted to language-native owners, use-case realizations, design class diagrams, patterns, implementation, testing, and refactoring |
| Kunchenguid's [`vision`](https://github.com/kunchenguid/vision/tree/7a20c38181151ec67efdf8fa2cb03a60123a7b83) at revision `7a20c38181151ec67efdf8fa2cb03a60123a7b83` | `vision` | Evidence-backed vision drafting, explicit non-goals, accept-or-resist criteria, boundary-case stress tests, existing-vision delta mode, and authority approval; adapted without requiring an interactive review-board runtime |
| Rust ownership conventions and accumulated Sirius Rust design practice | `software-design-language-adaptation`, `design-rust-lifecycles` | Native responsibility realization, ownership and capability transfer, consuming transitions, RAII and explicit shutdown, staged startup, rollback, async cancellation, supervision, vertical verification retention, and evidence-driven abstraction |
| Sirius specification review practice, Craig Larman's operation contracts, and Gojko Adzic's *Specification by Example* | `recover-specification` | Normative contracts with pre- and postconditions, rules illustrated by concrete examples that can fail, separation of required behavior from observed implementation, and decision-owner approval of intent |
| Addy Osmani's [`doubt-driven-development`](https://github.com/addyosmani/agent-skills/blob/5a1b82d6445d1e2f0abeea1072851419a50c0e5c/skills/doubt-driven-development/SKILL.md) at revision `5a1b82d`, Google's Elephant–Goldfish Model, and Sirius review practice | `doubt-driven-development`, `spec-qualification` | Elephant/Goldfish memory separation, strict fresh-context isolation, command-backed line/quote citations, mandatory post-compaction re-read, checklist-backed coverage verification, and multi-reviewer panel reconciliation |
| Sirius pre-code scoping and skill-authoring practice | `design-blast-radius`, `skill-design` | Reference-class LOC calibration, complexity multipliers, interactive rule/boundary dial-back levers, skill dependency direction, hybrid decomposition, real-artifact dry runs, dead-reference checks, and anti-rule-echo prose ablation |
| Girish Suryanarayana, Ganesh Samarthyam, and Tushar Sharma, *Refactoring for Software Design Smells* | `design-smell` | Four-pillar design smell taxonomy (Abstraction, Encapsulation, Modularization, Hierarchy), structural pressure diagnostic heuristics, and prescriptive architectural refactoring remedies |
| Martin Fowler and Kent Beck, *Refactoring: Improving the Design of Existing Code*, and Joshua Kerievsky, *Refactoring to Patterns* | `code-smell` | Tactical implementation smell catalog (Bloaters, Couplers, Control-Flow, Dispensables), mechanical refactoring mapping, and behavioral preservation invariants |
| Eric Evans, *Domain-Driven Design* | `model-discovery`, `context-mapping` | Ubiquitous language, scenario-driven domain modeling, bounded contexts, actual system/team relationship mapping, and integration strategies |
| Alberto Brandolini, *Introducing EventStorming* | `event-storming` | Chronological past-tense Domain Events, Commands, Actors, reactive Policies, Read Models, and explicit Hotspots for asynchronous and multi-actor workflows |
| Matt Wynne, Seb Rose, & Gáspár Nagy, *Example Mapping* & *Formulation* | `example-mapping`, `gherkin-formulation` | Three Amigos discovery, rules/examples/questions separation, and declarative Given-When-Then specifications |
| Gerard Meszaros (*xUnit Test Patterns*), Nat Pryce (*Test Data Builders*), & Martin Fowler (*Refactoring*) | `test-design` | Factored test drivers, single configurable fakes, parameterized matrices, deterministic async barriers, and non-tautological assertions |
| John Ousterhout, *A Philosophy of Software Design* (2nd ed.) | `architecture`, `design-smell` | Deep modules vs. shallow pass-through wrappers, information leakage, pulling complexity downward, and defining errors out of existence |
| Steve Freeman & Nat Pryce, *Growing Object-Oriented Software, Guided by Tests* | `planning-and-task-breakdown`, `test-design` | Walking Skeleton first vertical slice and "listen to the tests" feedback into production boundaries |
| Vlad Khononov, *Learning Domain-Driven Design* | `architecture` | Core, Supporting, and Generic subdomain investment filter |
| Titus Winters, Tom Manshreck, & Hyrum Wright, *Software Engineering at Google* | `test-design`, `code-review-and-quality`, `api-and-interface-design`, `deprecation-and-migration` | Public-API behavioral testing over change-detector mocks, Hyrum's Law awareness, reviewability, and explicit lifecycle ownership |
| Lauren Tan's [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) in `cursor/plugins` | `arena`, `bro`, `correct`, `create-verification-harness`, `how`, `in-your-own-words`, `ketchup`, `maintain-verification-harness`, `prototype-spike`, `reflect`, `teach`, `why` | Competitive design synthesis (`arena`), plain-language restatement (`bro`), structural mistake elimination (`correct`), runtime verification harnesses and upkeep (`create-verification-harness`, `maintain-verification-harness`), subsystem onboarding (`how`), single-turn goal and problem playback (`in-your-own-words`), visuals-first catch-up digests (`ketchup`), throwaway UI prototypes (`prototype-spike`), multi-lens session reflection (`reflect`), progressive teaching (`teach`), and historical intent archaeology (`why`) |

The detailed concept-to-skill mapping is maintained in the
[Skill Catalog](skills.md).

## External reference collections

Addy Osmani's [`agent-skills`](https://github.com/addyosmani/agent-skills/tree/5a1b82d6445d1e2f0abeea1072851419a50c0e5c) at revision `5a1b82d6445d1e2f0abeea1072851419a50c0e5c` is an upstream reference collection. Some skills from that collection are adapted directly under `skills/`; others remain external:

| Source | Pinned revision | Referenced names |
|---|---|---|
| Addy Osmani's [`agent-skills`](https://github.com/addyosmani/agent-skills/tree/5a1b82d6445d1e2f0abeea1072851419a50c0e5c) | `5a1b82d6445d1e2f0abeea1072851419a50c0e5c` | `interview-me`, `idea-refine`, `spec-driven-development`, `test-driven-development`, `browser-testing-with-devtools`, `debugging-and-error-recovery`, `code-review-and-quality`, `code-simplification`, `git-workflow-and-versioning`, `documentation-and-adrs` |

## Proposed Sources

This remaining source informs a possible future client-discovery capability but
has not been materially distilled into a deployable skill.

| Source | Candidate skills | Candidate concepts |
|---|---|---|
| Teresa Torres, *Continuous Discovery Habits* | A possible future continuous-discovery skill | Outcomes, recurring interviews, opportunities, assumptions, and experiments |

See the [client-discovery idea](../docs/ideas/client-discovery-skills.md)
for the implemented boundaries, design rationale, and full reference links.

## Provenance Rules

- Record concepts as distilled agent behavior rather than reproducing source
  chapters.
- Keep source relationships many-to-many; do not make a book or author the
  filesystem owner of a skill.
- Mark a source as proposed until at least one implemented skill materially
  distills it.
- Keep detailed bibliography and design history here or in legacy proposal
  records, not in skill frontmatter.
