import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { runAwsFeatureChecks } from "./aws-features";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { PostgresDatabase, postgresSql } from "../lib/aws/postgres";

let close: () => Promise<void>;
let pool: any;
let migrate: (sql: string) => Promise<unknown>;
if (process.env.TEST_DATABASE_URL) {
  pg.types.setTypeParser(20, Number);
  pg.types.setTypeParser(1700, Number);
  pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  close = () => pool.end();
  migrate = (sql) => pool.query(sql);
} else {
  const engine = new PGlite({ extensions: { vector } });
  let tail = Promise.resolve();
  const acquire = async () => {
    const before = tail;
    let release!: () => void;
    tail = new Promise((resolve) => {
      release = resolve;
    });
    await before;
    return release;
  };
  pool = {
    connect: async () => {
      const release = await acquire();
      return {
        query: (sql: string, args?: any[]) =>
          engine.query(sql, args).then((result) => ({
            ...result,
            rowCount: result.affectedRows ?? result.rows.length,
          })),
        release,
      };
    },
    query: async (sql: string, args?: any[]) => {
      const connection = await pool.connect();
      try {
        return await connection.query(sql, args);
      } finally {
        connection.release();
      }
    },
  };
  close = () => engine.close();
  migrate = (sql) => engine.exec(sql);
}
const db = new PostgresDatabase(pool);
try {
  await pool.query("DROP SCHEMA public CASCADE");
  await pool.query("CREATE SCHEMA public");
  for (const name of (await readdir("db/postgres/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    await migrate(await readFile("db/postgres/migrations/" + name, "utf8"));
    console.log("PASS PostgreSQL migration " + name);
  }
  const capture = process.env.SQL_CAPTURE_FILE;
  if (capture) {
    const events = JSON.parse(await readFile(capture, "utf8"));
    let reads = 0,
      writes = 0;
    for (const [index, event] of events.entries()) {
      // Test fixtures deliberately inspect SQLite internals, which are not application SQL.
      if (/^PRAGMA defer_foreign_keys/i.test(event.sql)) {
        await pool.query(postgresSql(event.sql));
        continue;
      }
      if (
        /sqlite_master|PRAGMA|^SELECT sql FROM|^SELECT name FROM|^CREATE|^DROP|^ALTER|^INSERT INTO sqlite/i.test(
          event.sql,
        )
      )
        continue;
      if (event.method === "exec") {
        await pool.query(event.sql);
        continue;
      }
      let response: any;
      try {
        response = await pool.query(
          postgresSql(
            event.method === "get" && !/ORDER BY/i.test(event.sql)
              ? event.sql.replace(/\s+LIMIT 1$/i, "")
              : event.sql,
          ),
          event.args,
        );
      } catch (error) {
        if (event.error) continue;
        throw new Error(
          "PostgreSQL replay failed at " +
            index +
            ": " +
            event.sql.slice(0, 280),
          { cause: error },
        );
      }
      if (event.error && event.errorMessage !== "fixture enrollment failure")
        throw Error(
          "PostgreSQL unexpectedly accepted fixture statement " + index,
        );
      if (event.error) continue;
      if (event.method === "run") {
        writes++;
        assert.equal(
          response.rowCount,
          Number(event.result.changes),
          "affected rows at " + index,
        );
      } else {
        reads++;
        const normalize = (row: any) =>
          row &&
          Object.fromEntries(
            Object.entries(row).map(([key, value]) => [
              key,
              typeof value === "boolean"
                ? Number(value)
                : typeof value === "bigint" ||
                    (typeof value === "string" &&
                      [20, 1700].includes(
                        response.fields?.find(
                          (field: any) => field.name === key,
                        )?.dataTypeID,
                      ))
                  ? Number(value)
                  : value,
            ]),
          );
        const rows = response.rows.map(normalize);
        const actual = event.method === "get" ? rows[0] : rows;
        if (
          !/ORDER BY/i.test(event.sql) &&
          event.method === "get" &&
          event.result
        ) {
          assert.ok(
            rows.some(
              (row: any) =>
                JSON.stringify(row) === JSON.stringify(event.result),
            ),
            "unordered result membership at " + index,
          );
        } else if (!/ORDER BY/i.test(event.sql) && event.method === "all") {
          const canonical = (items: any[]) =>
            items.map((row) => JSON.stringify(row)).sort();
          assert.deepEqual(
            canonical(rows),
            canonical(event.result),
            "unordered result at " + index,
          );
        } else
          assert.deepEqual(
            JSON.parse(JSON.stringify(actual ?? null)),
            JSON.parse(JSON.stringify(event.result ?? null)),
            "query result at " + index + ": " + event.sql,
          );
      }
    }
    console.log(
      `PASS PostgreSQL acceptance replay (${reads} reads, ${writes} writes)`,
    );
  }
  assert.equal(
    postgresSql("SELECT '?' literal, ? value"),
    "SELECT '?' literal, $1 value",
  );
  assert.equal(
    postgresSql("INSERT OR IGNORE INTO settings VALUES(?,?)"),
    "INSERT INTO settings VALUES($1,$2) ON CONFLICT DO NOTHING",
  );
  console.log("PASS bound SQL parameters preserve quoted question marks");
  await runAwsFeatureChecks(db);
} finally {
  await close();
}
