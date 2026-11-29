import { hashPassword } from "../lib/auth-services";
import { postgresDatabase } from "../lib/aws/postgres";

const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
const name = process.env.OWNER_NAME?.trim();
const password = process.env.OWNER_PASSWORD;
const stageAdministrator = process.env.OWNER_MODE === "stage";
if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw Error("Set OWNER_EMAIL to the administrator's email address");
if (!name || name.length < 2 || name.length > 80)
  throw Error("Set OWNER_NAME to a name of 2–80 characters");
if (!password || password.length < 20 || password.length > 128)
  throw Error("Supply OWNER_PASSWORD as a password of 20–128 characters");

const db = postgresDatabase();
try {
  const hash = await hashPassword(password);
  await db.transaction(async () => {
    const owner = await db
      .prepare(
        "SELECT a.email FROM settings s LEFT JOIN auth_accounts a ON a.user_id=s.value WHERE s.key='owner'",
      )
      .first<{ email: string }>();
    if (owner?.email === email) return;
    if (owner && !stageAdministrator)
      throw Error("An existing owner requires an explicit ownership transfer");
    const duplicate = await db
      .prepare(
        "SELECT 1 FROM members WHERE lower(email)=? UNION SELECT 1 FROM auth_accounts WHERE email=?",
      )
      .bind(email, email)
      .first();
    if (duplicate) throw Error("The address is already registered");
    const id = "account:" + crypto.randomUUID();
    const now = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          "INSERT INTO members(id,name,email,role,created_at) VALUES(?,?,?,'ADMIN',?)",
        )
        .bind(id, name, email, now),
      db
        .prepare(
          "INSERT INTO auth_accounts(user_id,email,password_hash,status,created_at) VALUES(?,?,?,'ACTIVE',?)",
        )
        .bind(id, email, hash, now),
      ...(!owner
        ? [
            db
              .prepare("INSERT INTO settings(key,value) VALUES('owner',?)")
              .bind(id),
          ]
        : []),
    ]);
  });
  console.log(
    stageAdministrator
      ? "Administrator is provisioned."
      : "Production owner is provisioned.",
  );
} finally {
  await db.pool.end();
}
