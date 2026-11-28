import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
await mkdir("certs", { recursive: true });
const response = await fetch(
  "https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem",
  { signal: AbortSignal.timeout(30000) },
);
if (!response.ok)
  throw Error("Unable to download the official RDS trust bundle");
await writeFile("certs/rds-global-bundle.pem", await response.text());
const cjsBanner =
  'import {createRequire} from "node:module"; const require=createRequire(import.meta.url);';
for (const name of [
  "migrate-postgres",
  "seed-aws",
  "backfill-embeddings",
  "provision-operations",
  "bootstrap-database",
]) {
  execFileSync(
    "pnpm",
    [
      "exec",
      "esbuild",
      "scripts/" + name + ".ts",
      "--bundle",
      "--platform=node",
      "--format=esm",
      "--external:pg",
      "--external:pdf-parse",
      "--banner:js=" + cjsBanner,
      "--outfile=build/" + name + ".mjs",
    ],
    { stdio: "inherit" },
  );
}
