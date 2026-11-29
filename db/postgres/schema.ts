import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  doublePrecision,
  primaryKey,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
export const members = pgTable("members", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  dmEnabled: integer("dm_enabled").notNull().default(1),
  bio: text("bio").notNull().default(""),
  isMentor: integer("is_mentor").notNull().default(0),
  version: integer("version").notNull().default(1),
  email: text("email").notNull(),
  role: text("role").notNull().default("LEARNER"),
  blocked: integer("blocked").notNull().default(0),
  goal: integer("goal").notNull().default(5),
  createdAt: text("created_at").notNull(),
});
export const courses = pgTable("courses", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => members.id),
  priceVnd: integer("price_vnd").notNull().default(0),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  level: text("level").notNull(),
  color: text("color").notNull(),
  status: text("status").notNull().default("DRAFT"),
  hidden: integer("hidden").notNull().default(0),
  quizRevision: integer("quiz_revision").notNull().default(1),
  quiz: text("quiz").notNull().default("[]"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
});
export const lessons = pgTable(
  "lessons",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    content: text("content").notNull(),
    type: text("type").notNull().default("TEXT"),
    videoUrl: text("video_url"),
    required: integer("required").notNull().default(1),
    position: integer("position").notNull(),
    minutes: integer("minutes").notNull().default(10),
    version: integer("version").notNull().default(1),
  },
  (t) => [uniqueIndex("lesson_order").on(t.courseId, t.position)],
);
export const enrollments = pgTable(
  "enrollments",
  {
    lastLessonId: text("last_lesson_id").references(() => lessons.id),
    lastAccessedAt: text("last_accessed_at"),
    completedAt: text("completed_at"),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);
export const completions = pgTable(
  "completions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);
export const notes = pgTable(
  "notes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id),
    body: text("body").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);
export const attempts = pgTable("attempts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => members.id),
  courseId: text("course_id")
    .notNull()
    .references(() => courses.id),
  snapshot: text("snapshot").notNull(),
  answers: text("answers").notNull().default("{}"),
  score: doublePrecision("score"),
  status: text("status").notNull().default("IN_PROGRESS"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
  submittedAt: text("submitted_at"),
  expiresAt: text("expires_at").notNull(),
});
export const activeAttempts = pgTable(
  "active_attempts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => attempts.id),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);
export const materials = pgTable("materials", {
  status: text("status").notNull().default("READY"),
  detachedAt: text("detached_at"),
  version: integer("version").notNull().default(1),
  id: text("id").primaryKey(),
  lessonId: text("lesson_id")
    .notNull()
    .references(() => lessons.id),
  objectKey: text("object_key").notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});
export const audit = pgTable("audit", {
  reason: text("reason").notNull().default(""),
  requestId: text("request_id"),
  id: text("id").primaryKey(),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  resource: text("resource").notNull(),
  createdAt: text("created_at").notNull(),
});

export const categories = pgTable("categories", {
  name: text("name").primaryKey(),
  normalized: text("normalized").notNull().unique(),
  active: integer("active").notNull().default(1),
  version: integer("version").notNull().default(1),
});
export const questionBank = pgTable(
  "question_bank",
  {
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    id: text("id").notNull(),
    data: text("data").notNull(),
    version: integer("version").notNull().default(1),
    archived: integer("archived").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.id] })],
);
export const quizRevisions = pgTable(
  "quiz_revisions",
  {
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    revision: integer("revision").notNull(),
    questions: text("questions").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.revision] })],
);
export const retiredObjects = pgTable("retired_objects", {
  objectKey: text("object_key").primaryKey(),
  deleteAfter: text("delete_after").notNull(),
});

export const learningPreferences = pgTable("learning_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => members.id),
  timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
  remindersEnabled: integer("reminders_enabled").notNull().default(1),
  version: integer("version").notNull().default(1),
});
export const learningGoals = pgTable(
  "learning_goals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    targetDate: text("target_date").notNull(),
    weeklyMinutes: integer("weekly_minutes").notNull(),
    timezone: text("timezone").notNull(),
    status: text("status").notNull().default("ACTIVE"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("goals_user_status").on(t.userId, t.status)],
);
export const studySessions = pgTable(
  "study_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    goalId: text("goal_id")
      .notNull()
      .references(() => learningGoals.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    lessonId: text("lesson_id").references(() => lessons.id),
    title: text("title").notNull(),
    startsAt: text("starts_at").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    timezone: text("timezone").notNull(),
    reminderMinutes: integer("reminder_minutes").notNull().default(15),
    reminderAt: text("reminder_at").notNull(),
    status: text("status").notNull().default("PLANNED"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("sessions_user_start").on(t.userId, t.startsAt),
    index("sessions_due").on(t.userId, t.status, t.reminderAt),
  ],
);
export const discussionPosts = pgTable(
  "discussion_posts",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    title: text("title").notNull(),
    body: text("body").notNull(),
    deleted: integer("deleted").notNull().default(0),
    hidden: integer("hidden").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("posts_course_date").on(t.courseId, t.createdAt),
    index("posts_user_rate").on(t.userId, t.createdAt),
  ],
);
export const discussionComments = pgTable(
  "discussion_comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => discussionPosts.id),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    body: text("body").notNull(),
    deleted: integer("deleted").notNull().default(0),
    hidden: integer("hidden").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("comments_post_date").on(t.postId, t.createdAt),
    index("comments_user_rate").on(t.userId, t.createdAt),
  ],
);
export const discussionReports = pgTable(
  "discussion_reports",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("OPEN"),
    resolutionReason: text("resolution_reason"),
    reviewerId: text("reviewer_id").references(() => members.id),
    reviewedAt: text("reviewed_at"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("one_open_report")
      .on(t.userId, t.targetType, t.targetId)
      .where(sql`status = 'OPEN'`),
    index("reports_status_date").on(t.status, t.createdAt),
  ],
);
export const learningNotifications = pgTable(
  "learning_notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    kind: text("kind").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link").notNull(),
    sessionId: text("session_id").references(() => studySessions.id),
    postId: text("post_id").references(() => discussionPosts.id),
    commentId: text("comment_id").references(() => discussionComments.id),
    readAt: text("read_at"),
    invalidated: integer("invalidated").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("notifications_user_date").on(t.userId, t.invalidated, t.createdAt),
  ],
);

// Device credentials and transient deliveries are intentionally excluded from backups.
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    label: text("label").notNull(),
    createdAt: text("created_at").notNull(),
    lastSuccessAt: text("last_success_at"),
    lastStatus: integer("last_status"),
    testAfter: text("test_after"),
  },
  (t) => [index("push_user").on(t.userId)],
);
export const pushDeliveries = pgTable(
  "push_deliveries",
  {
    notificationId: text("notification_id")
      .notNull()
      .references(() => learningNotifications.id, { onDelete: "cascade" }),
    subscriptionId: text("subscription_id")
      .notNull()
      .references(() => pushSubscriptions.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("PENDING"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: text("next_attempt_at").notNull(),
    lastStatus: integer("last_status"),
  },
  (t) => [
    primaryKey({ columns: [t.notificationId, t.subscriptionId] }),
    index("push_due").on(t.status, t.nextAttemptAt),
  ],
);

export const courseQuizzes = pgTable(
  "course_quizzes",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    status: text("status").notNull().default("DRAFT"),
    questions: text("questions").notNull().default("[]"),
    revision: integer("revision").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("course_quiz_course").on(t.courseId)],
);
export const namedQuizRevisions = pgTable(
  "named_quiz_revisions",
  {
    quizId: text("quiz_id")
      .notNull()
      .references(() => courseQuizzes.id),
    revision: integer("revision").notNull(),
    questions: text("questions").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.quizId, t.revision] })],
);
export const namedQuizAttempts = pgTable(
  "named_quiz_attempts",
  {
    id: text("id").primaryKey(),
    quizId: text("quiz_id")
      .notNull()
      .references(() => courseQuizzes.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    revision: integer("revision").notNull(),
    snapshot: text("snapshot").notNull(),
    answers: text("answers").notNull().default("{}"),
    score: doublePrecision("score"),
    status: text("status").notNull().default("IN_PROGRESS"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    expiresAt: text("expires_at").notNull(),
    submittedAt: text("submitted_at"),
  },
  (t) => [
    uniqueIndex("one_active_named_attempt")
      .on(t.userId, t.quizId)
      .where(sql`status = 'IN_PROGRESS'`),
    index("named_attempt_user").on(t.userId, t.createdAt),
  ],
);
export const mentorProfiles = pgTable("mentor_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => members.id),
  headline: text("headline").notNull(),
  expertise: text("expertise").notNull(),
  biography: text("biography").notNull(),
  timezone: text("timezone").notNull(),
  active: integer("active").notNull().default(1),
  version: integer("version").notNull().default(1),
  updatedAt: text("updated_at").notNull(),
});
export const mentorSlots = pgTable(
  "mentor_slots",
  {
    id: text("id").primaryKey(),
    mentorId: text("mentor_id")
      .notNull()
      .references(() => members.id),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at").notNull(),
    timezone: text("timezone").notNull(),
    status: text("status").notNull().default("OPEN"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("mentor_slots_date").on(t.mentorId, t.startsAt)],
);
export const mentorBookings = pgTable(
  "mentor_bookings",
  {
    id: text("id").primaryKey(),
    slotId: text("slot_id")
      .notNull()
      .references(() => mentorSlots.id),
    mentorId: text("mentor_id")
      .notNull()
      .references(() => members.id),
    studentId: text("student_id")
      .notNull()
      .references(() => members.id),
    goal: text("goal").notNull(),
    status: text("status").notNull().default("REQUESTED"),
    expiresAt: text("expires_at").notNull(),
    meetingUrl: text("meeting_url"),
    reason: text("reason").notNull().default(""),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("one_reserved_mentor_slot")
      .on(t.slotId)
      .where(sql`status IN ('REQUESTED','CONFIRMED')`),
    index("booking_student").on(t.studentId, t.createdAt),
    index("booking_mentor").on(t.mentorId, t.createdAt),
  ],
);
export const mentorFeedback = pgTable("mentor_feedback", {
  bookingId: text("booking_id")
    .primaryKey()
    .references(() => mentorBookings.id),
  studentId: text("student_id")
    .notNull()
    .references(() => members.id),
  mentorId: text("mentor_id")
    .notNull()
    .references(() => members.id),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  createdAt: text("created_at").notNull(),
});
export const operationRuns = pgTable("operation_runs", {
  id: text("id").primaryKey(),
  actor: text("actor").notNull(),
  status: text("status").notNull(),
  summary: text("summary").notNull(),
  createdAt: text("created_at").notNull(),
});
export const operationLeases = pgTable("operation_leases", {
  key: text("key").primaryKey(),
  token: text("token").notNull(),
  expiresAt: text("expires_at").notNull(),
});
export const backups = pgTable("backups", {
  id: text("id").primaryKey(),
  createdBy: text("created_by").notNull(),
  schemaVersion: integer("schema_version").notNull().default(1),
  status: text("status").notNull(),
  objectKey: text("object_key"),
  manifestHash: text("manifest_hash"),
  fileCount: integer("file_count").notNull().default(0),
  recordCount: integer("record_count").notNull().default(0),
  message: text("message").notNull().default(""),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
});
export const restorePreviews = pgTable("restore_previews", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => members.id),
  backupId: text("backup_id")
    .notNull()
    .references(() => backups.id),
  manifestHash: text("manifest_hash").notNull(),
  expiresAt: text("expires_at").notNull(),
  used: integer("used").notNull().default(0),
});

export const labExercises = pgTable(
  "lab_exercises",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    instructions: text("instructions").notNull(),
    starterCode: text("starter_code").notNull(),
    cases: text("cases").notNull(),
    status: text("status").notNull().default("DRAFT"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("lab_course").on(t.courseId)],
);
export const labRuns = pgTable(
  "lab_runs",
  {
    id: text("id").primaryKey(),
    labId: text("lab_id")
      .notNull()
      .references(() => labExercises.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    labVersion: integer("lab_version").notNull(),
    snapshot: text("snapshot").notNull(),
    sourceCode: text("source_code").notNull(),
    tokens: text("tokens").notNull().default("[]"),
    results: text("results").notNull().default("[]"),
    status: text("status").notNull().default("SUBMITTING"),
    message: text("message").notNull().default(""),
    score: integer("score"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (t) => [
    uniqueIndex("one_active_lab_run")
      .on(t.userId, t.labId)
      .where(sql`status IN ('SUBMITTING','RUNNING')`),
    index("lab_runs_user").on(t.userId, t.createdAt),
  ],
);

export const authAccounts = pgTable("auth_accounts", {
  userId: text("user_id")
    .primaryKey()
    .references(() => members.id),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  status: text("status").notNull().default("PENDING"),
  approvedBy: text("approved_by"),
  approvedAt: text("approved_at"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
});
export const authSessions = pgTable(
  "auth_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => authAccounts.userId),
    credentialVersion: integer("credential_version").notNull(),
    createdAt: text("created_at").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (t) => [index("auth_sessions_user").on(t.userId)],
);
export const recoveryCodes = pgTable(
  "auth_recovery_codes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => authAccounts.userId),
    codeHash: text("code_hash").notNull(),
    usedAt: text("used_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.codeHash] })],
);
export const authRateLimits = pgTable("auth_rate_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  expiresAt: text("expires_at").notNull(),
});
export const paymentOrders = pgTable(
  "payment_orders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("VND"),
    provider: text("provider").notNull().default("SIMULATED"),
    status: text("status").notNull().default("PENDING"),
    providerTransaction: text("provider_transaction"),
    responseCode: text("response_code"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    expiresAt: text("expires_at").notNull(),
    paidAt: text("paid_at"),
  },
  (t) => [
    index("orders_user").on(t.userId, t.createdAt),
    uniqueIndex("order_provider_transaction").on(t.providerTransaction),
  ],
);
export const certificates = pgTable(
  "certificates",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    learnerName: text("learner_name").notNull(),
    courseTitle: text("course_title").notNull(),
    score: integer("score").notNull(),
    requiredCount: integer("required_count").notNull(),
    issuedAt: text("issued_at").notNull(),
    shared: integer("shared").notNull().default(0),
    revokedAt: text("revoked_at"),
    revocationReason: text("revocation_reason"),
    version: integer("version").notNull().default(1),
  },
  (t) => [uniqueIndex("one_certificate_per_course").on(t.userId, t.courseId)],
);
export const conversations = pgTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    participantA: text("participant_a")
      .notNull()
      .references(() => members.id),
    participantB: text("participant_b")
      .notNull()
      .references(() => members.id),
    lastMessageAt: text("last_message_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("one_course_conversation").on(
      t.courseId,
      t.participantA,
      t.participantB,
    ),
  ],
);
export const directMessages = pgTable(
  "direct_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id),
    senderId: text("sender_id")
      .notNull()
      .references(() => members.id),
    body: text("body").notNull(),
    deleted: integer("deleted").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    readAt: text("read_at"),
  },
  (t) => [
    index("messages_conversation_date").on(t.conversationId, t.createdAt),
  ],
);
export const conversationBlocks = pgTable(
  "conversation_blocks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    blockedUserId: text("blocked_user_id")
      .notNull()
      .references(() => members.id),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.blockedUserId] })],
);
export const communityFiles = pgTable(
  "community_files",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    ownerId: text("owner_id")
      .notNull()
      .references(() => members.id),
    postId: text("post_id").references(() => discussionPosts.id),
    messageId: text("message_id").references(() => directMessages.id),
    objectKey: text("object_key").notNull(),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    status: text("status").notNull().default("PENDING"),
    reviewedBy: text("reviewed_by"),
    reviewReason: text("review_reason").notNull().default(""),
    scanResult: text("scan_result"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    detachedAt: text("detached_at"),
  },
  (t) => [index("community_file_status").on(t.status, t.createdAt)],
);

export const authEmailVerifications = pgTable("auth_email_verifications", {
  userId: text("user_id")
    .primaryKey()
    .references(() => authAccounts.userId),
  email: text("email").notNull(),
  verifiedAt: text("verified_at").notNull(),
});
export const emailTokens = pgTable(
  "email_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => authAccounts.userId),
    email: text("email").notNull(),
    purpose: text("purpose").notNull(),
    credentialVersion: integer("credential_version").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
    usedAt: text("used_at"),
  },
  (t) => [
    index("email_tokens_user").on(t.userId, t.purpose),
    index("email_tokens_expiry").on(t.expiresAt),
    check(
      "email_token_purpose",
      sql`${t.purpose} IN ('VERIFY','RESET','LOGIN')`,
    ),
  ],
);
export const tutorThreads = pgTable(
  "tutor_threads",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("tutor_threads_user_course").on(t.userId, t.courseId, t.updatedAt),
  ],
);
export const tutorMessages = pgTable(
  "tutor_messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => tutorThreads.id, { onDelete: "cascade" }),
    requestId: text("request_id").notNull(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    citations: text("citations").notNull(),
    mode: text("mode").notNull().default("EXTRACTIVE_SEARCH"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("tutor_message_request").on(t.threadId, t.requestId)],
);

// Recent model calls are retained for quota enforcement, outside backup snapshots.
export const tutorAiCalls = pgTable(
  "tutor_ai_calls",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    threadId: text("thread_id").notNull(),
    threadVersion: integer("thread_version").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("tutor_ai_time").on(t.createdAt),
    index("tutor_ai_user_time").on(t.userId, t.createdAt),
    index("tutor_ai_thread_version").on(
      t.threadId,
      t.threadVersion,
      t.createdAt,
    ),
  ],
);

export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    fromUserId: text("from_user_id").references(() => members.id),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => members.id),
    courseId: text("course_id").references(() => courses.id),
    amountVnd: integer("amount_vnd").notNull(),
    actorId: text("actor_id").references(() => members.id),
    reason: text("reason").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("wallet_recipient").on(t.toUserId, t.createdAt),
    index("wallet_sender").on(t.fromUserId, t.createdAt),
    uniqueIndex("wallet_welcome_once")
      .on(t.toUserId)
      .where(sql`${t.kind} = 'WELCOME'`),
    uniqueIndex("wallet_course_purchase_once")
      .on(t.fromUserId, t.courseId)
      .where(sql`${t.kind} = 'PURCHASE'`),
    check(
      "wallet_positive_amount",
      sql`${t.amountVnd} BETWEEN 1 AND 100000000`,
    ),
    check(
      "wallet_transaction_shape",
      sql`
    (${t.kind} = 'WELCOME' AND ${t.fromUserId} IS NULL AND ${t.courseId} IS NULL AND ${t.actorId} IS NULL)
    OR (${t.kind} = 'GRANT' AND ${t.fromUserId} IS NULL AND ${t.courseId} IS NULL AND ${t.actorId} IS NOT NULL)
    OR (${t.kind} = 'PURCHASE' AND ${t.fromUserId} IS NOT NULL AND ${t.fromUserId} <> ${t.toUserId}
      AND ${t.courseId} IS NOT NULL AND ${t.actorId} IS NULL)
  `,
    ),
  ],
);

export const courseReviewEvents = pgTable(
  "course_review_events",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id").notNull(),
    courseTitle: text("course_title").notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => members.id),
    actorId: text("actor_id")
      .notNull()
      .references(() => members.id),
    kind: text("kind").notNull(),
    reason: text("reason").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("reviews_course_time").on(t.courseId, t.createdAt),
    index("reviews_owner_time").on(t.ownerId, t.createdAt),
    check(
      "review_event_kind",
      sql`${t.kind} IN ('SUBMITTED','APPROVED','REJECTED','WITHDRAWN','ARCHIVED')`,
    ),
  ],
);

export const walletTopups = pgTable(
  "wallet_topups",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => members.id),
    requestId: text("request_id").notNull(),
    amountVnd: integer("amount_vnd").notNull(),
    status: text("status").notNull().default("PENDING"),
    createdAt: text("created_at").notNull(),
    decidedAt: text("decided_at"),
    decidedBy: text("decided_by").references(() => members.id),
    reason: text("reason"),
  },
  (t) => [
    uniqueIndex("wallet_topup_request").on(t.userId, t.requestId),
    uniqueIndex("wallet_topup_pending_user")
      .on(t.userId)
      .where(sql`${t.status} = 'PENDING'`),
    index("wallet_topup_status_time").on(t.status, t.createdAt),
    check("wallet_topup_amount", sql`${t.amountVnd} BETWEEN 1 AND 1000000`),
    check(
      "wallet_topup_decision",
      sql`
      (${t.status} = 'PENDING' AND ${t.decidedAt} IS NULL AND ${t.decidedBy} IS NULL AND ${t.reason} IS NULL)
      OR (${t.status} IN ('APPROVED','REJECTED') AND ${t.decidedAt} IS NOT NULL AND ${t.decidedBy} <> ${t.userId} AND ${t.decidedBy} IS NOT NULL AND ${t.reason} IS NOT NULL)
    `,
    ),
  ],
);

export const tutorMessageSources = pgTable("tutor_message_sources", {
  messageId: text("message_id")
    .primaryKey()
    .references(() => tutorMessages.id, { onDelete: "cascade" }),
  documentIds: text("document_ids").notNull(),
});

export const tutorDeletions = pgTable(
  "tutor_deletions",
  {
    kind: text("kind").notNull(),
    id: text("id").notNull(),
    threadId: text("thread_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.id] }),
    index("tutor_deletions_thread").on(t.threadId, t.kind),
    check("tutor_deletion_kind", sql`${t.kind} IN ('THREAD','DOCUMENT')`),
  ],
);
