import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const url = "http://localhost:5189/api/v1/failures/ORD-1842";
const first = await fetch(url);
const cookie = first.headers.get("set-cookie").split(";")[0];
const post = (action, expectedVersion, key = randomUUID()) =>
  fetch(url + "/" + action, {
    method: "POST",
    headers: {
      cookie,
      "Content-Type": "application/json",
      "X-Relay": "demo",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ expectedVersion, reason: "ERP restored" }),
  });
assert.equal((await post("replays", 0)).status, 422);
const key = randomUUID();
assert.equal((await post("restore", 0, key)).status, 200);
assert.equal((await post("restore", 0, key)).status, 200);
const results = await Promise.all([post("replays", 1), post("replays", 1)]);
assert.deepEqual(results.map((r) => r.status).sort(), [202, 409]);
console.log("PASS state guard, idempotent retry, concurrent replay");
