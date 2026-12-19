# Copilot Instructions

Follow the repository's nearest `AGENTS.md` and the relevant skill's
`SKILL.md`.

`skills/<name>/SKILL.md` is the canonical source of truth, discovered directly
by directory. Consumer workflow repositories (`thinker` and `thinker-fleet`) own
their own sync manifests and pull skills directly from `skills/`. Run
`bun run validate` and `bun run test` to verify changes.

Do not restore the retired Sirius spec-driven runtime, command catalog, or
planning state model. The iterative-design skills create durable artifacts but
do not depend on that runtime.

Keep shared skills generic and place repository-specific title, identifier, and
tracker rules in the nearest applicable `AGENTS.md`. Do not introduce a
parallel convention-file control plane. Preserve unrelated work, scope
formatters and staging carefully, and report verification evidence.
