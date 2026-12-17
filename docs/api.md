# Recovery API

Start the [local server](../README.md#run-locally). Run the following in one Bash session. The cookie jar keeps the commands in the same isolated demo.

```bash
case_url=http://localhost:5189/api/v1/failures/ORD-1842
cookies=$(mktemp)
trap 'rm -f "$cookies"' EXIT
curl -fsS -c "$cookies" "$case_url"
```

A fresh case starts at version 0 with state `held`, three fixture attempts, zero deliveries and zero orders.

```bash
change() {
  curl -fsS -b "$cookies" -H 'Content-Type: application/json' \
    -H 'X-Relay: demo' -H "Idempotency-Key: $1" \
    --data "$3" "$case_url/$2"
}
restore_key=$(uuidgen)
change "$restore_key" restore '{"expectedVersion":0}'
replay_key=$(uuidgen)
change "$replay_key" replays '{"expectedVersion":1,"reason":"Mock ERP is healthy"}'
curl -fsS -b "$cookies" "$case_url"
```

Replay returns HTTP 202. Read the case again if it is still queued. Once the state is recovered, the first delivery has committed. Use the latest version for each new action. In an uninterrupted walkthrough the version is now 3.

```bash
change "$(uuidgen)" duplicate '{"expectedVersion":3}'
curl -fsS -b "$cookies" "$case_url"
```

After the worker commits, expect `deliveries: 2`, `orders: 1` and a duplicate suppression entry. To reset, post to `reset` with the current version. Reset clears the operation history and advances the version.

## Retry rules

Reuse the same UUID and body when retrying a request with an uncertain result. Each new intent needs a new key. Replay reasons must contain 3–160 characters after trimming.

| HTTP status | Next step |
| --- | --- |
| 400 | Supply a UUID operation key and valid JSON. |
| 403 | Check the JSON content type and X-Relay header. |
| 409 | Reload the case. Check the version, expired cookie or reused key. |
| 422 | Verify that the ERP is online, the transition is valid and the reason meets the length limits. |
| 429 | Wait for the next one-minute rate limit window. |
