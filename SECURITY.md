# Security and deployment boundaries

RelayOps is a local demonstration. Keep the listener on loopback and use synthetic data only. Anyone with a session cookie can operate that demo case. There is no operator login or role-based authorization.

- A random HttpOnly, SameSite Strict cookie scopes each case for one hour. HTTPS requests also receive the Secure flag.
- The API requires a custom header and JSON for mutations. It limits request bodies to 4 KiB and allows 100 API requests per IP per minute.
- SQL parameters separate input from queries. A restrictive content security policy limits browser resources to the same origin.
- Replay reasons are stored in the session and displayed in the audit history. Never include personal information, credentials or customer payloads.
- Expired sessions are periodically deleted by the worker. Reset removes the visitor’s order and clears the case history.

Before exposing a deployment, add authenticated operator roles, TLS, managed credentials, durable audit retention, monitoring and abuse controls appropriate to the hosting environment.

## Reporting a vulnerability

Use GitHub’s private vulnerability reporting option under the repository Security tab when available. Avoid posting secrets, session cookies or exploit details in public issues. Include the affected commit, expected behavior and a minimal reproduction using synthetic data.
