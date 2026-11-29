import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
await mkdir("certs", { recursive: true });
const trustStore =
  "https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem";
for (let attempt = 1; ; attempt++) {
  try {
    const response = await fetch(trustStore, {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw Error(`RDS trust bundle returned HTTP ${response.status}`);
    const bundle = await response.text();
    if (!bundle.startsWith("-----BEGIN CERTIFICATE-----"))
      throw Error("Invalid RDS trust bundle");
    await writeFile("certs/rds-global-bundle.pem", bundle);
    break;
  } catch (error) {
    if (attempt === 3)
      throw Error("Unable to download the official RDS trust bundle", {
        cause: error,
      });
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
  }
}
const cjsBanner =
  'import {createRequire} from "node:module"; const require=createRequire(import.meta.url);';
for (const name of [
  "migrate-postgres",
  "provision-owner",
  "publish-curriculum",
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
