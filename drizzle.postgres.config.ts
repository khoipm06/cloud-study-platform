import { defineConfig } from "drizzle-kit";
export default defineConfig({
  schema: ["./db/postgres/schema.ts", "./db/postgres/ai-schema.ts"],
  out: "./db/postgres/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
