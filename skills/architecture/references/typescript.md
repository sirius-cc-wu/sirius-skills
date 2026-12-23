# TypeScript Notation in Architecture Documents

When documenting TypeScript subsystems in `docs/architecture/`, apply **"Functional Core, Imperative Shell"**: `readonly` data schemas, discriminated unions, pure domain signatures, and narrow I/O boundaries define the architecture without duplicating `src/`. Apply this three-tier rule so architecture documents stay precise for reviewers.

## Three-Tier Inclusion Rule

| Tier | What to Include | Rationale | Policy |
| :--- | :--- | :--- | :--- |
| **1. Readonly Schemas, Pure Signatures & Coherent Ports** | `readonly` data schemas, config/state records, and discriminated unions (e.g. `HostDetectionResult`), pure domain function signatures taking plain data (`detectHost(snapshot: HostEvidenceSnapshot): HostDetectionResult`), and `interface` ports **only** for multi-implementation polymorphism (e.g. multi-CLI drivers) or coherent stateful I/O / locking boundaries (e.g. atomic session store) | Plain data and pure signatures express the functional core unambiguously; restricting `interface` ports to genuine polymorphism or stateful shells prevents Java-style wrapper bloat | **Always include** |
| **2. Body-Less State Unions & Callback Probes (~15–40 lines)** | Compact body-less state-machine or error unions and single-callback function types (`export type AliasVerifier = (...) => Promise<...>`) for isolated async I/O probes instead of 1-method `*Port` interfaces | Expresses state transitions, failure variants, and narrow async dependencies directly without inventing single-method port wrappers | **Include selectively** (types & signatures only) |
| **3. Verbatim Bodies, 1-Method `*Port`s & Class Boilerplate** | Verbatim function/method bodies, OOP class boilerplate for stateless logic, 1-method `*Port` interfaces wrapping plain data snapshots, thin filesystem fakes where pure parse/transform functions + real `mkdtemp` tests suffice, or private field dumps | High drift cost on internal refactors; encourages speculative abstractions and clutters design reviews | **Never include** (use tables or diagrams instead) |

## Keep vs. Avoid

### Keep (Tier 1 & Tier 2 — data union, pure signature, callback probe, and coherent port)

```ts
export interface HostEvidenceSnapshot {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly detectedBinaries: readonly string[];
}

export type HostDetectionResult =
  | { readonly kind: "detected"; readonly host: "copilot" | "codex"; readonly source: "env" | "binary" }
  | { readonly kind: "ambiguous"; readonly candidates: readonly string[] }
  | { readonly kind: "none" };

export function detectHost(snapshot: HostEvidenceSnapshot): HostDetectionResult;

export type AliasVerifier = (alias: string, cwd: string) => Promise<boolean>;

export interface SessionStore {
  acquireLock(sessionId: string): Promise<SessionLock>;
  commitSnapshot(lock: SessionLock, state: SessionState): Promise<void>;
  releaseLock(lock: SessionLock): Promise<void>;
}
```

### Avoid — Anti-Pattern (Tier 3 — 1-method `*Port` wrapper, stateless class, and pasted body)

```ts
// Anti-pattern: do NOT wrap plain snapshots in 1-method *Port interfaces or paste bodies
export interface HostEvidencePort {
  read(): HostEvidenceSnapshot;
}

export class HostDetectorService {
  constructor(private readonly evidencePort: HostEvidencePort) {}

  detect(): HostDetectionResult {
    const snapshot = this.evidencePort.read();
    if (snapshot.env.COPILOT_CLI) {
      return { kind: "detected", host: "copilot", source: "env" };
    }
    return { kind: "none" };
  }
}
```

Express branching rules and orchestration flows in a **decision table, state table, or sequence diagram**, while keeping only pure signatures, data unions, callback types, and coherent stateful/polymorphic ports above.

## Verification Checklist

- [ ] Functional core boundaries use `readonly` schemas, discriminated unions, and pure domain signatures taking plain data rather than stateless OOP classes.
- [ ] Every `interface` port represents multi-implementation polymorphism or a coherent stateful I/O / locking boundary; isolated async I/O probes use callback function types instead of 1-method `*Port` interfaces.
- [ ] Internal TypeScript blocks are body-less (~15–40 lines) and model only architectural state, error, or I/O contracts.
- [ ] Zero verbatim function/method bodies, thin filesystem fake specifications, or private field dumps appear in `docs/architecture/`.
