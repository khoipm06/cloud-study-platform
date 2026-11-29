import { boundedText, RequestBodyTooLarge } from "../../lib/request-body";
import { POST as apiPost, GET as apiGet } from "../api/[...path]/route";
export const dynamic = "force-dynamic";
const tools = [
  {
    name: "operations_status",
    description: "Read administrative operations health and backup status.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "run_operations",
    description:
      "Run due reminders, maintenance, retention and encrypted backup. Requires an administrator or a scoped signed service token.",
    inputSchema: {
      type: "object",
      properties: { backup_if_due: { type: "boolean", default: true } },
      additionalProperties: false,
    },
  },
  {
    name: "analyze_learner_gaps",
    description:
      "Find accessible lessons with an error rate greater than 50 percent across submitted quiz attempts. Requires administrative authorization.",
    inputSchema: {
      type: "object",
      properties: { user_id: { type: "string" } },
      required: ["user_id"],
      additionalProperties: false,
    },
  },
  {
    name: "schedule_remedial_session",
    description:
      "Schedule next-week review sessions with 15-minute reminders for an enrolled learner. Web Push requires learner opt-in. Requires administrative authorization.",
    inputSchema: {
      type: "object",
      properties: {
        user_id: { type: "string" },
        lesson_ids: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 5,
        },
      },
      required: ["user_id", "lesson_ids"],
      additionalProperties: false,
    },
  },
];
export async function POST(req: Request) {
  const origin = req.headers.get("origin"),
    expectedOrigin = process.env.APP_ORIGIN || new URL(req.url).origin;
  if (origin && origin !== expectedOrigin)
    return Response.json({ error: "Invalid request origin" }, { status: 403 });
  let body: any;
  try {
    body = JSON.parse(await boundedText(req, 65536));
  } catch (error) {
    if (error instanceof RequestBodyTooLarge)
      return Response.json({ error: error.message }, { status: 413 });
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Invalid JSON" },
      },
      { status: 400 },
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid request" },
      },
      { status: 400 },
    );
  const id = body.id ?? null;
  if (body.method === "server/discover")
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        supportedVersions: ["2026-07-28"],
        capabilities: { tools: {} },
      },
    });
  if (body.method === "tools/list")
    return Response.json({ jsonrpc: "2.0", id, result: { tools } });
  if (body.method !== "tools/call")
    return Response.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Method not found" },
    });
  const name = body.params?.name,
    args = body.params?.arguments || {};
  const paths: Record<string, string> = {
    operations_status: "operations",
    run_operations: "operations-run",
    analyze_learner_gaps: "coach-gaps",
    schedule_remedial_session: "coach-schedule",
  };
  if (!paths[name])
    return Response.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32602, message: "Unknown tool" },
    });
  const read = ["operations_status", "analyze_learner_gaps"].includes(name);
  const url = new URL(req.url);
  url.pathname = "/api/" + paths[name];
  url.search = "";
  if (name === "analyze_learner_gaps")
    url.searchParams.set("user_id", args.user_id || "");
  const headers = new Headers(req.headers);
  headers.set("X-Mo-Hoc", "1");
  headers.set("Content-Type", "application/json");
  headers.set("Origin", expectedOrigin);
  const request = new Request(url, {
    method: read ? "GET" : "POST",
    headers,
    body: read ? undefined : JSON.stringify(args),
  });
  const response = read ? await apiGet(request) : await apiPost(request);
  const result = await response.json();
  return Response.json(
    {
      jsonrpc: "2.0",
      id,
      result: {
        isError: !response.ok,
        content: [{ type: "text", text: JSON.stringify(result) }],
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
