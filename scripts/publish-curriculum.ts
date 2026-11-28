import { postgresDatabase } from "../lib/aws/postgres";
import { publishStarterCurriculum } from "../lib/aws/publish-curriculum";

const db = postgresDatabase();
try {
  console.log("Starter courses published:", await publishStarterCurriculum(db));
} finally {
  await db.pool.end();
}
