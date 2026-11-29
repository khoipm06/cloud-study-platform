import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/*": [
      "./node_modules/.pnpm/pdfjs-dist@*/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
    ],
  },
  serverExternalPackages: [
    "pg",
    "@aws-sdk/client-s3",
    "@aws-sdk/client-bedrock-runtime",
    "@aws-sdk/client-sesv2",
    "@aws-sdk/s3-request-presigner",
    "pdf-parse",
    "drizzle-orm",
  ],
  experimental: { cpus: 2 },
};
export default config;
