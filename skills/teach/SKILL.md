---
name: teach
description: "Explains how a mechanism, state machine, or design works step by step from the ground up, building intuition and progressive mental models with layered build-up diagrams and a smallest complete answer before going deeper. Supports --browser mode to generate an interactive local HTML page with stepped SVG diagrams and a live state simulator."
---

# Teach (Progressive Mental Models & Interactive Labs)

## Overview

Help a learner build an accurate mental model of a concept, subsystem, or change without cognitive overload. `teach` sits on top of `how` (runtime mechanics) and `why` (historical forces), delivering the smallest complete explanation first and expanding only when asked.

When invoked with `--browser` (or asked for an interactive visual walkthrough), `teach` generates a single self-contained HTML lab in conversation scratch space (or an OS temp directory fallback) with stepped diagrams and an interactive simulator.

## When to Use

- The learner asks to be taught how a mechanism, protocol, or design works step by step (`teach`, `/teach`, `teach --browser`).
- The learner needs a grounded mental model rather than a file-by-file dump or formal code review.
- The learner wants an interactive browser lab (`--browser`) with progressive SVG diagrams and a live state/bounds simulator.

### When NOT to Use

- When only a raw senior-engineer architecture map or file inventory is requested; use `how`.
- When only historical commit/PR archaeology is requested; use `why`.
- When only restating a dense reply in plain words without layering; use `bro`.
- When stepping through a bounded PR or git diff section by section; use `walkthrough-me`.
- When catching up on recent session progress and waiting human decisions; use `ketchup`.

## Core Rules

1. **Read-only on the target repository.** Never modify target repository code, tests, or docs. Any `--browser` HTML artifact belongs strictly in conversation scratch space (`<appDataDir>/brain/<conversation-id>/scratch/`) when present, or an OS temp directory fallback (`$TMPDIR`), never inside the target repository.
2. **Ground on `how` and `why`, keep epistemics intact.** When explaining a subsystem or change, draw runtime mechanics from `how` and historical motivation from `why`. Preserve `why`'s confidence markers (`[Direct]`, `[Supported]`, `[Inferred]`, `[Speculative]`, `[Unknown]`) whenever citing historical intent.
3. **Default mode (chat / CLI) discipline:**
   - Open with a plain 1 to 2 sentence definition tied directly to the target case.
   - Give the smallest complete answer first; layer deeper only when the learner asks.
   - Zero quizzes, zero pacing theater ("Pause", "the tricky part", "at its core", "TL;DR"), zero walls of text, and zero em dashes.
   - For 3 or more moving parts, use **progressive build-up diagrams**: never show one giant all-at-once diagram. Redraw the Mermaid flowchart and add one piece per step so the learner watches the system assemble.
   - Default to `flowchart TD` for narrow terminal safety (~80 to 106 columns). Switch to `flowchart LR` only when the user is in a wide or browser UI.
4. **`--browser` interactive lab rules:**
   - Sanitize `<topic>` to a lowercase single-segment slug matching `[a-z0-9-]+` (rejecting or stripping path separators, `..`, and whitespace) before forming `teach-<slug>.html`.
   - Write one self-contained, zero-CDN HTML file to `<appDataDir>/brain/<conversation-id>/scratch/teach-<slug>.html` when conversation scratch space is present; otherwise fall back to an OS temp directory (`$TMPDIR/teach-<slug>.html`, never inside the target repository).
   - Escape untrusted repository or user text when building HTML, SVG, or `<script>` blocks (use DOM `textContent` for dynamic rendering, and escape HTML/script-tag delimiters in embedded data).
   - Provide stepped `←` and `→` keyboard navigation plus clickable tab/step controls.
   - Build progressive inline SVG diagrams that add one subsystem piece per step.
   - Include at least one interactive mini-simulator or inspector letting the learner toggle inputs, bounds, edge cases, or state transitions and observe the result live.
   - Extract the inline `<script>` block to a temporary `.js` file and run `node --check` on it before presenting.
   - Open the file via browser MCP (`new_page`), Linux `xdg-open`, or macOS `open`. If no browser driver or GUI display is available, complete gracefully by providing the `file://` link and stating that live browser rendering was not executed.

## Workflow

1. **Select mode and surface.** Detect `--browser` (or explicit interactive visual request) versus default chat/CLI mode. Choose `flowchart TD` for terminal/CLI surfaces or `flowchart LR` for wide/browser surfaces.
2. **Gather grounded facts.** Inspect the target code, docs, or prior `how`/`why` context read-only. Separate observed runtime behavior from historical rationale and retain `why` confidence tags (`[Direct]`, `[Supported]`, `[Inferred]`, `[Speculative]`, `[Unknown]`).
3. **If default mode (chat / CLI):**
   1. Open with a plain 1 to 2 sentence definition anchored to the target case.
   2. Present the smallest complete mental model. If 3 or more moving parts exist, assemble them step by step by redrawing a small Mermaid diagram and adding one piece per step.
   3. Stop cleanly without quizzes, pacing theater, em dashes, or walls of text. Offer deeper layers only when the learner asks.
4. **If `--browser` mode:**
   1. Design 3 to 6 ordered learning steps from simplest core loop to edge cases, plus one interactive mini-simulator/inspector covering key state transitions, bounds, or failure modes.
   2. Sanitize `<topic>` to a lowercase single-segment slug matching `[a-z0-9-]+` (rejecting or stripping path separators, `..`, and whitespace). Write one self-contained HTML/CSS/JS file (zero external scripts, fonts, or CDNs), escaping untrusted repository or user text via `textContent` or HTML/script-tag escaping, to `<appDataDir>/brain/<conversation-id>/scratch/teach-<slug>.html` when present, or `$TMPDIR/teach-<slug>.html` otherwise (never inside the target repository), with `←`/`→` keyboard stepping, tab buttons, and progressive inline SVGs.
   3. Extract the inline `<script>` block to a temporary `.js` file, run `node --check` on it to validate JS syntax, and delete the temporary `.js` file afterward.
   4. Open the local file URL via browser MCP (`new_page`), Linux `xdg-open`, or macOS `open` and confirm it renders cleanly without console errors. If no browser driver or GUI display is available, complete gracefully without failing.
   5. Reply concisely with the clickable `file://` link to the lab HTML file, a 1 to 2 sentence summary of what the lab lets the learner explore, and a clear note if live browser rendering was not executed.
