// Capture the unchanged acceptance suite at its SQLite boundary for PostgreSQL replay.
import { DatabaseSync as NativeDatabase } from "node:sqlite";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
const events = [];
let opened = 0;
class RecordedDatabase {
  constructor(...args) {
    this.inner = new NativeDatabase(...args);
    this.record = opened++ === 0;
  }
  exec(sql) {
    const result = this.inner.exec(sql);
    if (this.record && /^(BEGIN|COMMIT|ROLLBACK)\b/i.test(sql))
      events.push({ sql, method: "exec" });
    return result;
  }
  prepare(sql) {
    const statement = this.inner.prepare(sql),
      record = this.record;
    return new Proxy(statement, {
      get(target, key) {
        const value = Reflect.get(target, key);
        if (typeof value !== "function") return value;
        if (!["run", "get", "all"].includes(key)) return value.bind(target);
        return (...args) => {
          try {
            const result = value.apply(target, args);
            if (record)
              events.push({
                sql,
                args,
                method: key,
                result: structuredClone(result),
              });
            return result;
          } catch (error) {
            if (record)
              events.push({
                sql,
                args,
                method: key,
                error: true,
                errorMessage: error.message,
              });
            throw error;
          }
        };
      },
    });
  }
  close() {
    return this.inner.close();
  }
}
globalThis.__recordedSqlite = { DatabaseSync: RecordedDatabase };
const original = readFileSync(
  new URL("./api.test.mjs", import.meta.url),
  "utf8",
);
const modified = original.replace(
  "import {DatabaseSync} from 'node:sqlite';",
  "const {DatabaseSync}=globalThis.__recordedSqlite;",
);
const path = new URL("./.capture-acceptance.mjs", import.meta.url);
writeFileSync(path, modified);
try {
  await import(path.href);
} finally {
  writeFileSync(
    process.env.SQL_CAPTURE_FILE || "/tmp/cloud-study-sql.json",
    JSON.stringify(events),
  );
  unlinkSync(path);
  delete globalThis.__recordedSqlite;
}
