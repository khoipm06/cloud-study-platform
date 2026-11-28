import { postgresDatabase } from "../lib/aws/postgres";
const database = postgresDatabase();
try {
  await database
    .prepare(
      "INSERT OR IGNORE INTO members(id,name,email,role,created_at) VALUES('aws-operations','Scheduled operations','operations@internal.invalid','ADMIN',?)",
    )
    .bind(new Date().toISOString())
    .run();
  console.log("The operations-only administrative identity is present.");
} finally {
  await database.pool.end();
}
