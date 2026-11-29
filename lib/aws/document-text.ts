import { spawn } from "node:child_process";
import { resolve } from "node:path";

export const documentExtensions = [
  "pdf",
  "txt",
  "md",
  "docx",
  "xlsx",
  "pptx",
  "png",
  "jpg",
  "jpeg",
  "webp",
] as const;

export class DocumentConverterBusy extends Error {}

let converting = false;

export async function readDocumentText(extension: string, bytes: Uint8Array) {
  if (extension === "txt" || extension === "md")
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim();

  if (converting) throw new DocumentConverterBusy();
  converting = true;
  try {
    return await new Promise<string>((accept, reject) => {
      const worker = spawn(
        process.env.DOCUMENT_PYTHON || "python3",
        [resolve("scripts/convert-document.py"), extension],
        { detached: true, stdio: ["pipe", "pipe", "ignore"] },
      );
      const output: Buffer[] = [];
      let length = 0;
      const stop = () => {
        if (worker.pid) {
          try {
            process.kill(-worker.pid, "SIGKILL");
          } catch {}
        }
      };
      const timeout = setTimeout(stop, 20000);
      worker.stdout.on("data", (chunk: Buffer) => {
        length += chunk.length;
        if (length > 240004) stop();
        else output.push(chunk);
      });
      worker.stdin.on("error", () => {});
      worker.on("error", reject);
      worker.on("close", (code) => {
        clearTimeout(timeout);
        if (code === 0 && length <= 240004)
          accept(Buffer.concat(output).toString("utf8").trim());
        else reject(new Error("Document conversion failed"));
      });
      worker.stdin.end(bytes);
    });
  } finally {
    converting = false;
  }
}
