import { rootCertificates } from "node:tls";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import pg, { type PoolClient, type QueryResultRow } from "pg";

export function postgresSql(input: string): string {
  if (/^PRAGMA defer_foreign_keys\s*=\s*ON$/i.test(input))
    return "SET CONSTRAINTS ALL DEFERRED";
  if (/^PRAGMA defer_foreign_keys\s*=\s*OFF$/i.test(input))
    return "SET CONSTRAINTS ALL IMMEDIATE";
  const pragma = input.match(/^PRAGMA table_info\(([a-z_]+)\)$/i);
  if (pragma)
    return `SELECT column_name AS name FROM information_schema.columns WHERE table_schema='public' AND table_name='${pragma[1]}' ORDER BY ordinal_position`;
  let sql = input.replace(/`/g, '"');
  const ignore = /\bINSERT OR IGNORE\b/i.test(sql);
  sql = sql.replace(/\bINSERT OR IGNORE\b/gi, "INSERT");
  if (ignore) sql += " ON CONFLICT DO NOTHING";
  sql = sql
    .replace(/\bsqlite_master\b/gi, "study_tables")
    .replace(/\bjson_array_length\(/gi, "study_json_array_length(")
    .replace(/\bjulianday\(/gi, "study_julianday(")
    .replace(/\bsubstr\(/gi, "substring(")
    .replace(/\bLIKE\b/g, "ILIKE")
    .replace(/\browid\b/g, "ctid")
    .replace(/\bNULL score\b/g, "NULL::double precision score")
    .replace(/\bSELECT 1(?=\s+FROM)/g, 'SELECT 1 AS \"1\"')
    .replace(
      "coalesce(submitted_at,c.created_at)",
      "coalesce((SELECT max(created_at) FROM course_review_events WHERE course_id=c.id AND kind='SUBMITTED'),c.created_at)",
    );
  // Tokenize literals and identifiers before replacing bound placeholders.
  let parameter = 0;
  sql = sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g, (token) =>
    token === "?" ? "$" + ++parameter : token,
  );
  return sql.replace(/(\$\d+) IS NULL/g, "$1::text IS NULL");
}

function normalize(row: QueryResultRow) {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      typeof value === "boolean"
        ? Number(value)
        : typeof value === "bigint"
          ? Number(value)
          : value,
    ]),
  );
}

export class PgStatement {
  constructor(
    readonly database: PostgresDatabase,
    readonly sql: string,
    readonly args: unknown[] = [],
  ) {}
  bind(...args: unknown[]) {
    return new PgStatement(this.database, this.sql, args);
  }
  async execute() {
    const result = await this.database.query(postgresSql(this.sql), this.args);
    return {
      results: result.rows.map(normalize),
      meta: { changes: result.rowCount ?? 0 },
    };
  }
  async first<T = Record<string, unknown>>() {
    return ((await this.execute()).results[0] ?? null) as T | null;
  }
  async all<T = Record<string, unknown>>() {
    return (await this.execute()) as {
      results: T[];
      meta: { changes: number };
    };
  }
  async run() {
    return this.database.transaction(() => this.execute(), "application-batch");
  }
}

export class PostgresDatabase {
  private readonly context = new AsyncLocalStorage<PoolClient>();
  constructor(readonly pool: pg.Pool) {}
  prepare(sql: string) {
    return new PgStatement(this, sql);
  }
  query(sql: string, args: unknown[] = []) {
    return (this.context.getStore() ?? this.pool).query(sql, args);
  }
  async transaction<T>(operation: () => Promise<T>, lock?: string): Promise<T> {
    if (this.context.getStore()) return operation();
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        ["application-batch"],
      );
      if (lock && lock !== "application-batch")
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [lock],
        );
      const result = await this.context.run(client, operation);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  // Serializes compound conditional writes without retrying external side effects.
  async batch(statements: PgStatement[]) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.transaction(async () => {
          const results = [];
          for (const statement of statements)
            results.push(await statement.execute());
          return results;
        }, "application-batch");
      } catch (error) {
        if (
          attempt >= 3 ||
          !["40001", "40P01"].includes((error as { code?: string }).code ?? "")
        )
          throw error;
      }
    }
  }
}

let database: PostgresDatabase | undefined;
export function postgresDatabase() {
  if (!database) {
    pg.types.setTypeParser(20, (value) => Number(value));
    pg.types.setTypeParser(1700, (value) => Number(value));
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required");
    // URL SSL flags must never override certificate validation.
    const url = new URL(connectionString);
    for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
      url.searchParams.delete(key);
    const ca = process.env.DATABASE_CA_FILE;
    if (process.env.NODE_ENV === "production" && !ca)
      throw new Error("DATABASE_CA_FILE is required");
    database = new PostgresDatabase(
      new pg.Pool({
        connectionString: url.href,
        max: Math.min(
          10,
          Math.max(1, Number(process.env.DATABASE_POOL_MAX) || 5),
        ),
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 30000,
        query_timeout: 20000,
        ssl: ca
          ? {
              ca: [...rootCertificates, readFileSync(ca, "utf8")],
              rejectUnauthorized: true,
            }
          : undefined,
      }),
    );
    database.pool.on("error", () =>
      console.error("PostgreSQL idle connection failed"),
    );
  }
  return database;
}
