# sirius-skills

A pure collection of self-contained agent skills (`skills/<name>/SKILL.md`), synced on demand by workflow repositories such as `thinker` (interactive human + agent engineering) and `thinker-fleet` (autonomous review loops), along with shared utilities (`scripts/worktree.ts`, `scripts/okf.ts`).

## Skills

### Coordination & Planning
- [`tech-lead`](skills/tech-lead/SKILL.md) — 3-Tier Sizing Gate, playbook routing, worktree isolation, and gate handoffs.
- [`planning-and-task-breakdown`](skills/planning-and-task-breakdown/SKILL.md) — Dependency-ordered task decomposition from clear requirements or specs.
- [`arena`](skills/arena/SKILL.md) — Parallel competing design candidates with rubric cross-judging and synthesis.
- [`select-technical-artifacts`](skills/select-technical-artifacts/SKILL.md) — Minimal artifact-set gate (create, update, embed, keep, omit, or defer).
- [`design-repository-artifact-layout`](skills/design-repository-artifact-layout/SKILL.md) — Canonical documentation homes and lifecycle-separated layouts.

### Discovery, Requirements & Domain Modeling
- [`interview-me`](skills/interview-me/SKILL.md) — One-question-at-a-time intent extraction before planning or specs.
- [`vision`](skills/vision/SKILL.md) — Evidence-backed project vision, non-goals, and accept-or-resist criteria.
- [`event-storming`](skills/event-storming/SKILL.md) — Concurrent, asynchronous, and multi-actor domain event discovery with policies and hotspots.
- [`example-mapping`](skills/example-mapping/SKILL.md) — Story clarification into rules, concrete examples, and open questions.
- [`feature-mapping`](skills/feature-mapping/SKILL.md) — Flow-based BDD discovery for multi-step workflows and variations.
- [`gherkin-formulation`](skills/gherkin-formulation/SKILL.md) — Declarative Given-When-Then executable specifications.
- [`model-discovery`](skills/model-discovery/SKILL.md) — Domain modeling through scenarios, expert language, and lazy glossaries.
- [`context-mapping`](skills/context-mapping/SKILL.md) — Bounded context boundaries, team relationships, and integration strategies.
- [`system-behavior`](skills/system-behavior/SKILL.md) — Black-box system sequence diagrams (SSDs) and operation contracts.
- [`specify-quality-constraints`](skills/specify-quality-constraints/SKILL.md) — Measurable quality requirements and binding constraints.

### Architecture, Design & Rust Systems
- [`architecture`](skills/architecture/SKILL.md) — Factor-driven architecture views, logical dependencies, and living blueprints.
- [`architecture-decision-records`](skills/architecture-decision-records/SKILL.md) — Concise, binding ADRs capturing accepted decisions and invariants.
- [`api-and-interface-design`](skills/api-and-interface-design/SKILL.md) — Stable API contracts, module boundaries, and typed interfaces.
- [`software-design-language-adaptation`](skills/software-design-language-adaptation/SKILL.md) — Idiomatic mapping of design intent to Rust, Python, TypeScript, C#, or C++.
- [`design-rust-lifecycles`](skills/design-rust-lifecycles/SKILL.md) — Ownership-safe Rust startup, readiness, rollback, cancellation, and cleanup.
- [`type-anchored-spec`](skills/type-anchored-spec/SKILL.md) — Compile-time rule enforcement via typestate, phantom types, and newtypes.
- [`deprecation-and-migration`](skills/deprecation-and-migration/SKILL.md) — Safe API sunsetting and expand/contract migrations.
- [`cargo-worktree-hygiene`](skills/cargo-worktree-hygiene/SKILL.md) — Disk guards, isolated Cargo targets, and build concurrency limits.

### Comprehension, Exploration & Catch-Up
- [`how`](skills/how/SKILL.md) — Subsystem architecture onboarding and runtime call-flow walkthroughs.
- [`why`](skills/why/SKILL.md) — Evidence-cited historical intent archaeology and constraint extraction.
- [`teach`](skills/teach/SKILL.md) — Progressive mental-model explanations and interactive HTML/SVG labs.
- [`in-your-own-words`](skills/in-your-own-words/SKILL.md) — Single-turn, non-parroted playback of goals, underlying problem, scope, and assumptions before starting.
- [`bro`](skills/bro/SKILL.md) — Plain, jargon-free spoken restatement that preserves every constraint and number.
- [`ketchup`](skills/ketchup/SKILL.md) — Read-only delta catch-up digest with human-only decision items.
- [`walkthrough-me`](skills/walkthrough-me/SKILL.md) — Interactive, checkpointed tours of PRs, commits, or local diffs.

### Review, Qualification & Auditing
- [`doubt-driven-development`](skills/doubt-driven-development/SKILL.md) — Standalone Elephant–Goldfish fresh-context adversarial review (default 3 cycles).
- [`design-blast-radius`](skills/design-blast-radius/SKILL.md) — Pre-code blast-radius estimation and dial-back negotiation against the real codebase.
- [`spec-qualification`](skills/spec-qualification/SKILL.md) — Binary VERIFIED/UNVERIFIED qualification against specs and ADRs.
- [`code-review-and-quality`](skills/code-review-and-quality/SKILL.md) — Multi-axis pre-merge code review with severity-labeled findings.
- [`review-pr`](skills/review-pr/SKILL.md) — Read-only GitHub PR retrieval, analysis, and user-authorized comments.
- [`audit-pr-scope`](skills/audit-pr-scope/SKILL.md) — PR scope alignment audit for over- and under-engineering.
- [`audit-vestigial-contracts`](skills/audit-vestigial-contracts/SKILL.md) — Dead contract, orphaned parameter, and vestigial test auditing.
- [`recover-specification`](skills/recover-specification/SKILL.md) — Prescriptive specs and conformance records for existing behavior.

### Refactoring, Quality & Testing
- [`behavior-preserving-refactoring`](skills/behavior-preserving-refactoring/SKILL.md) — Bounded structural improvements behind passing checks.
- [`design-smell`](skills/design-smell/SKILL.md) — Subsystem, boundary, and modularization smell diagnosis.
- [`code-smell`](skills/code-smell/SKILL.md) — Tactical code-level smell census and mechanical refactoring plans.
- [`test-design`](skills/test-design/SKILL.md) — Factored test drivers, data builders, configurable fakes, and test hygiene.
- [`performance-optimization`](skills/performance-optimization/SKILL.md) — Profiling-driven optimization across frontend, backend, and queries.
- [`correct`](skills/correct/SKILL.md) — Structural elimination of repeating agent mistakes (user-invoked `/correct`).

### UI, Runtime Verification, Learning & Git Workflow
- [`frontend-ui-engineering`](skills/frontend-ui-engineering/SKILL.md) — Accessible, responsive, production-quality UI implementation.
- [`prototype-spike`](skills/prototype-spike/SKILL.md) — Throwaway interactive UI prototypes to settle interaction design.
- [`visual-parity`](skills/visual-parity/SKILL.md) — Baseline screenshot diffing for zero-drift UI refactors.
- [`browser-testing-with-devtools`](skills/browser-testing-with-devtools/SKILL.md) — Live browser verification via Chrome DevTools MCP.
- [`create-verification-harness`](skills/create-verification-harness/SKILL.md) — Agent-drivable runtime verification harnesses and Glass Surface Maps.
- [`maintain-verification-harness`](skills/maintain-verification-harness/SKILL.md) — Upkeep loop keeping surface maps and harnesses honest.
- [`reflect`](skills/reflect/SKILL.md) — Three-lens Goldfish session reflection routing durable learnings (user-invoked `/reflect`).
- [`skill-design`](skills/skill-design/SKILL.md) — Designs, stress-tests, and audits reusable `SKILL.md` skills for portability, dry runs, and prose ablation.
- [`create-pr`](skills/create-pr/SKILL.md) — Convention-aware GitHub pull request creation.
- [`github-issue-workflow`](skills/github-issue-workflow/SKILL.md) — Duplicate-checked issue intake, triage, and evidence-based closure.

## Acknowledgments & Sources

### Open-Source Skill Collections
- **Addy Osmani** — [`agent-skills`](https://github.com/addyosmani/agent-skills): inspired and supplied adapted skills including `interview-me`, `api-and-interface-design`, `doubt-driven-development`, `planning-and-task-breakdown`, `code-review-and-quality`, `deprecation-and-migration`, `performance-optimization`, `frontend-ui-engineering`, and `browser-testing-with-devtools`.
- **Lauren Tan (`@poteto`)** — [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) in `cursor/plugins`: inspired and supplied adapted skills including `arena`, `bro`, `correct`, `create-verification-harness`, `how`, `in-your-own-words`, `ketchup`, `maintain-verification-harness`, `prototype-spike`, `reflect`, `teach`, and `why`.
- **Kunchenguid** — [`vision`](https://github.com/kunchenguid/vision): evidence-backed vision drafting and accept-or-resist criteria adapted in `vision`.

### Books & Authors Distilled

Book-distilled skills originate from [`distilled-practice`](https://github.com/sirius-cc-wu/distilled-practice):

- **Eric Evans** — *Domain-Driven Design* (`model-discovery`, `context-mapping`)
- **Craig Larman** — *Applying UML and Patterns* (`architecture`, `system-behavior`, `specify-quality-constraints`, `software-design-language-adaptation`, `design-rust-lifecycles`, `behavior-preserving-refactoring`, `vision`, `architecture-decision-records`)
- **Ivar Jacobson** — *SEMAT / Essence* (`tech-lead` playbooks and Alpha transitions)
- **Alberto Brandolini** — *Introducing EventStorming* (`event-storming`)
- **Matt Wynne, John Ferguson Smart, Seb Rose, & Gáspár Nagy** — *Example Mapping*, *BDD in Action*, and *Formulation* (`example-mapping`, `feature-mapping`, `gherkin-formulation`)
- **Gojko Adzic** — *Specification by Example* (`recover-specification`)
- **Martin Fowler, Kent Beck, & Joshua Kerievsky** — *Refactoring* and *Refactoring to Patterns* (`code-smell`, `test-design`, `behavior-preserving-refactoring`)
- **Girish Suryanarayana, Ganesh Samarthyam, & Tushar Sharma** — *Refactoring for Software Design Smells* (`design-smell`)
- **Gerard Meszaros & Nat Pryce** — *xUnit Test Patterns* and *Test Data Builders* (`test-design`)
- **Simon Brown** — *C4 Model* and ISO/IEC/IEEE 42010 (`architecture`)

See [`catalog/skills.md`](catalog/skills.md) for detailed boundaries, [`catalog/sources.md`](catalog/sources.md) for full provenance, and [`catalog/skill-relationships.md`](catalog/skill-relationships.md) for relationship views.

## Usage & Validation

Consumer workflow repositories (`thinker`, `thinker-fleet`) declare the skills and shared scripts they need under `"sirius-skills"` in `package.json` and pull them with `sync_skills.ts`. For ad-hoc use, copy any `skills/<name>/` directory directly into `.agents/skills/`.

Shared utility scripts kept here for both `thinker` and `thinker-fleet`:
- `scripts/worktree.ts` (`bun run worktree`) — git worktree pool management and Cargo hygiene
- `scripts/okf.ts` (`bun run okf`) — OKF frontmatter validation, listing, and overview

Validate skill structure, catalog coverage, and tests with Bun:

```bash
bun run validate
bun run test
```
