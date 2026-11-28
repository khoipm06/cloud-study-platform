import { postgresDatabase } from "../lib/aws/postgres";
import { syncEmbeddings } from "../lib/aws/ai-tutor";
import { S3Storage } from "../lib/aws/storage";
const database = postgresDatabase();
const statement = (sql: string, ...args: any[]) =>
  database.prepare(sql).bind(...args);
const services = {
  db: () => database,
  statement,
  one: async (sql: string, ...args: any[]) => statement(sql, ...args).first(),
  all: async (sql: string, ...args: any[]) =>
    (await statement(sql, ...args).all()).results,
  run: async (sql: string, ...args: any[]) => statement(sql, ...args).run(),
  uid: () => crypto.randomUUID(),
  env: { BUCKET: new S3Storage(process.env.S3_BUCKET!) },
};
try {
  console.log(await syncEmbeddings(services));
} finally {
  await database.pool.end();
}
