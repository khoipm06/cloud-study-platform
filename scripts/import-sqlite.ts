import { DatabaseSync } from "node:sqlite";
import { postgresDatabase } from "../lib/aws/postgres";

const file = process.argv[2];
if (!file)
  throw Error(
    "Usage: node --import tsx scripts/import-sqlite.ts <exported-sqlite.db>",
  );
if (process.env.CONFIRM_DATA_IMPORT !== "EMPTY_POSTGRES")
  throw Error(
    "Set CONFIRM_DATA_IMPORT=EMPTY_POSTGRES after verifying the target is empty",
  );
const sqlite = new DatabaseSync(file, { readOnly: true }),
  database = postgresDatabase();
try {
  const tables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'",
    )
    .all() as { name: string }[];
  await database.transaction(async () => {
    await database.query("SET CONSTRAINTS ALL DEFERRED");
    for (const { name } of tables) {
      if (!/^[a-z_]+$/.test(name)) throw Error("Unexpected table name");
      const exists = await database
        .prepare("SELECT 1 FROM study_tables WHERE name=?")
        .bind(name)
        .first();
      if (!exists) throw Error("Target schema is missing source table " + name);
      const count = await database
        .prepare('SELECT count(*) n FROM "' + name + '"')
        .first<{ n: number }>();
      if (count!.n !== 0) throw Error("Target table must be empty: " + name);
      for (const row of sqlite.prepare('SELECT * FROM "' + name + '"').all()) {
        const columns = Object.keys(row);
        if (columns.some((column) => !/^[a-z_]+$/.test(column)))
          throw Error("Invalid column identifier");
        await database
          .prepare(
            'INSERT INTO "' +
              name +
              '"(' +
              columns.map((column) => '"' + column + '"').join(",") +
              ") VALUES(" +
              columns.map(() => "?").join(",") +
              ")",
          )
          .bind(...Object.values(row))
          .run();
      }
      console.log("Imported " + name);
    }
    // New domains require sign-in. Stored passwords and account identities survive.
    await database.query("DELETE FROM auth_sessions");
    await database.query("DELETE FROM email_tokens");
    await database.query("DELETE FROM push_subscriptions");
    await database.query("DELETE FROM push_deliveries");
  }, "data-import");
} finally {
  sqlite.close();
  await database.pool.end();
}
