import { postgresDatabase } from "../lib/aws/postgres";
import { publishStarterCurriculum } from "../lib/aws/publish-curriculum";
import { starterCurriculum } from "../lib/starter-curriculum";
import { hashPassword } from "../lib/auth-services";

if (process.env.SEED_DEMO !== "true")
  throw Error("Set SEED_DEMO=true to explicitly seed demo accounts");
const db = postgresDatabase(),
  now = new Date().toISOString();
try {
  for (const role of ["ADMIN", "INSTRUCTOR", "LEARNER"]) {
    const email = process.env["DEMO_" + role + "_EMAIL"],
      password = process.env["DEMO_" + role + "_PASSWORD"];
    if (!email || !password || password.length < 15)
      throw Error("Demo credentials are incomplete");
    const hash = await hashPassword(password),
      id = "demo-" + role.toLowerCase();
    await db.batch([
      db
        .prepare(
          "INSERT OR IGNORE INTO members(id,name,email,role,created_at) VALUES(?,?,?,?,?)",
        )
        .bind(id, "Demo " + role, email, role, now),
      db
        .prepare(
          "INSERT OR IGNORE INTO auth_accounts(user_id,email,password_hash,status,created_at) VALUES(?,?,?,'ACTIVE',?)",
        )
        .bind(id, email, hash, now),
    ]);
  }
  await db
    .prepare("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)")
    .bind("owner", "demo-admin")
    .run();
  await db
    .prepare(
      "INSERT OR IGNORE INTO members(id,name,email,role,created_at) VALUES('aws-operations','Scheduled operations','operations@internal.invalid','ADMIN',?)",
    )
    .bind(now)
    .run();
  await publishStarterCurriculum(db);
  for (const { id } of starterCurriculum) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO enrollments(user_id,course_id,created_at) SELECT 'demo-learner',id,? FROM courses WHERE id=?",
      )
      .bind(now, id)
      .run();
  }
  console.log(
    "Demo seed complete. Existing accounts and passwords were preserved.",
  );
} finally {
  await db.pool.end();
}
