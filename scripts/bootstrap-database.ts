import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { rootCertificates } from "node:tls";
import pg from "pg";
import {
  SecretsManagerClient,
  GetSecretValueCommand,
  PutSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";

const required = [
  "MASTER_SECRET_ARN",
  "DATABASE_CREDENTIALS_SECRET_ARN",
  "DATABASE_URL_SECRET_ARN",
  "DATABASE_PROXY_ENDPOINT",
  "DATABASE_CA_FILE",
];
if (required.some((key) => !process.env[key]))
  throw Error("Bootstrap task configuration is incomplete");
const secrets = new SecretsManagerClient({ region: process.env.AWS_REGION });
const master = JSON.parse(
  (
    await secrets.send(
      new GetSecretValueCommand({ SecretId: process.env.MASTER_SECRET_ARN }),
    )
  ).SecretString!,
);
let credentials: any;
try {
  credentials = JSON.parse(
    (
      await secrets.send(
        new GetSecretValueCommand({
          SecretId: process.env.DATABASE_CREDENTIALS_SECRET_ARN,
        }),
      )
    ).SecretString!,
  );
} catch (error) {
  if ((error as Error).name !== "ResourceNotFoundException") throw error;
}
credentials ??= {
  username: "study_app",
  password: randomBytes(32).toString("base64url"),
};
if (
  credentials.username !== "study_app" ||
  typeof credentials.password !== "string"
)
  throw Error("Unexpected application database identity");
const client = new pg.Client({
  host: process.env.DATABASE_PROXY_ENDPOINT,
  port: 5432,
  database: "cloudstudy",
  user: master.username,
  password: master.password,
  ssl: {
    ca: [
      ...rootCertificates,
      readFileSync(process.env.DATABASE_CA_FILE!, "utf8"),
    ],
    rejectUnauthorized: true,
  },
  connectionTimeoutMillis: 10000,
});
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(401608)");
  const exists = await client.query(
    "SELECT 1 FROM pg_roles WHERE rolname='study_app'",
  );
  const password = credentials.password.replaceAll("'", "''");
  await client.query(
    (exists.rowCount ? "ALTER" : "CREATE") +
      " ROLE study_app LOGIN PASSWORD " +
      "'" +
      password +
      "'",
  );
  await client.query("GRANT study_app TO CURRENT_USER");
  await client.query(
    "GRANT CONNECT, CREATE ON DATABASE cloudstudy TO study_app",
  );
  await client.query("CREATE EXTENSION IF NOT EXISTS vector");
  await client.query("ALTER SCHEMA public OWNER TO study_app");
  await client.query(
    "CREATE SCHEMA IF NOT EXISTS drizzle AUTHORIZATION study_app",
  );
  await client.query("COMMIT");
  await secrets.send(
    new PutSecretValueCommand({
      SecretId: process.env.DATABASE_CREDENTIALS_SECRET_ARN,
      SecretString: JSON.stringify(credentials),
    }),
  );
  const url = new URL(
    "postgresql://" +
      encodeURIComponent(credentials.username) +
      ":" +
      encodeURIComponent(credentials.password) +
      "@" +
      process.env.DATABASE_PROXY_ENDPOINT +
      ":5432/cloudstudy",
  );
  await secrets.send(
    new PutSecretValueCommand({
      SecretId: process.env.DATABASE_URL_SECRET_ARN,
      SecretString: url.href,
    }),
  );
  console.log("Application database identity and secrets are ready.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
