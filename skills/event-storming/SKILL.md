---
name: event-storming
description: Discover asynchronous, concurrent, and multi-actor domain behavior by mapping chronological Domain Events, Commands, Actors, Policies, Read Models, and Hotspots. Use when sequential SSD flows break down across async workflows, supervision lifecycles, or multi-ECU/protocol interactions before writing rules or architecture.
---

# Event Storming

## When to Use

| Technique | Primary Dimension | Best Suited For |
| :--- | :--- | :--- |
| **`event-storming`** | **Concurrent Events & Policies** | Async workflows, supervision lifecycles, multi-actor or multi-ECU/protocol interactions. |
| **`system-behavior`** | **Actor Boundaries & Lifecycles** | Sequential SSD flows across actors and black-box state lifecycle diagrams. |
| **`example-mapping`** | **Rules & Constraints** | Dense business rules, boundary limits, and concrete acceptance examples (`R1..Rn`, `E1..En`). |

## Core Building Blocks

- **Domain Event (past tense):** An observable fact that happened (e.g., `SessionCancelled`, `WatchdogExpired`).
- **Command:** An intent or request issued to the system (e.g., `CancelSession`, `SubmitUpdate`).
- **Actor / External System:** Person, external CLI, peer ECU, or clock initiating a Command or receiving an Event.
- **Policy:** Reactive automation rule formatted as `Whenever <Event>, then <Command>`.
- **Read Model / View:** Observable projection or status needed by an Actor or Policy to act.
- **Hotspot:** Unresolved ambiguity, race condition, late/out-of-order arrival, or ownership conflict.

## Discovery Workflow

1. **Anchor scope and actors:** Name the capability boundary and all participating Actors and External Systems.
2. **Lay out Domain Events chronologically:** Place past-tense events left-to-right, branching parallel tracks for concurrent, failure, timeout, and late-output timelines.
3. **Attach Commands, Actors, Policies, and Read Models:** Connect each Command to its Actor/External System, state reactive Policies (`Whenever <Event>, then <Command>`), and note required Read Models.
4. **Mark Hotspots explicitly:** Flag races, duplicate events, out-of-order or late arrivals, and split ownership as Hotspots instead of guessing resolutions silently.
5. **Keep strictly black-box:** Express everything in observable domain and protocol terms—zero internal structs, threads, locks, or DB tables.

## Structured Markdown Output & Downstream Handoff

Render the timeline in clean ASCII art, followed by an Event–Command–Policy table and a Hotspots list:

```text
[Actor] --(Command)--> [System] ==> (EventA) --[Whenever EventA, then CmdB]--> (EventB)
                                      \--[concurrent / late]--> (LateEvent)  [Hotspot: race?]
```

| Time / Track | Actor / System | Command / Trigger | Domain Event (Past Tense) | Policy / Read Model |
| :--- | :--- | :--- | :--- | :--- |

- **Hotspots:** List each conflict, race, or open question with its affected events.
- **Downstream Handoff:**
  - `model-discovery`: Align new or overloaded terms in `docs/glossary.md` / `docs/glossary/<context>.md`.
  - `system-behavior`: Derive external SSDs, contracts, and black-box state lifecycles.
  - `example-mapping`: Turn Policies and Hotspot resolutions into testable `R1..Rn` and `E1..En` rules.
  - `architecture`: Translate concurrency boundaries and Hotspot races into internal fencing/port seams.

## Check the Result

- Every Domain Event is named in the past tense and ordered along a visible timeline.
- Zero Hotspots were silently guessed away; every Hotspot maps to an open question or explicit rule.
- Zero internal implementation details (classes, threads, mutexes, storage schemas) leak into the map.

Inspired by Alberto Brandolini's Event Storming, adapted for spec-driven requirements discovery.
