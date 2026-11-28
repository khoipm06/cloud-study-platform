// Rebuild the equivalent baseline from the immutable SQLite migration history.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle")
  .filter((file) => file.endsWith(".sql"))
  .sort())
  db.exec(readFileSync("drizzle/" + file, "utf8"));
const objects = db
  .prepare(
    "SELECT type,name,sql FROM sqlite_master WHERE type IN ('table','index') AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type DESC,rowid",
  )
  .all();
const tables = objects.filter((object) => object.type === "table");
let output =
  "-- Equivalent application schema. ISO timestamps and JSON text preserve existing API contracts.\n";
const constraints = [];
for (const table of tables) {
  let sql = table.sql.replaceAll("`", '"');
  sql = sql.replace(/,?\s*FOREIGN KEY[^\n]*(?:\n|$)/g, (match) => {
    constraints.push(
      'ALTER TABLE "' +
        table.name +
        '" ADD ' +
        match
          .replace(/^,?\s*/, "")
          .trim()
          .replace(/,$/, "") +
        ";",
    );
    return "\n";
  });
  sql = sql.replace(
    /typeof\("wallet_transactions"\."amount_vnd"\) = 'integer' AND /,
    "",
  );
  if (table.name === "enrollments") {
    sql = sql.replace("REFERENCES lessons(id)", "");
    constraints.push(
      "ALTER TABLE enrollments ADD FOREIGN KEY(last_lesson_id) REFERENCES lessons(id);",
    );
  }
  sql = sql.replace(/,\s*\)/g, "\n)");
  // Grade values include decimal scores, matching SQLite integer affinity behavior.
  if (["attempts", "named_quiz_attempts"].includes(table.name))
    sql = sql.replace(/"score" integer/, '"score" double precision');
  output += sql + ";\n";
}
output +=
  constraints
    .map((value) => value.replace(/;$/, " DEFERRABLE INITIALLY IMMEDIATE;"))
    .join("\n") + "\n";
for (const object of objects.filter((object) => object.type === "index"))
  output += object.sql.replaceAll("`", '"') + ";\n";
output += `
CREATE VIEW study_tables AS SELECT tablename AS name, 'table'::text AS type FROM pg_tables WHERE schemaname='public';
CREATE FUNCTION study_json_array_length(value text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_array_length(value::jsonb) $$;
CREATE FUNCTION study_julianday(value text) RETURNS double precision LANGUAGE sql IMMUTABLE AS $$ SELECT extract(epoch FROM value::timestamptz)::double precision / 86400 + 2440587.5 $$;
CREATE FUNCTION length(value integer) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT length(value::text) $$;
CREATE FUNCTION round(value double precision, digits integer) RETURNS double precision LANGUAGE sql IMMUTABLE AS $$ SELECT round(value::numeric,digits)::double precision $$;
CREATE FUNCTION length(value double precision) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT length(value::text) $$;
`;
writeFileSync("db/postgres/migrations/0000_baseline.sql", output);
let schema = readFileSync("db/schema.ts", "utf8")
  .replace("sqliteTable", "pgTable")
  .replaceAll("sqliteTable(", "pgTable(")
  .replace("drizzle-orm/sqlite-core", "drizzle-orm/pg-core");
schema = schema.replace(/typeof\(\$\{t.amountVnd\}\) = 'integer' AND /, "");
schema = schema.replace(
  "integer, primaryKey",
  "integer, doublePrecision, primaryKey",
);
schema = schema.replace(
  /export const (attempts|namedQuizAttempts)\s?=[^\n]*/g,
  (line) =>
    line.replace("score:integer('score')", "score:doublePrecision('score')"),
);
writeFileSync("db/postgres/schema.ts", schema);
db.close();
