import { postgresDatabase } from "../lib/aws/postgres";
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
  for (const [index, title] of [
    "Cloud foundations",
    "Python foundations",
    "Web foundations",
  ].entries()) {
    const id = "aws-demo-" + index,
      lesson = id + "-lesson";
    const question = {
      id: id + "-q1",
      prompt: "Which practice helps you learn?",
      options: [
        "Practice and review",
        "Skip every example",
        "Hide all feedback",
        "Avoid reading",
      ],
      correct: 0,
      explanation: "Practice and review help learning.",
      lesson_id: lesson,
    };
    await db.batch([
      db
        .prepare(
          "INSERT OR IGNORE INTO courses(id,owner_id,title,description,category,level,color,status,quiz,created_at) VALUES(?,?,?,?,?,?,?,'PUBLISHED',?,?)",
        )
        .bind(
          id,
          "demo-instructor",
          title,
          "A small sample course for deployment checks.",
          "Technology",
          "Beginner",
          "mint",
          JSON.stringify([question]),
          now,
        ),
      db
        .prepare(
          "INSERT OR IGNORE INTO lessons(id,course_id,title,content,position,minutes) VALUES(?,?,?,?,1,10)",
        )
        .bind(
          lesson,
          id,
          "First steps",
          "Learn by reading examples, practicing, and reviewing your answers.",
        ),
      db
        .prepare(
          "INSERT OR IGNORE INTO enrollments(user_id,course_id,created_at) VALUES(?,?,?)",
        )
        .bind("demo-learner", id, now),
    ]);
  }
  console.log(
    "Demo seed complete. Existing accounts and passwords were preserved.",
  );
} finally {
  await db.pool.end();
}
