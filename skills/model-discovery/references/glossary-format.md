# Glossary Format (`docs/glossary.md` & `docs/glossary/<context>.md`)

`docs/glossary.md` and `docs/glossary/<context>.md` hold canonical, shared domain vocabulary discovered with `model-discovery`. **"It is a glossary and nothing else."**

## Canonical Layout & Lazy Creation

- **Single-context repositories:** Use root `docs/glossary.md` only.
- **Multi-context repositories:** Use per-context `docs/glossary/<context>.md` files, optionally paired with root `docs/glossary.md` for shared cross-cutting terms.
- **Single canonical ownership:** Define each term in **one canonical place** (either `docs/glossary.md` if cross-cutting, or one `docs/glossary/<context>.md` if context-local). Other glossary files reference the canonical term via bolded cross-links (`**Term**`) rather than redefining it with conflicting semantics.
- **Lazy creation:** Create glossary files only when domain terms actually span documents or contexts. Never commit an empty or seed glossary file.
- **OKF indexing & forbidden files:** Never create `docs/glossary/README.md` or `docs/glossary/index.md` (`scripts/okf.ts` skips `README.md`/`index.md`, and Thinker bans committed `docs/*/index.md` in PRs). OKF catalogs glossary files under `okf:ls` and `okf:overview` (`Other`), not a per-stage `index.md`.

## OKF v0.2 Frontmatter & Trust Lifecycle

Every glossary file must include OKF v0.2 frontmatter matching `AGENTS.md`:

```yaml
---
type: "Glossary"
title: "Domain Glossary"
description: "Canonical domain vocabulary for <subsystem or repository>."
status: "proposed" # promote to "accepted" on human sign-off pre-merge
generated: { by: "agent/thinker", at: "YYYY-MM-DDTHH:MM:SSZ" }
# Add verified on human approval during the HIL PR round before merge:
# verified: { by: "human:<id>", at: "YYYY-MM-DDTHH:MM:SSZ" }
---
```

- **Opening a new glossary:** Set `status: "proposed"` and omit `verified` so `okf:overview` reports `unverified` until human review.
- **HIL sign-off promotion (pre-merge):** On human approval during the HIL PR round, commit `status: "accepted"` and `verified: { by: "human:<id>", at: "<ISO-8601>" }` on the HIL branch **before** merging so the merged artifact lands as `human-reviewed` with zero `okf:overview` attention items.
- **Subsequent updates:** Whenever an approved HIL PR modifies or appends terms in an already-`accepted` glossary, refresh `verified: { by: "human:<id>", at: "<ISO-8601>" }` on the HIL branch before merge.

## Term Entry Format & Purity Rules

Use one entry per term:

```markdown
**Canonical Term**: One to two sentences stating what the concept IS in the domain, optionally linking to **Other Canonical Term**. _Avoid_: legacy alias, ambiguous synonym.
```

- **Pure definitions only:** State what a term **IS** in 1–2 sentences, optional `_Avoid_:` aliases, and bolded links (`**CrossLink**`).
- **Exclusions:** Never include behavioral `"must"` / `"must not"` rules, internal implementation details (file paths, struct/method names, DB/IPC internals), or general programming terms. Behavioral rules belong in Layer 2 (`docs/requirements/` or `docs/architecture/`).

## Redefinition Guard & Duplicate Checks

Before editing any glossary file, search existing Layer 2 directories for the term or proposed `_Avoid_` alias:

```bash
for d in docs/requirements docs/architecture; do if [ -d "$d" ]; then grep -rnH "<term>" "$d" || true; fi; done
```

After rebasing onto the target base branch right before PR merge, verify single-owner uniqueness across existing glossary paths:

```bash
for p in docs/glossary.md docs/glossary; do if [ -e "$p" ]; then grep -rnHE '^\*\*[^*]+\*\*:' "$p" || true; fi; done
```

- **Coding-phase freeze:** During slice implementation (`PB-1` Steps 6–7, `PB-2` Steps 4–5), glossary files are strictly **read-only** inputs on coding slice branches. If a glossary defect surfaces while coding, halt coding, land the owning HIL PR (`HIL #1` / `PB-2 Step 2` if referenced in `docs/requirements/`, plus a follow-up `HIL #2` PR if already-approved `docs/architecture/` also references the term or alias; or a consolidated `HIL #2` / `PB-2 Step 2` PR if architecture-only), rebase the slice branch onto the merged commit, update `docs/execution/<slice>.md`, and run local pre-flight grounding of `docs/execution/<slice>.md` before resuming Builder/Gate 2.

## Examples

- **Example pass:** Adding a brand-new unique term `**Teardown Barrier**` on `PB-1 Step 5 HIL #2 PR`.
- **Example pass:** Adding `_Avoid_: spare slot` when `for d in docs/requirements docs/architecture; do if [ -d "$d" ]; then grep -rnH "spare slot" "$d" || true; fi; done` returns zero matches.
- **Example pass:** Moving an unchanged term definition between `docs/glossary/<context>.md` and `docs/glossary.md` when promoted cross-context, or tightening an architecture-only term such as `**Session Lease**` alongside the only referencing `docs/architecture/session.md` in one `PB-1 Step 5 HIL #2 PR`.
- **Example fail:** Redefining `**MCTS**` or adding `_Avoid_: transient accept slot` while approved `docs/requirements/` (active or sibling module) still uses `"transient accept slot"` — halt until one consolidated `PB-1 Step 2 HIL #1 PR` / `PB-2 Step 2 PR` updates the glossary and all affected `docs/requirements/` together and merges first (plus a follow-up `PB-1 Step 5 HIL #2 PR` / `PB-2 Step 2 PR` updating all referencing `docs/architecture/` files if already-approved architecture also references that term or alias).
- **Example fail:** Redefining an architecture-only term (or adding an `_Avoid_` alias present in sibling `docs/architecture/transport.md`) in a glossary-only `PB-2 Step 2 PR` without updating `docs/architecture/transport.md` in the same PR.
- **Example fail:** Two parallel HIL PRs each adding `**Retry Budget**` (one in `docs/glossary.md`, one in `docs/glossary/transport.md`) against the same base, caught by the post-rebase pre-merge duplicate check — consolidate into one canonical file before merging the second PR.
