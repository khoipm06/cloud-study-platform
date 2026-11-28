import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  serverExternalPackages: [
    "pg",
    "@aws-sdk/client-s3",
    "@aws-sdk/client-bedrock-runtime",
    "@aws-sdk/s3-request-presigner",
    "pdf-parse",
    "drizzle-orm",
  ],
  experimental: { cpus: 2 },
};
export default config;
