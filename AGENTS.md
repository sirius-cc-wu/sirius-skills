# AGENTS.md

Default guidance for agents working in `sirius-skills`.

## Repository shape

- `skills/`: canonical, independently deployable skills (`skills/<name>/SKILL.md`),
  discovered directly by directory
- `scripts/`: skill validation (`validate_skills.ts`) and shared utilities for
  both `thinker` and `thinker-fleet` (`worktree.ts`, `okf.ts`)
- `catalog/`: skill boundaries, provenance, workflow tracks, and relationship
  guidance
- `tests/`: Bun unit and repository validation tests
- `docs/ideas/`: candidate-direction documents and historical iteration
  records; these are not deployable skills
- `.github/`: GitHub repository guidance
- `package.json`: validation, test, and shared-script entrypoints
- Top-level documentation: `README.md` and `PROMPT_GUIDE.md`

## Core rules

### Keep `skills/` as the single source of truth

`skills/<name>/SKILL.md` is the canonical source of truth and is discovered
directly by directory. Do not maintain installation scripts, profile lists, or a
retirement ledger in this repository. Consumer workflow repositories (`thinker`
and `thinker-fleet`) own their own sync manifests and lockfiles and pull the
skills they need from `skills/`.

Keep every skill self-contained. Embed any reference files a skill needs inside
`skills/<name>/references/` or `skills/<name>/assets/` rather than maintaining
a separate copy script.

Do not restore the retired Sirius spec-driven runtime, command catalog, or
planning state model without a separate repository-level decision. Active
iterative-design skills produce durable artifacts. They do not depend on that
retired runtime.

### Keep skills generic

Skills under `skills/` are synced into other repositories. Keep them free of
company-specific and consumer-repository-specific trackers, naming rules, and
domain logic. Put those rules in the consuming repository's nearest
`AGENTS.md`. Do not create a parallel convention-file control plane.

Keep individual skills playbook-agnostic. Only `skills/tech-lead/` may reference
numbered playbooks (`PB-1`–`PB-10`, `Playbook 1`–`Playbook 10`), because
different consumers may compose the same skills into their own workflows.

Keep skills model- and runtime-agnostic. Do not hardcode specific model IDs
(`gemini-*`, `claude-*`, `gpt-*`), runner CLI flags, or consumer-specific
config paths (`~/.config/thinker/config.yaml`) inside `skills/`. Concrete model
and runner bindings belong in the consuming workflow repository or user
configuration.

### Keep documentation aligned

When you change a skill or repository tooling:

- update the relevant `SKILL.md`;
- update top-level documentation and examples that describe the behavior;
- update `catalog/` entries and focused tests when a skill changes boundary or
  behavior; and
- update the owning workflow track when a normal handoff or boundary changes.

### Treat identifiers as opaque

Treat IDs as opaque. Do not assume that they contain dates or sequence numbers.
Preserve manual identifiers. Validate them only against explicit rules in the
applicable `AGENTS.md`.

### Write all artifacts in STE-style

Write all project artifacts in STE-style. Use short, direct, unambiguous
sentences and consistent terminology. Preserve exact identifiers, normative
meaning, evidence, lifecycle, and traceability.

### Keep technical documentation approachable

Introduce project-specific concepts in plain language on first use. Name test
scenarios after the behavior they verify. Keep exact identifiers when they
help readers match code, configuration, or logs.

### Prefer backward-compatible changes

Prefer additive changes, compatibility shims, and normalization over abrupt
breakage. Document intentional breaking behavior clearly.

## Working in this repository

Before changing behavior, read the nearest `README.md`, `SKILL.md`, and nested
`AGENTS.md`. Keep skill instructions concise, explicit, and actionable. A skill
folder should contain its required `SKILL.md` and only the scripts, references,
or assets that the skill needs.

When creating, adopting, adapting, or refactoring any skill, follow
`skills/skill-design/SKILL.md` (including an adversarial dry run and post-write
Coupling & Ablation Audit).

Use `package.json` scripts via Bun:

- `bun run validate` — validates all discovered skills, specialist contracts,
  catalogs, and embedded references
- `bun run test` — runs the Bun test suite (`tests/`)
- `bun run okf` — runs the shared OKF utility (`scripts/okf.ts`)
- `bun run worktree` — runs the shared worktree utility (`scripts/worktree.ts`)

Runtime and behavioral evaluation runs in `thinker` (interactive `/reflect` and
Gate 1/2) and `thinker-fleet` (automated `agy` loops), feeding improvements back
to `sirius-skills`.

Preserve unrelated work in a dirty tree. Use `rg` for searches. Run
verification proportional to the changed behavior.

## Checklist

- Confirm that only the intended skill packages and files changed.
- Confirm every skill under `skills/` has valid frontmatter (`name` matching its
  directory and a properly YAML-quoted `description` when it contains `: `).
- Keep every skill self-contained (references inside `skills/<name>/`).
- Update documentation, tracks, and focused tests when behavior or boundaries
  change.
- Run `bun run validate` and `bun run test`, and review the final diff before
  handoff.
