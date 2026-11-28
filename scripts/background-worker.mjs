import { createHmac, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

let stopping = false;
const stop = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    stopping = true;
    stop.abort();
  });

async function tick() {
  const {
    MCP_SIGNING_KEY: key,
    OPERATIONS_ACTOR_ID: actor,
    OPERATIONS_URL: url,
  } = process.env;
  if (!key || key.length < 32 || !actor || !url)
    throw new Error("Worker configuration is incomplete");
  const claims = Buffer.from(
    JSON.stringify({
      sub: actor,
      scope: ["run_operations"],
      exp: Math.floor(Date.now() / 1000) + 300,
      jti: randomUUID(),
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", key)
    .update(claims)
    .digest("base64url");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${claims}.${signature}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: randomUUID(),
      method: "tools/call",
      params: { name: "run_operations", arguments: { backup_if_due: true } },
    }),
    signal: AbortSignal.timeout(8 * 60_000),
    redirect: "error",
  });
  const message = await response.json();
  if (!response.ok || message.error || message.result?.isError)
    throw new Error("Scheduled operations failed");
  console.log(
    JSON.stringify({
      event: "operations_succeeded",
      at: new Date().toISOString(),
    }),
  );
}

do {
  try {
    await tick();
  } catch {
    console.error(
      JSON.stringify({
        event: "operations_failed",
        at: new Date().toISOString(),
      }),
    );
    if (process.env.WORKER_ONCE !== "false") process.exit(1);
  }
  if (process.env.WORKER_ONCE !== "false") break;
  try {
    await delay(15 * 60_000, undefined, { signal: stop.signal });
  } catch {
    break;
  }
} while (!stopping);
