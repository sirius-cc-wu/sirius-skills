# Reverse Engineering

`reverse-engineer-software-system`, `survey-existing-system`,
`recover-system-behavior`, `reconstruct-software-architecture`, and
`reconcile-recovered-design` are retired. Existing surveys, recovered behavior
models, reconstructed architecture, reconciliation records, and fixed-revision
evidence remain valid at their recorded revisions.

The `reverse-engineering` installation name remains as a compatibility profile.
It installs `select-technical-artifacts`,
`design-repository-artifact-layout`, and `recover-specification`. These skills
can manage justified artifacts and write prescriptive specifications from
validated evidence, but they do not recover current-system facts or recorded
decisions.

## New Current-System Evidence

Use a responsible external recovery process when maintenance, migration,
modernization, audit, onboarding, or resumed development needs new evidence
about current commands, behavior, architecture, deployment, state, or
constraints.

The external process must:

- fix the repository revision, runtime build, or other baseline under study;
- state the decision, bounded scope, exclusions, and authority for probes;
- distinguish as-built, as-tested, as-observed, as-documented, intended, and
  historical claims;
- attach locators and calibrated confidence to material claims;
- preserve contradictions, lifecycle state, and residual uncertainty; and
- avoid converting current implementation or tests into approved intent.

Use
[`recover-specification`](../../skills/recover-specification/SKILL.md)
(or [`tech-lead`](../../skills/tech-lead/SKILL.md) for playbook routing)
when requirements-shaped material depends on current-system claims whose
evidence or ownership is unclear, stopping for an external prerequisite if
sufficient evidence is still missing.

## Active Support

`record-architecture-decision` is retired. Existing ADRs and decision
inventories remain valid at their recorded revisions. Use repository-native
search and governance to identify which ADRs govern a concern. With the `all`
installation, use external `documentation-and-adrs` when an authoritative,
significant technical decision needs a durable record. An ADR does not prove
that current code still conforms, and missing ADRs do not authorize inferred
rationale.

Use
[`select-technical-artifacts`](../../skills/select-technical-artifacts/SKILL.md)
when externally recovered knowledge needs a disposition such as updating an
existing owner, staying with executable evidence, becoming a justified
standalone artifact, being deferred, or being omitted.

Use
[`design-repository-artifact-layout`](../../skills/design-repository-artifact-layout/SKILL.md)
when a justified recovered artifact lacks a canonical home or when migration
must preserve links, identifiers, indexes, and history. Placement authority does
not authorize new recovery claims or content changes.

Use
[`recover-specification`](../../skills/recover-specification/SKILL.md)
when existing behavior needs requirements, contracts, or decision records. It
writes them as if they preceded the code: it classifies each observed behavior
as intended, accidental, defect, or undecided, turns only approved intent into
must-rules with acceptance examples, routes undecided behavior to the decision
owner, and records implementation gaps in a separate conformance record. It
consumes validated evidence. It does not recover current-system facts.

## Handoff Rule

Feed only externally validated current-system knowledge, or specifications
that `recover-specification` produced from it, into the
[iterative analysis and design track](iterative-analysis-design.md) or the
[implementation and evolution track](implementation-evolution.md). Preserve the
source baseline, evidence status, confidence, authority, uncertainty, and
lifecycle. Stop when missing evidence would require invention.
