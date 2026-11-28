import { fileKind } from "../lib/rules";
async function jsonRequest(path: string, body: unknown) {
  return fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Mo-Hoc": "1" },
    body: JSON.stringify(body),
  });
}

export async function uploadFile(
  path: string,
  options: { method: string; headers: Record<string, string>; body: FormData },
) {
  const file = options.body.get("file");
  if (!(file instanceof File)) throw Error("Select a file");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = fileKind(bytes) || file.type;
  const checksum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const metadata = Object.fromEntries(
    [...options.body.entries()].filter(([key]) => key !== "file"),
  );
  const response = await jsonRequest("upload-url", {
    ...metadata,
    name: file.name,
    size: file.size,
    mime,
    checksum: btoa(String.fromCharCode(...checksum)),
  });
  // Keep the existing upload API usable in the legacy runtime.
  if (response.status === 404) return fetch(path, options);
  const intent: any = await response.json();
  if (!response.ok) return Response.json(intent, { status: response.status });
  const uploaded = await fetch(intent.url, {
    method: "PUT",
    headers: intent.headers,
    body: file,
    credentials: "omit",
    redirect: "error",
  });
  if (!uploaded.ok) throw Error("Upload failed. Retry with a new upload URL.");
  return jsonRequest("upload-complete", { id: intent.id });
}
