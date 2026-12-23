# Rust Notation in Architecture Documents

When documenting Rust subsystems in `docs/architecture/`, Rust's type system often *is* the architectural boundary (ownership transfer, typestate transitions, actor message contracts, async traits). Apply this three-tier rule so architecture documents stay precise for reviewers without duplicating `src/`.

## Three-Tier Inclusion Rule

| Tier | What to Include | Rationale | Policy |
| :--- | :--- | :--- | :--- |
| **1. Public Port Traits & Boundary Types** | `pub trait` seams (`#[async_trait]`, `Send + Sync + 'static`, `Result<T, E>`) **only** for multi-implementation polymorphism or I/O/test-isolation boundaries, plus free pure functions and public request/response/error boundary types | Public contracts are small, change rarely, and signature bounds cannot be captured unambiguously in prose; keeping pure domain logic as free functions prevents single-impl stateless trait bloat | **Always include** |
| **2. Body-Less Type & Protocol Skeletons (~15–40 lines)** | Consuming typestate transitions (`self -> Result<NextState, Finalize>`), actor message enums, typed handle signatures, RAII guard / `Drop` contracts | Expresses compile-time state machines, channel topology (`mpsc` vs `oneshot`), and teardown guarantees directly | **Include selectively** (signatures & variants only) |
| **3. Verbatim `impl` Bodies & Private Dumps** | Full method implementations, `match` arms, loops, `#[derive(...)]` noise, or non-invariant private struct fields | High drift cost on internal refactors; duplicates `src/` and clutters design reviews | **Never include** (use tables or diagrams instead) |

## Keep vs. Avoid

### Keep (Tier 1 & Tier 2 — concise port + body-less typestate/actor signatures)

```rust
#[async_trait]
pub trait DoipRequestHandler: Send + Sync + 'static {
    async fn handle_diagnostic_message(
        &self,
        source_address: u16,
        target_address: u16,
        payload: &[u8],
    ) -> Result<Vec<u8>, DoipHandlerError>;

    async fn on_session_closed(&self, source_address: Option<u16>) {
        let _ = source_address;
    }
}

pub(crate) enum SocketHandlerMsg {
    AcquirePermit { client_addr: SocketAddr, reply_to: oneshot::Sender<Result<SessionPermit, ActivationError>> },
    RegisterSource { session_id: SessionId, source_address: u16, activation_type: ActivationType, reply_to: oneshot::Sender<Result<RegistrationOutcome, ActivationError>> },
    SessionClosed { session_id: SessionId },
}

impl<T> Connection<Initialized, T> {
    pub(crate) async fn handle_routing_activation(
        self,
        request: RoutingActivationRequest,
        socket_handler: &SocketHandlerHandle,
    ) -> Result<Connection<Registered, T>, Connection<Finalize, T>>;
}
```

### Avoid (Tier 3 — verbatim `impl` bodies and private field dumps)

```rust
// Do NOT paste method bodies, match arms, or internal fields from src/
impl<T> Connection<Initialized, T> {
    pub(crate) async fn handle_routing_activation(...) -> Result<...> {
        match socket_handler.register_source(...).await {
            Ok(RegistrationOutcome::Approved) => { /* 40 lines of framing & error handling */ }
            Ok(RegistrationOutcome::DeniedUnknownSource) => { /* ... */ }
            // ...
        }
    }
}
```

Express the control flow and branching rules of `handle_routing_activation` in a **state table, sequence diagram, or state diagram**, while keeping only the consuming signature above.

## Verification Checklist

- [ ] Every public port trait and boundary type used across crates/modules shows its exact signature bounds (`Send`, `Sync`, `async`, `Result`).
- [ ] `pub trait` ports are reserved for genuine polymorphism or I/O/test-isolation boundaries; pure domain logic uses free functions and data types rather than single-impl stateless traits.
- [ ] Any internal Rust block is body-less (~15–40 lines) and included only because Rust types/ownership/channels encode an architectural invariant.
- [ ] Zero verbatim `impl` method bodies or non-invariant private field dumps appear in `docs/architecture/`.
