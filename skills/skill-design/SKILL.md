---
name: skill-design
description: "Use when creating, adopting, adapting, or porting a reusable AI agent skill (SKILL.md) from another repo or plugin, auditing or refactoring an existing skill for bloat or coupling, or deciding whether a recurring problem warrants a skill."
---

# Skill Design

Design high-signal, portable agent skills (`SKILL.md`) that reliably change agent decisions without coupling standalone practices to host workflows or bloating the context window.

## When to Use

- Creating a new reusable agent skill.
- Adopting, adapting, or porting a skill from another repository or plugin.
- Auditing or refactoring an existing `SKILL.md` for bloat, vagueness, or workflow coupling.
- Deciding whether a recurring problem warrants a skill instead of a repo rule or script.

**When NOT to use:**

- One-off task prompts that will not recur.
- Single-line project conventions that belong directly in repo rules.
- Purely deterministic checks or transforms better implemented as a script or linter.

## Hard Boundaries

- **Do not create unnecessary skills:** Stop if a one-line convention or deterministic script solves the problem more reliably.
- **No upward, source-harness, or decorative coupling:** Never leak host-workflow terms or source-harness artifacts into a Standalone Practice, and never add "related skills" lists for decoration.
- **Do not ship untested theory:** Every new, ported, or substantially revised skill must pass a read-only dry run against at least one messy or edge-case real artifact before finishing.

## Core Invariants

1. **Layer & Dependency Direction**
   Classify every skill before drafting:
   - **Standalone Practice** *(default)*: Zero references to host playbooks, process gates, repo-specific governance IDs, or host personas. Portable across repositories.
   - **Coordinator / Method**: Composes standalone practices downward; practices never point back upward.
   - **Tool / Adapter**: Wraps a specific CLI, protocol, or script.
   - *Hybrid decomposition:* When auditing an existing skill that fuses a portable practice with host-specific runner or CLI rules, extract the portable practice into `SKILL.md` and move host-specific bindings into a separate tool adapter or `references/`.
   - *Strict dependency rule:* Depend on another skill **only** when a workflow step genuinely delegates to it.

2. **One Job, Plain Boundaries**
   - Keep one focused responsibility; if the `description` chains multiple jobs with "and", split the skill.
   - Frontmatter `description` states *when to trigger*, not internal steps.
   - Write `When NOT to use` in plain problem-domain language rather than naming sibling skills.

3. **Grounded Judgment (Mechanics vs. Judgment)**
   - Use cheap deterministic commands or scripts (`wc -l`, `rg`, `git`, manifest reads) to gather facts.
   - Reserve LLM prose for synthesis, critique, prioritization, and trade-offs.

4. **Adversarial Real-Artifact Dry Run**
   - Test read-only against a messy, underspecified, or edge-case real artifact (raw diff, noisy thread, or bare/ambiguous invocation) — not an already-clean pre-structured doc.
   - Capture blind spots, missing fallbacks, or clumsy output shapes exposed by reality and tighten the skill once.

5. **Context Budget & Prose Ablation**
   - Keep `SKILL.md` `<= 160` lines (`~40–80` for single-turn practices, `~80–160` for multi-step workflows); push lengthy rubrics or worked examples into `references/` only when needed.
   - *Single-source rule (no rule-echo):* State each constraint once in **Hard Boundaries** or **Workflow**; do not echo the same rule across Rationalizations, Red Flags, and Verification.
   - Delete any sentence, header, or section whose removal would not change agent behavior.

## Workflow

1. **Justify Existence (Failure Mode First)**
   Name the concrete recurring failure or decision gap. If a 1-line project rule or small script fixes it better, stop and recommend that instead.

2. **Classify Layer, Dependencies & Porting Delta**
   Assign **Standalone Practice**, **Coordinator / Method**, or **Tool / Adapter**. Define inputs, output contract, hard boundaries, and justify every external tool or skill dependency (default: `0`). When adopting or porting an external skill, audit upstream trigger flags (such as `disable-model-invocation`), strip source-harness tool or plugin names, and expand thin prompts only where concrete LLM failure modes exist.

3. **Draft Lean `SKILL.md`**
   Include only load-bearing sections:
   - Frontmatter (`name`, trigger-focused `description`)
   - **When to Use / When NOT to use**
   - **Hard Boundaries**
   - **Workflow** (ordered steps with concrete commands/checks)
   - **Output Contract** (template or required fields)
   - **Verification** *(optional)* — include only for concrete observable exit checks not already stated; omit on compact practices whose **Hard Boundaries** and **Output Contract** already define the stop condition.

4. **Adversarial Real-Artifact Dry Run**
   Execute the draft read-only against at least one messy or edge-case real target input (plus bare/ambiguous invocation when applicable). Record every gap, hallucination risk, missing fallback, or friction point, and refine the draft once.

5. **Post-Write Coupling & Ablation Audit**
   Run these checks **on the written `SKILL.md` file** before finishing:
   - Scan Standalone Practices with `rg` for leaked host-method, playbook, gate, governance, or source-harness terms (must be `0`).
   - Verify on disk that every cited relative file path, script, or skill exists; remove broken or stale upstream leftovers.
   - Test every referenced skill with: *"Does a workflow step break without it?"* Delete every reference that answers "no".
   - Check `wc -l` and audit cross-section rule-echo duplication, filler rationale, or decorative headers; ablate duplicates so each rule has one canonical home.

## Output Contract (Coupling & Ablation Audit)

When auditing an existing, ported, or newly drafted skill, report a compact table:

```markdown
### Skill Audit: `<skill-name>`

- **Layer:** `[Standalone Practice | Coordinator / Method | Tool / Adapter]`
- **Size:** `<N>` lines (`SKILL.md`)

| Check | Observation | Action |
| :--- | :--- | :--- |
| One job & trigger clarity | <pass / issue> | <keep / split / rewrite> |
| Host-workflow leakage | <0 matches / list> | <keep / remove> |
| Skill & path references | <0 / justified / dead / decorative> | <keep / remove> |
| Grounded mechanics | <commands cited / gaps> | <keep / add> |
| Real-artifact dry run | <messy/edge target tested / untested> | <done / run before ship> |
| Prose ablation & rule-echo | <line count & echoed rules> | <keep / trim lines> |
```
