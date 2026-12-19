# sirius-skills

`sirius-skills` is a curated collection of development-input assessment,
technical-artifact selection, software architecture and detailed design,
architecture decision documentation, repository artifact layout, interactive
code-change comprehension, repository workflow, iterative implementation, and
evolution skills.
Skills are independently deployable; profiles provide convenient installations
without turning the catalog into a mandatory lifecycle.

## How skills are consumed

`sirius-skills` is a pure skill collection without installation scripts,
profiles, or a retirement ledger. `skills/<name>/SKILL.md` is the canonical
source of truth, discovered directly by directory.

Workflow repositories own their own sync manifests and pull only the skills
they need:

- **`thinker`** (interactive human + agent workflows) and **`thinker-fleet`**
  (automated loops) declare their selected skills in `package.json` under
  `"sirius-skills"` and run their own `scripts/sync_skills.ts` to copy from
  `skills/<name>/` and record `.sirius-skills.lock`.
- For ad-hoc use outside those repositories, copy `skills/<name>/` directly
  into a target project's `.agents/skills/` directory or point an external
  skills CLI at `skills/`.

This repository also keeps shared scripts used across both `thinker` and
`thinker-fleet` (`scripts/worktree.ts` and `scripts/okf.ts`) alongside
structural skill validation (`scripts/validate_skills.ts`).

## Catalog and workflow tracks

The [Skill Catalog](catalog/skills.md) describes every skill's responsibility
and boundary. Common compositions are documented as workflow tracks:

- [Repository Workflow](catalog/tracks/repository-workflow.md)
- [Reverse Engineering](catalog/tracks/reverse-engineering.md), for
  compatibility and migration guidance after recovery-skill retirement
- [Iterative Analysis and Design](catalog/tracks/iterative-analysis-design.md)
- [Implementation and Evolution](catalog/tracks/implementation-evolution.md)
- [Client to Code](catalog/tracks/client-to-code.md), from externally validated
  stakeholder input to bounded analysis and implementation

[![Sirius skill relationship map](catalog/skill-relationships.svg)](catalog/skill-relationships.md)

The [Skill Relationships](catalog/skill-relationships.md) views summarize
normal handoffs and optional feedback paths. The README image renders the
overview; the embedded PlantUML remains its canonical source. Select the
smallest set of skills that addresses the current risk or outcome.

Use `tech-lead` at task intake to classify the request through the 3-Tier Sizing Gate, select the matching playbook, and coordinate isolated builder worktrees without writing application code in chat.

Use `design-software-architecture` when approved behavior, constraints, and
measurable quality scenarios require decisions about major components, data
owners, interfaces, trust or failure boundaries, deployment, or architecture
trade-offs. Select only the views needed for the current question. Leave
internal responsibility, language, and resource-lifecycle design to their
existing specialists.

Use `select-technical-artifacts` when the primary question is whether technical
knowledge should become a standalone artifact, update or embed in an existing
owner, remain with implementation, be deferred, or be omitted. It applies the
value, ownership, and lifecycle gate and normally returns a read-only minimal
artifact set.

Use `design-repository-artifact-layout` after a justified artifact needs a
canonical home or migration. It preserves coherent local conventions,
separates artifact lifecycles, and recommends the smallest structure with
obvious canonical paths. Recommendations are read-only unless repository
changes are explicitly authorized.

For upstream intent and idea refinement, optionally compose
[`interview-me`](skills/interview-me/SKILL.md) and external
[`idea-refine`](https://github.com/addyosmani/agent-skills/blob/5a1b82d6445d1e2f0abeea1072851419a50c0e5c/skills/idea-refine/SKILL.md).
`interview-me` confirms what one requester actually wants; `idea-refine`
explores alternatives and produces a confirmed candidate-direction one-pager.
Choose one candidate-direction artifact. Use `docs/ideas/` for an idea
one-pager from `idea-refine`. Use a feature path only when local governance
defines it. Do not create a new proposal artifact. The result remains candidate
input, not organizational approval. Use `tech-lead` when routing the approved
candidate into a playbook.

`author-software-proposal` and `inception` are retired. Existing proposal and
inception artifacts remain valid at their recorded revisions. Use external
`idea-refine` for a new candidate direction or business-case hypothesis. It
produces candidate input, not organizational approval. Use
`vision` for an evidence-backed project vision, non-goals, and
contribution-acceptance policy. Route a business case, feasibility commitment,
or investment decision to the responsible external product or portfolio process.
Route unevidenced current-system claims to a responsible external recovery
process, approved actor goals and scenario flow to `use-case-modeling`,
measurable quality requirements and binding constraints to
`specify-quality-constraints`, non-trivial state effects to
`operation-contracts`, and placement questions to
`design-repository-artifact-layout`.

`stakeholder-requirements-elicitation`,
`requirements-synthesis-validation`, and `implementation-slice-briefing` are
retired. Existing evidence records, requirements briefs, and implementation
briefs remain valid at their recorded revisions. Gather and validate stakeholder
knowledge through the responsible external process. Use `tech-lead`
when externally produced material needs playbook sizing or intake routing. Hand approved behavior or design directly to
the narrowest active analysis skill or repository-native implementation process
with its authority, non-goals, uncertainty, verification, and stop conditions
intact.

`behavior-driven-specification` is retired. Existing behavior specifications
and scenario sets remain valid at their recorded revisions. Keep new approved
examples and boundary cases with their canonical requirement, use case,
contract, or executable test. Use `tech-lead` when their
readiness or playbook scope is unclear. When approved examples already
provide an independent oracle, follow repository-native implementation and
verification guidance.

`test-driven-implementation` is retired. Existing behavior-slice evidence
remains valid at its recorded revision. Use `test-driven-development` for new
logic, bug fixes, and behavior changes. Use `browser-testing-with-devtools` when
browser behavior needs real runtime, DOM, console, network, performance, or
visual evidence. Use `debugging-and-error-recovery` when tests fail, builds
break, behavior does not match expectations, or another unexpected error needs
systematic root-cause analysis. Use `iterative-risk-driven-development` when
implementation needs coordinated analysis, design, verification, or iteration
commits. Otherwise, implement the bounded behavior through the consuming
repository's own workflow.

Use `doubt-driven-development` to subject
a non-trivial in-flight claim to fresh-context adversarial review with
command-backed citations and coverage checklists. It can expose
unstated assumptions, hidden coupling, missing environment variation, or an
incomplete contract before the claim stands. Treat those findings as a trigger
to stop for evidence or authority when needed; the skill does not recover an
undocumented current design by itself.

`reverse-engineer-software-system`, `survey-existing-system`,
`recover-system-behavior`, `reconstruct-software-architecture`, and
`reconcile-recovered-design` are retired. Existing surveys, recovered behavior
and architecture, reconciliation records, and fixed-revision evidence remain
valid. Use a responsible external process when current-system behavior or
architecture needs new evidence. Use `recover-specification` (or `tech-lead`
for playbook routing) when material that depends on current-system claims needs
a prescriptive specification or readiness decision. Use
`select-technical-artifacts` and `design-repository-artifact-layout` for
artifact disposition and placement, and `recover-specification` for
prescriptive specifications of existing behavior.

Use `walkthrough-me` when a reader needs a paced, read-only tour of a pull
request, commit, commit range, branch diff, or staged, unstaged, or selected
untracked worktree changes. It keeps local change sources distinct and groups
the selected diff into a few logical sections. It explains one section with
concise code locators and
waits for explicit confirmation before advancing. It establishes understanding
without approving, committing, or replacing formal code review.

`simplify` is retired. Use `code-review-and-quality` for formal review. Route
readability and local-complexity findings to `code-simplification`. Route
findings about established responsibility, dependency, variation, or
configuration ownership to `behavior-preserving-refactoring`. Route material
boundary findings to `iterative-risk-driven-development`. A direct,
independently bounded structural request may enter its owner without first
passing through review.

`commit` is retired. Use `git-workflow-and-versioning` for standalone commits,
branches, worktrees, releases, and semantic versioning. Otherwise, follow
repository instructions directly: review the state and diffs, run proportional
checks, stage only intended paths, and create a message that follows local
conventions. `iterative-risk-driven-development` retains its authorized, scoped
commit step for work executed as an iteration.

`record-architecture-decision` is retired. Existing ADRs and decision
inventories remain valid at their recorded revisions. Use
`architecture-decision-records` (or `documentation-and-adrs`) for significant
technical decisions and durable documentation. Preserve repository ADR
conventions, identifier rules, authority, status, history, and supersession.
Keep local pattern and responsibility choices in their owning design artifacts
unless they need an independent architecture-decision lifecycle.

The [repository structure and skill-relationship comparison](catalog/agent-skill-repository-structures.md)
uses PlantUML views to show how two related projects organize skill authoring,
orchestration, distribution, runtime support, verification, and workflow
handoffs.

## Repository conventions

`create-pr` follows explicit repository-specific title, identifier, and tracker
rules from the nearest applicable `AGENTS.md`. Standalone Git commits must also
follow the nearest applicable repository instructions directly. Shared skills
remain generic; consuming repositories own their local conventions in
`AGENTS.md`.

`governance-update` is retired. When repeated examples reveal a durable policy
gap, directly ask the agent to update the nearest applicable `AGENTS.md` with
the narrowest enforceable rule. Avoid duplicating guidance or codifying a
one-off incident.

## Design artifacts and sources

The iterative-design collection uses
`iterative-risk-driven-development` for approved, risk-sized objectives. It
selects requirements, analysis, native responsibility, design, language,
implementation, verification, and optional Rust lifecycle specialists from the
current question and implementation forces. It rechecks the canonical owner,
revision, lifecycle status, and authority of material intent when enabling
evidence gains reuse or a new consumer. Code, tests, observations, and
historical iteration records remain evidence until an owning requirements or
design specialist validates their intended status. When behavior varies by
identity, type, version, platform, provider, capability, or operating mode, the
support-envelope gate distinguishes one variant, a family, a closed catalog,
pattern-matched support, and dynamically extensible support. It checks sibling
and fallback paths, cross-mode capability sources, explicit exclusions,
representative coverage, and the parent completion boundary without guessing
or requiring a standalone matrix. For boundary-sensitive refactorings, the
coordinator retains the system boundary, representative vertical scenario,
native responsibilities, ownership consequences, verification ownership, and
parent completion boundary before implementation. It evolves canonical
artifacts and executes the work. When the user requests one commit per
iteration, it continues by default until the requested work is complete.

Selected use cases, domain models, system sequence diagrams, contracts,
realizations, design class diagrams, and language-specific designs remain
durable knowledge refined across iterations. The collection preserves
established repository layouts and applies an artifact-selection budget before
creating a standalone document. The budget prefers executable evidence and
existing canonical artifacts, and requires new files to demonstrate value,
distinct ownership, and an independent lifecycle. A narrow iteration can rely
on canonical changes and its commit instead of creating a separate iteration
record. Artifact selection and its detailed budget live in
`select-technical-artifacts`; repository-placement guidance lives in
`design-repository-artifact-layout`; Markdown frontmatter guidance remains a
reference owned by `iterative-risk-driven-development`, and artifact prose
uses STE-style.

When a justified standalone artifact lacks a clear home or the repository has
no usable placement guide, artifact-layout design derives the smallest home
from local evidence. Missing guidance does not require a layout document,
generic taxonomy, or empty directory tree.

The optional analysis and object-design skills distill workflows from Craig
Larman's *Applying UML and Patterns*. GRASP responsibility design also accepts
language-native modules, functions, tasks, adapters, resource handles, and
composition roots without forcing class-shaped owners. General language
adaptation covers Rust, Python, TypeScript, C#, and C++, while Rust lifecycle
design realizes established system behavior and responsibilities through
ownership-driven preparation, resource transfer, rollback, cancellation,
supervision, and fallible cleanup. A local seam can complete an iteration, but
it remains an enabling result until a representative end-to-end flow proves the
parent outcome. See the [Source Catalog](catalog/sources.md) for provenance.

## Validation

Validate skill structure, specialist contracts, catalogs, and embedded
references:

```bash
bun run validate
bun run test
```

Runtime and behavioral evaluation lives in `thinker` (interactive `/reflect` and
Gate 1/2) and `thinker-fleet` (automated `agy` loops), which feed learnings
back to `sirius-skills`.

## Repository layout

- `skills/*/SKILL.md`: canonical, independently deployable agent workflows
- `scripts/validate_skills.ts`: directory-driven skill and catalog validation
- `scripts/worktree.ts`: shared git worktree helper for `thinker` and `thinker-fleet`
- `scripts/okf.ts`: shared OKF frontmatter and index utility for `thinker` and `thinker-fleet`
- `catalog/skills.md`: skill responsibilities and boundaries
- `catalog/skill-relationships.svg`: README overview rendered from the
  canonical embedded PlantUML
- `catalog/agent-skill-repository-structures.md`: comparative PlantUML views of
  related skill repositories and their documented workflow handoffs
- `catalog/tracks/*.md`: optional workflow compositions
- `catalog/sources.md`: intellectual and repository provenance
- `tests/`: Bun test suite for skill validation and shared utilities
- `docs/`: ADRs, ideas, execution records, and verification artifacts
- `package.json`: Bun script entrypoints for validation, tests, and shared utilities

## Consolidation history

The iterative software design collection was consolidated into this repository
with its Git history preserved. Sirius's former spec-driven development runtime
and planning artifacts are not part of the active distribution; the annotated
tag `pre-consolidation-2026-08-04` preserves the repository immediately before
this consolidation.
