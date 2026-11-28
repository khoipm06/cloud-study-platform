import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  bigint,
  index,
  primaryKey,
  customType,
  check,
} from "drizzle-orm/pg-core";
import {
  members,
  courses,
  lessons,
  materials,
  studySessions,
  tutorThreads,
} from "./schema";
const vector = customType<{ data: number[]; driverData: string }>({
  dataType: () => "vector(1024)",
  toDriver: (value) => JSON.stringify(value),
  fromDriver: (value) => JSON.parse(value),
});
export const ragChunks = pgTable(
  "rag_chunks",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    materialId: text("material_id").references(() => materials.id, {
      onDelete: "cascade",
    }),
    lessonTitle: text("lesson_title").notNull(),
    quote: text("quote").notNull(),
    contentHash: text("content_hash").notNull(),
    model: text("model").notNull(),
    embedding: vector("embedding").notNull(),
  },
  (table) => [
    index("rag_course").on(table.courseId, table.model),
    index("rag_vector").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ],
);
export const aiDailyReservations = pgTable(
  "ai_daily_reservations",
  {
    userId: text("user_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    requestId: text("request_id").notNull(),
    day: text("day").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.requestId] })],
);
export const aiQuizDrafts = pgTable(
  "ai_quiz_drafts",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    data: text("data").notNull(),
    status: text("status").notNull().default("DRAFT"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    acceptedAt: text("accepted_at"),
  },
  (table) => [
    index("ai_drafts_course").on(table.courseId, table.status),
    check(
      "ai_quiz_drafts_status_check",
      sql`${table.status} IN ('DRAFT','ACCEPTED','REJECTED')`,
    ),
  ],
);
export const uploadIntents = pgTable(
  "upload_intents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id"),
    postId: text("post_id"),
    messageId: text("message_id"),
    objectKey: text("object_key").notNull(),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    checksum: text("checksum").notNull(),
    expiresAt: text("expires_at").notNull(),
    status: text("status").notNull().default("PENDING"),
  },
  (table) => [index("upload_expiry").on(table.expiresAt)],
);
export const mcpTokenUses = pgTable(
  "mcp_token_uses",
  { id: text("id").primaryKey(), expiresAt: text("expires_at").notNull() },
  (table) => [index("mcp_expiry").on(table.expiresAt)],
);
export const remedialRequests = pgTable("remedial_requests", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => studySessions.id, {
    onDelete: "cascade",
  }),
});

export const tutorDocuments = pgTable(
  "tutor_documents",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => tutorThreads.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    content: text("content").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("tutor_documents_thread").on(table.threadId)],
);

export const passkeys = pgTable(
  "passkeys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    rpId: text("rp_id").notNull(),
    publicKey: text("public_key").notNull(),
    counter: bigint("counter", { mode: "number" }).notNull(),
    transports: text("transports").notNull(),
    createdAt: text("created_at").notNull(),
    lastUsedAt: text("last_used_at"),
  },
  (table) => [index("passkeys_account").on(table.userId, table.rpId)],
);

export const passkeyChallenges = pgTable(
  "passkey_challenges",
  {
    id: text("id").primaryKey(),
    action: text("action").notNull(),
    challenge: text("challenge").notNull(),
    sessionHash: text("session_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [index("passkey_challenges_expiry").on(table.expiresAt)],
);
