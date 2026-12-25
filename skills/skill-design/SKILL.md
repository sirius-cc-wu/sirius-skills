---
name: skill-design
description: "Designs, drafts, stress-tests, and audits reusable AI agent skills (SKILL.md) with strict dependency direction, real-artifact dry-run validation, and prose ablation. Use when creating a new skill, refactoring a bloated or coupled skill, or checking whether a workflow warrants a skill."
---

# Skill Design

Design high-signal, portable agent skills (`SKILL.md`) that reliably change agent decisions without coupling standalone practices to host workflows or bloating the context window.

## When to Use

- Creating a new reusable agent skill.
- Auditing or refactoring an existing `SKILL.md` for bloat, vagueness, or workflow coupling.
- Deciding whether a recurring problem warrants a skill instead of a repo rule or script.

**When NOT to use:**

- One-off task prompts that will not recur.
- Single-line project conventions that belong directly in repo rules.
- Purely deterministic checks or transforms better implemented as a script or linter.

## Hard Boundaries

- **Do not create unnecessary skills:** Stop if a one-line convention or deterministic script solves the problem more reliably.
- **No upward or decorative coupling:** Never leak host-workflow terms into a Standalone Practice, and never add "related skills" lists for decoration.
- **Do not ship untested theory:** Every new or substantially revised skill must run read-only against at least one real artifact before finishing.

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

4. **Real-Artifact Dry Run**
   - Run the draft read-only on at least one real PR, spec, or codebase module.
   - Capture blind spots, missing heuristics, or clumsy output shapes exposed by reality and tighten the skill once.

5. **Context Budget & Prose Ablation**
   - Target `~80–160` lines for `SKILL.md`; push lengthy rubrics or worked examples into `references/` only when needed.
   - *Single-source rule (no rule-echo):* State each constraint once in **Hard Boundaries** or **Workflow**; do not echo the same rule across Rationalizations, Red Flags, and Verification.
   - Delete any sentence, header, or section whose removal would not change agent behavior.

## Workflow

1. **Justify Existence (Failure Mode First)**
   Name the concrete recurring failure or decision gap. If a 1-line project rule or small script fixes it better, stop and recommend that instead.

2. **Classify Layer & Dependencies**
   Assign **Standalone Practice**, **Coordinator / Method**, or **Tool / Adapter**. Define inputs, output contract, hard boundaries, and justify every external tool or skill dependency (default: `0`).

3. **Draft Lean `SKILL.md`**
   Include only load-bearing sections:
   - Frontmatter (`name`, trigger-focused `description`)
   - **When to Use / When NOT to use**
   - **Hard Boundaries**
   - **Workflow** (ordered steps with concrete commands/checks)
   - **Output Contract** (template or required fields)
   - **Verification** (concrete checklist)

4. **Real-Artifact Dry Run**
   Execute the draft read-only against one real target artifact. Record every gap, hallucination risk, or friction point, and refine the draft once.

5. **Coupling & Ablation Audit**
   - Scan Standalone Practices for leaked host-method, playbook, gate, or governance terms (must be `0`).
   - Verify on disk that every cited relative file path, script, or skill actually exists; remove broken or stale upstream leftovers.
   - Test every referenced skill with: *"Does a workflow step break without it?"* Delete every reference that answers "no".
   - Check `wc -l` and ablate rule-echo duplication across sections, filler rationale, or decorative headers.

## Output Contract (Coupling & Ablation Audit)

When auditing an existing or newly drafted skill, report a compact table:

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
| Real-artifact dry run | <target tested / untested> | <done / run before ship> |
| Prose ablation & rule-echo | <line count & echoed rules> | <keep / trim lines> |
```

## Verification

- [ ] Concrete recurring failure mode documented (not a one-off prompt or deterministic script job).
- [ ] Layer classified (`Standalone Practice` / `Coordinator` / `Tool Adapter`) and justified.
- [ ] Zero upward references to host playbooks, gates, governance IDs, or personas in Standalone Practices.
- [ ] Every external tool or skill dependency is required by a workflow step (zero decorative cross-links).
- [ ] Every cited file path, script, or skill was verified to exist on disk (zero dead links).
- [ ] Deterministic facts rely on commands/scripts rather than abstract guessing.
- [ ] Read-only dry run completed against at least one real target artifact.
- [ ] `SKILL.md` is concise (`~80–160` lines) with filler and cross-section rule-echo duplication ablated.
