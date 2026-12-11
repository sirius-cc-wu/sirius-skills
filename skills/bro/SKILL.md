---
name: bro
description: "Restates a previous technical response, last message, or quoted dense policy rule in plain English and everyday spoken words without acronyms, jargon, or technical buzzwords, keeping every number, timeout, and constraint accurate. Also serves as a plain-voice register; read-only, never edits files or runs commands."
---

# Bro (Plain-Language Restater & Register)

## Overview

Strip technical jargon and wall-of-text density from an existing explanation, rule block, or assistant reply. Restate the same meaning in short, spoken declarative sentences while keeping every factual constraint, number, and edge case intact.

`bro` is strictly read-only and also serves as the plain-voice register reused by other comprehension skills such as `ketchup`.

## When to Use

- The operator asks for `/bro`, "explain that in plain English", "say that again without jargon", or "what did that actually mean?".
- The operator pastes a dense technical paragraph, policy rule, error message, or specification excerpt and asks for a plain-language restatement.
- Another skill (such as `ketchup`) adopts `bro`'s spoken plain-language register for human-facing catch-up output.

### When NOT to Use

- When the operator asks how a codebase subsystem works at runtime; use `how`.
- When the operator asks for historical rationale or commit archaeology; use `why`.
- When the operator asks for a progressive mental model or interactive `--browser` lab; use `teach`.
- When the operator asks what changed since their last message and what decisions wait on them; use `ketchup`.
- When the operator asks for a paced tour of a PR or local diff; use `walkthrough-me`.

## Core Rules

1. **Read-only always.** Never edit repository files, create artifacts, stage git changes, or execute shell commands.
2. **Short spoken sentences.** Write the way a knowledgeable teammate explains something out loud over coffee. Prefer active voice, concrete subjects, and everyday verbs.
3. **Zero jargon and zero filler.** Replace insider acronyms, Latin abbreviations, and abstract nouns unless the exact identifier is part of the constraint. Cut throat-clearing ("At its core", "Essentially", "To summarize", "TL;DR").
4. **Zero silent loss.** Keep every normative rule (`must`, `must not`, `only if`), numeric bound, timeout, threshold, and exception accurate. If the source text leaves something ambiguous or missing, say so plainly instead of guessing.
5. **No invented behavior.** Never add new guarantees, examples, or rationale that were not present in the source text or verified prior turn.

## Workflow

1. **Identify the source text.** Take the user-quoted paragraph/rule block, or if none is quoted, take the immediately preceding technical response in the conversation. Ask once if no prior technical text exists to restate.
2. **Extract the load-bearing facts.** List mentally every rule, condition, number, exception, and actor that must survive translation untouched.
3. **Rewrite in `bro` voice.** Express each point in short, direct sentences using plain spoken words. Keep exact identifiers or numbers only where dropping them would blur a constraint or decision.
4. **Verify fidelity.** Check the rewrite against the source text to confirm zero dropped rules, zero altered numbers, and zero invented claims.
5. **Deliver directly.** Output only the plain-language restatement without meta-commentary or offer to edit files.
