# RelayOps

**Recover a failed order. Deliver the event twice. Verify that only one order exists.**

A full-stack engineering portfolio project by [Marsel Otska](https://github.com/MarselOtska) · React 19 · TypeScript · .NET 10 · PostgreSQL

[Run locally](#run-locally) · [Recovery walkthrough](#recovery-walkthrough) · [Architecture](#architecture) · [API guide](docs/api.md) · [Security](SECURITY.md)

![RelayOps landing page with an exploded view of the queue, replay engine and ERP adapter above a failed event timeline](docs/images/overview.png)

## Recovery walkthrough

An order request times out. Did the ERP receive it? An operator needs a safe way to retry and evidence that the retry didn’t create a second order.

RelayOps starts with **ORD-1842** in quarantine after three simulated timeouts. The demo uses a local mock ERP, so you can repeat the incident without touching a real order.

| Action | What to verify |
| --- | --- |
| Choose **Try the demo** | The timeline retains all three failures. The ERP is offline. |
| Select **Restore ERP** | The ERP comes online. The order stays on hold. |
| Select **Preview replay**, enter a reason and confirm | The worker processes the queued event. The audit log records your reason. |
| Select **Deliver again** | The delivery count reaches two. The ERP order count stays at one. |
| Select **Reset demo** | Only your session returns to the original incident. |

![Recovered order with two deliveries, one ERP order and an audit log showing duplicate suppression](docs/images/recovery.png)

## Architecture

```mermaid
flowchart LR
    UI[React workspace] -->|Same-origin HTTP| API[.NET Minimal API]
    API -->|Validate version and claim case| S[(PostgreSQL sessions)]
    W[Hosted worker] -->|Lock queued case| S
    W -->|Insert unique order key| O[(Mock ERP orders)]
    W -->|Confirm and append audit| S
```

The API and worker run in one process. PostgreSQL holds the pending work, so a process restart can resume a queued replay. The order insert and case confirmation commit in one transaction.

| Failure mode | Protection | Where to inspect |
| --- | --- | --- |
| A browser retries an accepted request | A per-session idempotency key identifies the original operation. | [HTTP handler](apps/api/Program.cs) |
| Two operators submit the same version | A row lock serializes the requests. The stale version receives HTTP 409. | [Concurrency test](apps/web/concurrency.mjs) |
| The same event arrives twice | A composite primary key permits one order per visitor and business key. | [Consistency decision](docs/consistency.md) |
| Someone replays while the ERP is offline | The domain rejects the transition before dispatch. | [Case rules](apps/api/Case.cs) |

**Where the guarantee ends.** The mock ERP shares the database transaction. A remote ERP could accept an order and lose the response. That integration would need provider-side idempotency and reconciliation before a retry could be considered safe.

## Run locally

Install Node.js 24, pnpm 12.9.1, the .NET 10 SDK and PostgreSQL. Start PostgreSQL and use a role that can create tables in a dedicated demo database.

```sh
git clone https://github.com/MarselOtska/RelayOps.git
cd RelayOps
createdb relayops_demo
pnpm --dir apps/web install --frozen-lockfile
pnpm --dir apps/web build
dotnet restore apps/api --locked-mode
dotnet run --project apps/api --no-launch-profile --urls http://localhost:5189
```

Open [localhost:5189](http://localhost:5189). The API serves the compiled UI. Rebuild the web app after editing the frontend.

The default connection uses your OS username and the PostgreSQL socket in `/tmp`. For another host, set `RELAY_DB` to an Npgsql connection string in your shell before starting the API. Create the database only once. The API initializes its tables on startup.

## Verify the behavior

Keep the server running and use a second terminal at the repository root. The browser test requires Google Chrome.

```sh
node apps/web/smoke.mjs
node apps/web/concurrency.mjs
```

The [browser test](apps/web/smoke.mjs) checks the recovery path, keyboard dismissal, visitor isolation, reset and horizontal overflow at desktop and mobile widths. The [concurrency test](apps/web/concurrency.mjs) checks an invalid transition, a retried request and competing replay submissions.

## Project scope

This is a local, single-case sandbox with simulated UTC timestamps. It has no live cloud queue, external ERP connection or production identity provider. See the [security notes](SECURITY.md) before considering a hosted deployment.

## Author

**[Marsel Otska](https://github.com/MarselOtska)** · [More projects](https://github.com/MarselOtska?tab=repositories)

## Collaboration

Interested in working together or discussing RelayOps? Email [Marsel Otska](mailto:marselotska@gmail.com) at **marselotska@gmail.com** for project ideas, engineering roles or collaboration.

For reproducible bugs and feature requests, [open an issue](https://github.com/MarselOtska/RelayOps/issues/new). Please report security concerns [privately](https://github.com/MarselOtska/RelayOps/security/advisories/new).
