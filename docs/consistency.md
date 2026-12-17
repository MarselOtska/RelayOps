# ADR 001 — Commit the demo order and confirmation together

A visitor owns one short-lived fixture. The session row contains the serialized case, version, operation keys, audit and pending replay. POST acquires a row lock before checking the idempotency key and expected version. An identical retry returns the current case. Reusing the key with a different input conflicts. Reset invalidates earlier keys and advances the version.

The dispatcher selects a queued row with FOR UPDATE SKIP LOCKED. It inserts the order under a primary key of visitor and business key. A conflict counts as a delivery and adds a duplicate suppression entry. The transaction commits the order and confirmation together. A process crash before commit leaves the work queued. The half-second poll is intended for local demos with low traffic.

An in-memory queue would lose pending work on restart. A remote ERP would require a durable outbox, provider-side idempotency, bounded retries and reconciliation after ambiguous responses. The local transaction cannot guarantee exactly-once transport across services.

## HTTP examples

GET /api/v1/failures/ORD-1842 initializes the fixture and returns its version. Send the session cookie, Content-Type application/json, X-Relay demo and a fresh UUID in Idempotency-Key on each new POST. Append /restore, /replays, /duplicate or /reset to the case URL. Use the latest version in the body.

```json
{"expectedVersion":1,"reason":"Mock ERP is healthy"}
```

Replay accepts 3–160 trimmed characters and returns 202 with a replay ID and case URL. Read the case until it leaves queued. A stale version returns 409. An invalid transition returns 422. Reload after session expiry.
