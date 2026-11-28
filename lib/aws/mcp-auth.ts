import { createHmac, timingSafeEqual } from "node:crypto";
const scopes: Record<string, string> = {
  operations: "operations_status",
  "operations-run": "run_operations",
  "coach-gaps": "analyze_learner_gaps",
  "coach-schedule": "schedule_remedial_session",
};

export async function serviceIdentity(s: any, req: Request, path: string[]) {
  const header = req.headers.get("authorization");
  if (!header) return null;
  if (!header.startsWith("Bearer ") || !scopes[path[0]])
    s.fail(401, "Invalid service authorization");
  const [claims, signature, extra] = header.slice(7).split(".");
  const key = process.env.MCP_SIGNING_KEY;
  if (!key || key.length < 32 || !claims || !signature || extra)
    s.fail(401, "Invalid service authorization");
  const expected = createHmac("sha256", key!).update(claims).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    s.fail(401, "Invalid service authorization");
  let payload: any;
  try {
    payload = JSON.parse(Buffer.from(claims, "base64url").toString());
  } catch {
    s.fail(401, "Invalid service authorization");
  }
  const now = Math.floor(Date.now() / 1000);
  if (
    !Number.isInteger(payload.exp) ||
    payload.exp < now ||
    payload.exp > now + 300 ||
    !Array.isArray(payload.scope) ||
    !payload.scope.includes(scopes[path[0]]) ||
    typeof payload.jti !== "string" ||
    payload.jti.length > 100
  )
    s.fail(401, "Expired or insufficient service authorization");
  const user = await s.one(
    "SELECT * FROM members WHERE id=? AND role='ADMIN' AND blocked=0",
    payload.sub,
  );
  if (!user)
    s.fail(403, "An active administrative service account is required");
  const used = await s.run(
    "INSERT OR IGNORE INTO mcp_token_uses(id,expires_at) VALUES(?,?)",
    payload.jti,
    new Date(payload.exp * 1000).toISOString(),
  );
  if (!used.meta.changes) s.fail(401, "Service token was already used");
  return { ...user, auth_provider: "SERVICE" };
}
