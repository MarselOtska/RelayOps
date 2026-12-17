import { createRoot } from "react-dom/client";
import { useState, useRef } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  BookOpen,
  Layers,
  Check,
  X,
  Activity,
} from "lucide-react";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { Stack } from "./Stack";
type RecordState = {
  state: string;
  online: boolean;
  version: number;
  deliveries: number;
  orders: number;
  attempts: string[];
  audit: string[];
  replayId: string | null;
};
const client = new QueryClient();
const demo = "/app?order=ORD-1842";
const app = location.pathname === "/app";
const endpoint = "/api/v1/failures/ORD-1842";
async function request(
  action = "",
  expectedVersion = 0,
  reason = "",
): Promise<RecordState> {
  const res = await fetch(endpoint + (action ? "/" + action : ""), {
    signal: AbortSignal.timeout(8000),
    ...(action
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Relay": "demo",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({ expectedVersion, reason }),
        }
      : {}),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.detail ||
        "Service unavailable. Try again.",
    );
  return res.json();
}
function Header() {
  return (
    <header>
      <div className="wrap bar">
        <a className="logo" href="/">
          <i />
          <i />
          <i />
          RelayOps
        </a>
        <nav>
          <a href="/#architecture">Architecture</a>
          <a href="/#docs">
            Docs <ArrowUpRight size={15} />
          </a>
          {app ? (
            <a className="outline" href="/">
              Exit demo
            </a>
          ) : (
            <a className="outline" href={demo}>
              Live demo <ArrowUpRight size={16} />
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
function Timeline({ data: d }: { data: RecordState }) {
  const rail = useRef<HTMLDivElement>(null);
  const move = (direction: number) =>
    rail.current?.scrollBy({ left: direction * 280 });
  return (
    <section className="timeline">
      <div className="bar">
        <strong>
          <Activity size={18} />
          Event timeline
        </strong>
        <span className="mono">
          ORD-1842 <b className={d.state}>{d.state}</b>
        </span>
      </div>
      <div className="rail" ref={rail} aria-label="Order history" tabIndex={0}>
        <div className="track">
          {[
            "Received",
            ...d.attempts.map((_, i) => "Attempt 0" + (i + 1)),
            "Quarantined",
            ...(d.orders ? ["Recovered"] : []),
            ...(d.deliveries === 2 ? ["Deduplicated"] : []),
            ...(d.state === "queued" ? ["Queued"] : []),
          ].map((name, i) => (
            <div
              key={name}
              className={
                "stop " +
                (i === 0 || (i > 4 && name !== "Queued")
                  ? "good"
                  : i >= 4
                    ? "end"
                    : "bad")
              }
            >
              {i > 0 && (
                <svg
                  className="link"
                  viewBox="0 0 100 2"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 1H100"
                    stroke="currentColor"
                    strokeDasharray={i === 1 || i > 4 ? undefined : "2 2"}
                  />
                </svg>
              )}
              <em>
                {i === 0 || (i > 4 && name !== "Queued") ? (
                  <Check />
                ) : i >= 4 ? (
                  <Layers />
                ) : (
                  <X />
                )}
              </em>
              <strong>{name}</strong>
              <small>
                {name === "Queued"
                  ? "Awaiting worker"
                  : i === 0
                    ? "09:40:59 UTC"
                    : i >= 4
                      ? ["Dead-letter queue", "1 ERP order", "2 deliveries"][
                          i - 4
                        ]
                      : d.attempts[i - 1] + " · Timeout"}
              </small>
            </div>
          ))}
        </div>
      </div>
      <div className="rail-controls">
        <button aria-label="Earlier events" onClick={() => move(-1)}>
          ←
        </button>
        <small>Scroll timeline</small>
        <button aria-label="Later events" onClick={() => move(1)}>
          →
        </button>
      </div>
    </section>
  );
}
function Landing({ data }: { data?: RecordState }) {
  return (
    <main className="wrap">
      <section className="hero">
        <div className="copy">
          <div className="eyebrow">
            <span />
            Order recovery system
          </div>
          <h1>
            Recover failed
            <br />
            orders without
            <br />
            <mark>duplicates.</mark>
          </h1>
          <p>
            Trace failed events, replay them safely, and verify that each order
            reaches your ERP only once.
          </p>
          <div className="actions">
            <a className="primary" href={demo}>
              Try the demo <ArrowRight />
            </a>
            <a href="#architecture">
              <Layers size={18} />
              Architecture
            </a>
          </div>
        </div>
        <Stack />
      </section>
      {data ? <Timeline data={data} /> : <p>Loading demo timeline…</p>}
      <section id="architecture">
        <div className="eyebrow">01 / Architecture</div>
        <h2>One order, end to end.</h2>
        <div className="steps">
          {[
            [
              "01",
              "Quarantine",
              "After three timeouts, the failed event stays on hold. Inspect its history before you retry.",
            ],
            [
              "02",
              "Replay",
              "Restore the mock ERP and record a reason. A version check keeps two operators from claiming the same event.",
            ],
            [
              "03",
              "Verify",
              "The worker reuses the order key. PostgreSQL rejects duplicate inserts, even when the same event arrives twice.",
            ],
          ].map(([n, title, body]) => (
            <article key={n}>
              <small>{n}</small>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="docs">
        <div className="eyebrow">
          <BookOpen size={16} />
          Demo docs
        </div>
        <h2>Recovery guide</h2>
        {[
          [
            "What am I looking at?",
            "ORD-1842 is a simulated failure. All times are fixture values in UTC. Your isolated demo expires after one hour. No external ERP is connected.",
          ],
          [
            "How do I test duplicate protection?",
            "Restore the ERP, preview replay, enter a reason and confirm. Choose Deliver again. Check for two deliveries, one ERP order and a duplicate suppression entry.",
          ],
          [
            "How does the system work?",
            "React calls a same-origin .NET 10 API. A PostgreSQL session row stores the queued replay and audit history. A background worker locks the row, inserts the order and confirms recovery in one transaction.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <a className="primary" href={demo}>
          Try the demo <ArrowRight />
        </a>
      </section>
    </main>
  );
}
function Workspace({ data: d }: { data: RecordState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(action: string) {
    setBusy(true);
    setError("");
    try {
      await client.cancelQueries({ queryKey: ["case"] });
      const next = await request(action, d.version, reason);
      client.setQueryData(["case"], next);
      dialog.current?.close();
      setReason("");
    } catch (e) {
      setError((e as Error).message);
      await client.invalidateQueries({ queryKey: ["case"] });
    } finally {
      setBusy(false);
    }
  }
  const queued = d.state === "queued";
  const action = !d.online ? "restore" : !d.orders ? "replays" : "duplicate";
  return (
    <main className="wrap work">
      <div className="bar">
        <div className="eyebrow">
          <span />
          Sandbox / Fixture
        </div>
        <button onClick={() => run("reset")} disabled={busy}>
          <RotateCcw size={16} />
          Reset demo
        </button>
      </div>
      <h2>ORD-1842</h2>
      <div className="split">
        <div>
          <h3>Order recovery</h3>
          <p>
            Three delivery attempts timed out while the mock ERP was offline.
            The original event is preserved.
          </p>
          <div className="stats">
            <div>
              Mock ERP<strong>{d.online ? "Online" : "Offline"}</strong>
            </div>
            <div>
              Deliveries<strong>{d.deliveries}</strong>
            </div>
            <div>
              ERP orders<strong>{d.orders}</strong>
            </div>
          </div>
          {d.deliveries === 2 ? (
            <h3 role="status">Duplicate prevented</h3>
          ) : (
            <button
              className="primary"
              disabled={busy || queued}
              onClick={() =>
                action === "replays" ? dialog.current?.showModal() : run(action)
              }
            >
              {queued
                ? "Processing…"
                : !d.online
                  ? "Restore ERP"
                  : !d.orders
                    ? "Preview replay"
                    : "Deliver again"}{" "}
              <ArrowRight />
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <aside>
          <h3>Audit log</h3>
          <ol aria-live="polite">
            <li>Event held · ERP timeout</li>
            {d.audit.map((a, i) => (
              <li key={i}>
                <small>09:41:{20 + i * 5} UTC</small>
                <br />
                {a}
              </li>
            ))}
          </ol>
          <details>
            <summary>Redacted payload</summary>
            <pre>
              {JSON.stringify(
                { order: "ORD-1842", customer: "[redacted]" },
                null,
                2,
              )}
            </pre>
          </details>
        </aside>
      </div>
      <Timeline data={d} />
      <dialog ref={dialog}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("replays");
          }}
        >
          <h3>Preview replay</h3>
          <p>
            Send ORD-1842 to the mock ERP with the original order key. Your
            reason will appear in the audit log.
          </p>
          <label>
            Reason
            <textarea
              required
              minLength={3}
              maxLength={160}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button
              className="primary"
              disabled={busy || reason.trim().length < 3}
            >
              Confirm replay
            </button>
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
function Site() {
  const q = useQuery({
    queryKey: ["case"],
    queryFn: () => request(),
    retry: 1,
    refetchInterval: (q) => (q.state.data?.state === "queued" ? 750 : false),
  });
  return (
    <>
      <Header />
      {q.isError ? (
        <main className="wrap work">
          <p>Unable to load the demo. Check your connection.</p>
          <button className="primary" onClick={() => q.refetch()}>
            Retry
          </button>
        </main>
      ) : app ? (
        q.data ? (
          <Workspace data={q.data} />
        ) : (
          <main className="wrap work">Loading case…</main>
        )
      ) : (
        <Landing data={q.data} />
      )}
      <footer className="wrap bar">
        <small>RelayOps © 2026</small>
        <small>Simulated environment · UTC</small>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <Site />
  </QueryClientProvider>,
);
