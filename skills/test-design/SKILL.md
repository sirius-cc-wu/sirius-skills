---
name: test-design
description: Design and refactor automated test suites to eliminate setup/framing boilerplate, mock proliferation, tautological constant checks, and fragile synchronization while preserving Pure Production API invariants. Use during Stage 4 execution planning, Builder TDD implementation, Gate 2 review of bloated test diffs, or behavior-preserving test cleanup.
---

# Test Design & Hygiene

## Overview

Automated tests must prove every contractual rule without turning into an unreadable wall of framing and setup ceremony. Grounded in Gerard Meszaros (*xUnit Test Patterns*), Nat Pryce (*Test Data Builders*), Martin Fowler (*Refactoring*), Steve Freeman & Nat Pryce (*Growing Object-Oriented Software, Guided by Tests*), and Titus Winters et al. (*Software Engineering at Google*), this skill enforces one core discipline:

> **Declarative *What*, Factored *How***: Each test case expresses observable *Given–When–Then* behavior; test drivers, data builders, and configurable fakes own transport framing, codec wiring, and fixture setup.

Raw test-to-production line ratio is **not** a quota or defect by itself—stateful concurrent protocols legitimately require high scenario coverage. **Repeated setup, framing, and stub boilerplate** across tests is the defect.

---

## When to Use

- **Stage 4 Execution Planning**: Defining shared test fixture boundaries before dispatching a Builder to write many protocol or state-machine tests.
- **Builder TDD Implementation**: Adding new unit or integration tests without copy-pasting existing 50+ line test blocks or adding tautological constant checks.
- **Gate 2 Code Qualification**: Evaluating whether a large test diff stems from genuine rule coverage or unfactored boilerplate.
- **Behavior-Preserving Test Suite Cleanup**: Refactoring an overgrown test file into shared drivers, builders, and focused submodules. Run test-suite cleanup in its own PR with production `src/` untouched so unchanged production code validates the refactored tests.

### When NOT to Use / Related Owners

- **Runtime E2E / UI / Device Harnesses**: Route to [`create-verification-harness`](../create-verification-harness/SKILL.md).
- **Production Dependency Injection Seams**: Route to [`api-and-interface-design`](../api-and-interface-design/SKILL.md).
- **Discovering Rules & Examples**: Route to `example-mapping` and `gherkin-formulation` when installed.
- **Production Code Smells**: Route to [`code-smell`](../code-smell/SKILL.md) (and [`behavior-preserving-refactoring`](../behavior-preserving-refactoring/SKILL.md) when executing behavior-preserving refactors).

---

## The 9 Core Test Design Rules (`T1`–`T9`)

### `T1` — Rule of Three for Test Drivers & Fixtures
Once **3 or more tests** repeat the same harness setup, duplex/socket wiring, frame encoding/decoding, or teardown sequence, extract a cohesive **Protocol Test Driver / Fixture** (e.g., `TestClient`, `TestConnectionFixture`) before adding test #4. Never copy-paste a 50+ line test merely to vary one input or assertion.

### `T2` — Test Data Builders over Inline Struct Literals
Replace repeated multi-field config maps, entity tables, and request constructors with fluent **Test Data Builders** (e.g., `RoutingTableBuilder`, `RequestBuilder`). Defaults belong inside the builder so each test sets **only** the fields that differentiate its scenario.

### `T3` — Single Configurable Test Double over Stub Proliferation
Do not define a new trait/interface implementation struct for every failure mode (`BlockingHandler`, `HangingHandler`, `PanicOnDiagHandler`, `PanicOnCloseHandler`). Build **one** configurable test double (e.g., `ConfigurableHandler::new().hold_teardown(rx)`, `.panic_on_diag()`) driven by barriers, channels, or closures.

### `T4` — Parameterized & Table-Driven Matrix Cases
Factor repetitive state-transition, error-code, and precedence matrices into a shared `run_*_case(...)` helper, parameterized macro/`rstest`, or compact table loop so each variant reads in **~5–15 lines** while retaining clear failure context.

### `T5` — Deterministic Synchronization over Sleeps & Scheduler Guesses
Use virtual/paused clocks (e.g., `tokio::time::pause()`) for timers and timeouts, and explicit channels/barriers (`Notify`, `oneshot`, `watch`) for async handoffs. Never rely on wall-clock `sleep` or repeated `yield_now()` guesses to synchronize background cleanup.

### `T6` — Decompose Large Test Files & Preserve Pure Production API
When a test file exceeds **~600–800 lines** or mixes fixture infrastructure with many test scenarios, split it into a submodule directory (`tests/{mod.rs, <concern>.rs}`), keeping shared drivers/builders/fakes in `mod.rs` and individual test bodies concise (target **≤35–45 lines** of Arrange–Act–Assert). Keep **100%** of test drivers, builders, and fakes inside `#[cfg(test)]` / `tests/`—never leak test hooks or `#[cfg(test)]` branches into production `src/`.

### `T7` — Behavioral Signal over Tautological & Constant-Literal Tests
Never write runtime unit tests that merely assert a literal `const` equals itself (e.g., `assert_eq!(T_TIMEOUT, Duration::from_millis(2000))`) or verify only mock call plumbing without observable behavior. Prove constants through live behavioral tests that exercise the timeout or limit at runtime; if a contracted constant value must be pinned against accidental edits, use a 1-line compile-time assertion (e.g., `const _: () = assert!(...);`) instead of a multi-line runtime test.

### `T8` — Enduring Domain Names over Delivery & Process Labels
Name test files, modules, fixtures, and test functions after the enduring domain concept or observable behavior they verify (e.g., `arrays.rs`, `loaded_array_and_clamp_pages_are_wx_compliant`, `nanast_array_and_clamp_invoke_zero_allocations`), never after ephemeral delivery or process labels (`slice_*`, `phase_*`, `sprint_*`, `task_*`, `finding_*`, `pr_*`, `issue_*`, or bare `r1`/`scenario_12` without a domain subject). Keep specification rule IDs, issue numbers, and review finding references in concise comments (e.g., `// REQ-NANAST-IR R8`) or qualification reports rather than permanent file or symbol names.

### `T9` — Public-API Behavior & "Listen to the Tests"
Verify observable behavior through public APIs and stable boundaries rather than interaction-checking internal collaborators (change-detector mocks break on behavior-preserving refactors). **Listen to the tests:** when a test still requires elaborate mocks, deep setup chains, or awkward wiring after extracting a driver (`T1`–`T3`), treat that friction as a production design smell (excess dependencies or a missing boundary) and improve the production seam rather than normalizing bloated tests.

---

## Test Smell Diagnostic Table

| Observable Symptom | Smell (Meszaros / Fowler) | Canonical Remedy |
| :--- | :--- | :--- |
| 15–25 lines of socket/codec/request ceremony repeated in ≥3 tests | *Test Code Duplication* / *Obscure Test* | Extract a **Protocol Test Driver** (`TestClient`, `TestFixture`) (`T1`). |
| Multi-line nested struct/map literals copy-pasted across tests | *Hard-Coded Test Data* / *Data Clump* | Extract a fluent **Test Data Builder** overriding only scenario-specific fields (`T2`). |
| ≥3 single-purpose mock/stub structs implementing the same trait | *Test Double Proliferation* | Collapse into one **Configurable Fake** with hook/barrier methods (`T3`). |
| Near-identical tests differing only by input variant & expected code | *Copy-Paste Matrix* | Extract `run_*_case(...)` or parameterized table tests (`T4`). |
| Wall-clock `sleep` or `yield_now()` guarding async teardown/state | *Erratic Test* / *Fragile Timing* | Use virtual time (`pause()`) + explicit `Notify`/`oneshot` barriers (`T5`). |
| Single `tests.rs` file >800 lines or single test body >50 lines | *Long Test* / *Test God File* | Split into `tests/{mod.rs, <concern>.rs}` and move ceremony into `mod.rs` (`T6`). |
| `#[test]` asserting `const == literal` with zero runtime logic | *Tautological / Constant-Literal Test* | Verify through live behavioral tests, or pin with a 1-line compile-time `const` assert (`T7`). |
| Test file, module, or function named after delivery milestone or review item (`slice_1a.rs`, `test_finding_2`, `test_pr_12`) | *Milestone / Process-Artifact Name* | Rename after the enduring domain concept or observable behavior; record spec/issue IDs in comments (`T8`). |
| Tautological checks, mock-only assertions, or `#[cfg(test)]` in `src/` | *Vacuous Test* / *Test Logic in Production* | Assert observable domain outcomes; move hooks behind pure DI seams (`spec-qualification`). |
| Elaborate mocks or fragile interaction checks breaking on pure refactors | *Change-Detector Mock* / *Awkward Setup Friction* | Assert public-API behavior and listen to setup friction to simplify the production seam (`T9`). |

---

## Builder Dispatch Constraint Block

Execution coordinators may embed this block directly in Builder task briefs whenever a task adds or modifies substantial unit or integration tests:

```markdown
### Test Design & Hygiene Constraints (Builder Stage 4)
- **Declarative What, Factored How**: Do NOT copy-paste 50+ line tests to add new cases. Once >=3 tests share setup, framing, or teardown steps, extract a local Test Driver / Fixture in the test module (`tests/` or `#[cfg(test)]`).
- **One Configurable Fake**: Do NOT create separate mock/stub structs per failure mode; extend a single configurable test double with barriers/flags/closures.
- **Builders & Parameterization**: Use Test Data Builders for verbose configs/tables and shared `run_*_case(...)` helpers or table loops for matrix variants.
- **Deterministic Async**: Use paused/virtual clocks and explicit `Notify`/`oneshot` barriers; never introduce wall-clock sleeps or `yield_now()` polling guesses.
- **Modular Test Files & Pure Prod API**: Split test files past ~600–800 lines into `tests/{mod.rs, <concern>.rs}`; keep 100% of test utilities out of production `src/`.
- **No Tautological Constant Tests**: Never write runtime unit tests asserting a literal `const` equals itself; verify constants through live behavioral tests (or a 1-line compile-time `const` assert if a contracted constant must be pinned).
- **Enduring Domain Names (`T8`)**: Name test files, modules, and test functions after observable behavior or domain concepts — never after ephemeral delivery labels (`slice_*`, `phase_*`, `task_*`, `finding_*`, `pr_*`, `issue_*`). Put spec/rule/issue references in doc comments above the test.
```

---

## Gate 2 Review Calibration

Apply proportional judgment during `code-review-and-quality` and `spec-qualification`:

- **Blocking (`Critical` / `Required`)**:
  - Missing specification rule coverage, vacuous/tautological assertions, or assertions proving only mock mechanics (`spec-qualification`).
  - Test hooks, backdoors, or `#[cfg(test)]` runtime switches inside production `src/`.
  - Flaky wall-clock `sleep` dependencies where deterministic virtual time or barriers apply.
- **Structural (`Required` on newly added test suites)**:
  - Adding **≥3 copy-pasted 50+ line tests** or **≥3 new single-purpose trait stubs** in the same PR without factoring a shared Test Driver / Configurable Fake.
  - Naming newly created test files, modules, or test functions after ephemeral delivery or process labels (`slice_*`, `phase_*`, `task_*`, `finding_*`, `pr_*`, `issue_*`) instead of enduring domain behavior (`T8`).
- **Non-Blocking (`Nit` / `Optional` — defer to cleanup or `T7`/`T8`)**:
  - Tautological runtime unit tests comparing literal constants (`const == literal`); suggest replacing with behavioral coverage or a 1-line compile-time `const` assert (`T7`).
  - Pre-existing oversized or milestone-named test files or legacy duplication untouched by the PR's new tests; record as a follow-up cleanup candidate rather than blocking an otherwise verified deliverable.
