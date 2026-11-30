import assert from "node:assert/strict";
export async function runAdvancedChecks({
  request,
  ok,
  database,
  owner,
  files,
}) {
  const student = {
      userId: "advanced-student",
      displayName: "Học viên mới",
      email: "advanced-student@example.test",
    },
    mentor = {
      userId: "advanced-mentor",
      displayName: "Mentor thử nghiệm",
      email: "advanced-mentor@example.test",
    },
    stranger = {
      userId: "advanced-stranger",
      displayName: "Khách khác",
      email: "advanced-stranger@example.test",
    };
  const row = (t, id) =>
    database.prepare(`SELECT * FROM ${t} WHERE id=?`).get(id);
  for (const u of [student, mentor, stranger])
    ok("create advanced test identity " + u.userId, await request(u, "state"));
  ok(
    "profile saves biography",
    await request(student, "profile", {
      name: "Người học mới",
      bio: "Muốn học lập trình và cloud",
      goal: 6,
    }),
  );
  assert.equal(
    row("members", student.userId).bio,
    "Muốn học lập trình và cloud",
  );
  ok("learner cannot list accounts", await request(student, "members"), 403);
  let m = row("members", mentor.userId);
  ok(
    "admin grants independent mentor capability",
    await request(owner, "member-manage", {
      id: m.id,
      version: m.version,
      role: "LEARNER",
      blocked: false,
      is_mentor: true,
      reason: "Cấp quyền cho mentor kiểm thử",
    }),
  );
  ok(
    "stale member update rejected",
    await request(owner, "member-manage", {
      id: m.id,
      version: m.version,
      role: "LEARNER",
      blocked: false,
      is_mentor: false,
      reason: "Thao tác đồng thời kiểm thử",
    }),
    409,
  );
  const accounts = ok(
    "account search and role filter",
    await request(
      owner,
      "members?q=advanced-mentor&role=LEARNER&status=ACTIVE",
    ),
  );
  assert.equal(accounts.total, 1);
  assert.equal(accounts.rows[0].is_mentor, 1);
  m = row("members", mentor.userId);
  ok(
    "admin cannot grant ADMIN to another member",
    await request(owner, "member-manage", {
      id: m.id,
      version: m.version,
      role: "ADMIN",
      blocked: false,
      is_mentor: true,
      reason: "Thử nâng quyền trái phép",
    }),
    422,
  );
  async function setMentorCapability(enabled) {
    const member = row("members", mentor.userId);
    ok(
      enabled ? "restore mentor capability" : "revoke mentor capability",
      await request(owner, "member-manage", {
        id: member.id,
        version: member.version,
        role: "LEARNER",
        blocked: false,
        is_mentor: enabled,
        reason: "Thay đổi quyền mentor",
      }),
    );
  }
  const c = ok(
    "create advanced quiz course",
    await request(owner, "course-save", {
      title: "Khóa kiểm thử nhiều bài luyện",
      description: "Nội dung cho kiểm thử quiz và tra cứu",
      category: "Công nghệ",
      level: "Cơ bản",
    }),
    201,
  );
  const l = ok(
    "create searchable lesson",
    await request(owner, "lesson-save", {
      course_id: c.id,
      title: "Biến và hàm trong lập trình",
      content:
        "Biến số\nBiến lưu trữ dữ liệu trong bộ nhớ.\n\nHàm\nHàm gom nhiều lệnh để tái sử dụng.",
      minutes: 10,
      required: true,
    }),
    201,
  );
  const question = {
    id: "advanced-q1",
    prompt: "Biến dùng để làm gì?",
    options: ["Lưu dữ liệu", "Xóa bộ nhớ"],
    correct: 0,
    explanation: "Biến lưu dữ liệu.",
    lesson_id: l.id,
  };
  const q1 = ok(
    "create first named quiz",
    await request(owner, "named-quiz-save", {
      course_id: c.id,
      title: "Ôn tập biến số",
    }),
    201,
  );
  let q = row("course_quizzes", q1.id);
  ok(
    "reject invalid quiz",
    await request(owner, "named-quiz-save", {
      id: q.id,
      course_id: c.id,
      title: q.title,
      version: q.version,
      questions: [],
    }),
    422,
  );
  ok(
    "save named quiz revision",
    await request(owner, "named-quiz-save", {
      id: q.id,
      course_id: c.id,
      title: q.title,
      version: q.version,
      questions: [question],
    }),
  );
  q = row("course_quizzes", q.id);
  ok(
    "publish first named quiz",
    await request(owner, "named-quiz-status", {
      id: q.id,
      version: q.version,
      status: "PUBLISHED",
    }),
  );
  const q2 = ok(
    "create independent second quiz",
    await request(owner, "named-quiz-save", {
      course_id: c.id,
      title: "Ôn tập hàm",
    }),
    201,
  );
  q = row("course_quizzes", q2.id);
  ok(
    "save second quiz",
    await request(owner, "named-quiz-save", {
      id: q.id,
      course_id: c.id,
      title: q.title,
      version: q.version,
      questions: [{ ...question, id: "advanced-q2" }],
    }),
  );
  q = row("course_quizzes", q.id);
  ok(
    "publish second quiz",
    await request(owner, "named-quiz-status", {
      id: q.id,
      version: q.version,
      status: "PUBLISHED",
    }),
  );
  ok(
    "course publication accepts a named quiz without default quiz",
    await request(owner, "course-status", {
      course_id: c.id,
      status: "PUBLISHED",
      version: row("courses", c.id).version,
    }),
  );
  ok(
    "unenrolled named attempt blocked",
    await request(student, "named-quiz-start", { quiz_id: q1.id }),
    403,
  );
  ok(
    "unenrolled source lookup blocked",
    await request(student, `material-search?course_id=${c.id}&q=bien`),
    403,
  );
  ok(
    "enroll advanced student",
    await request(student, "enroll", { course_id: c.id }),
  );
  const qs = ok(
    "learner sees both published quizzes without answers",
    await request(student, "course-quizzes/" + c.id),
  );
  assert.equal(qs.quizzes.length, 2);
  assert.equal(qs.quizzes[0].questions, undefined);
  ok(
    "student cannot author named quiz",
    await request(student, "named-quiz/" + q1.id),
    403,
  );
  let a1 = ok(
    "start redacted named attempt",
    await request(student, "named-quiz-start", { quiz_id: q1.id }),
    201,
  );
  assert.equal(a1.questions[0].correct, undefined);
  assert.equal(a1.snapshot, undefined);
  const same = ok(
    "resume same named attempt",
    await request(student, "named-quiz-start", { quiz_id: q1.id }),
  );
  assert.equal(same.id, a1.id);
  const a2 = ok(
    "separate quiz has separate active attempt",
    await request(student, "named-quiz-start", { quiz_id: q2.id }),
    201,
  );
  assert.notEqual(a2.id, a1.id);
  ok(
    "another learner cannot read attempt",
    await request(stranger, "named-attempt/" + a1.id),
    404,
  );
  ok(
    "answers reject foreign question",
    await request(student, "named-answers", {
      attempt_id: a1.id,
      version: a1.version,
      answers: { wrong: 0 },
    }),
    422,
  );
  const saved = ok(
    "persist named answers",
    await request(student, "named-answers", {
      attempt_id: a1.id,
      version: a1.version,
      answers: { [question.id]: 0 },
    }),
  );
  ok(
    "stale named answer write rejected",
    await request(student, "named-answers", {
      attempt_id: a1.id,
      version: a1.version,
      answers: { [question.id]: 1 },
    }),
    409,
  );
  a1 = saved;
  q = row("course_quizzes", q1.id);
  ok(
    "edit live quiz creates immutable new revision",
    await request(owner, "named-quiz-save", {
      id: q.id,
      course_id: c.id,
      title: q.title,
      version: q.version,
      questions: [
        { ...question, correct: 1, explanation: "Đáp án mới cho revision mới" },
      ],
    }),
  );
  const result = ok(
    "grade persisted snapshot rather than injected answers",
    await request(student, "named-submit", {
      attempt_id: a1.id,
      version: a1.version,
      answers: { [question.id]: 1 },
    }),
  );
  assert.equal(result.score, 100);
  assert.equal(result.questions[0].correct, 0);
  assert.equal(result.revision, 1);
  assert.equal(
    ok(
      "named submit is idempotent",
      await request(student, "named-submit", { attempt_id: a1.id, version: 0 }),
    ).score,
    100,
  );
  const history = ok(
    "history merges named quiz attempts",
    await request(student, "state"),
  );
  assert.equal(history.history.find((h) => h.id === a1.id).kind, "named");
  q = row("course_quizzes", q1.id);
  ok(
    "archive named quiz",
    await request(owner, "named-quiz-status", {
      id: q.id,
      version: q.version,
      status: "ARCHIVED",
    }),
  );
  ok(
    "archived quiz refuses new attempts",
    await request(student, "named-quiz-start", { quiz_id: q.id }),
    403,
  );
  ok(
    "submitted named history survives quiz archive",
    await request(student, "named-attempt/" + a1.id),
  );
  const found = ok(
    "accent-insensitive source lookup returns grounded extracts",
    await request(
      student,
      `material-search?course_id=${c.id}&q=bien%20du%20lieu`,
    ),
  );
  assert.equal(found.mode, "EXTRACTIVE_SEARCH");
  assert.equal(found.results[0].lesson_id, l.id);
  assert.ok(found.results[0].excerpt.includes("Biến"));
  assert.equal(found.results[0].course_id, c.id);
  assert.equal(
    ok(
      "unknown terms return no fabricated answer",
      await request(
        student,
        `material-search?course_id=${c.id}&q=xyzunfindable`,
      ),
    ).results.length,
    0,
  );
  ok(
    "stop-word-only search rejected",
    await request(student, `material-search?course_id=${c.id}&q=la%20gi`),
    422,
  );
  ok(
    "learner cannot create mentor profile before capability",
    await request(student, "mentor-profile", {}),
    403,
  );
  const profile = {
    headline: "Đồng hành cùng người mới",
    expertise: "Lập trình web và cloud",
    biography: "Giúp người học hiểu bài và chọn lộ trình học tập phù hợp.",
    timezone: "Asia/Ho_Chi_Minh",
    version: 0,
  };
  ok(
    "enabled mentor saves professional profile",
    await request(mentor, "mentor-profile", profile),
  );
  const directory = ok(
    "anonymous mentor directory is public",
    await request(null, "mentor-directory"),
  );
  const publicMentor = directory.profiles.find(
    (x) => x.user_id === mentor.userId,
  );
  assert.ok(publicMentor);
  assert.equal(publicMentor.email, undefined);
  assert.equal(publicMentor.bio, undefined);
  const start = new Date(Date.now() + 48 * 3600000).toISOString(),
    end = new Date(Date.now() + 49 * 3600000).toISOString();
  const slot = ok(
    "mentor opens future slot",
    await request(mentor, "mentor-slot", {
      starts_at: start,
      ends_at: end,
      timezone: "Asia/Ho_Chi_Minh",
    }),
    201,
  );
  ok(
    "overlapping mentor slot rejected",
    await request(mentor, "mentor-slot", {
      starts_at: start,
      ends_at: end,
      timezone: "Asia/Ho_Chi_Minh",
    }),
    409,
  );
  ok(
    "mentor cannot book themselves",
    await request(mentor, "mentor-book", {
      slot_id: slot.id,
      version: 1,
      goal: "Tư vấn học lập trình",
    }),
    422,
  );
  let booking = ok(
    "student requests mentor slot",
    await request(student, "mentor-book", {
      slot_id: slot.id,
      version: 1,
      goal: "Tư vấn cách học lập trình",
    }),
    201,
  );
  ok(
    "second student cannot double book",
    await request(stranger, "mentor-book", {
      slot_id: slot.id,
      version: 2,
      goal: "Tư vấn học cloud",
    }),
    409,
  );
  const outsiders = ok(
    "unrelated admin cannot see private appointments",
    await request(owner, "mentor-center"),
  );
  assert.ok(!outsiders.bookings.some((b) => b.id === booking.id));
  ok(
    "unrelated user cannot act on booking",
    await request(stranger, "mentor-booking-action", {
      id: booking.id,
      version: 1,
      action: "CANCEL",
      reason: "Lý do riêng tư",
    }),
    403,
  );
  ok(
    "student cannot confirm booking",
    await request(student, "mentor-booking-action", {
      id: booking.id,
      version: 1,
      action: "CONFIRM",
      meeting_url: "https://meet.example.test/private-room",
    }),
    403,
  );
  await setMentorCapability(false);
  ok(
    "revoked mentor cannot reject a pending booking",
    await request(mentor, "mentor-booking-action", {
      id: booking.id,
      version: 1,
      action: "REJECT",
      reason: "Không thể tham gia",
    }),
    403,
  );
  assert.equal(row("mentor_bookings", booking.id).status, "REQUESTED");
  await setMentorCapability(true);
  ok(
    "non-HTTPS meeting rejected",
    await request(mentor, "mentor-booking-action", {
      id: booking.id,
      version: 1,
      action: "CONFIRM",
      meeting_url: "http://meet.example.test/private-room",
    }),
    422,
  );
  ok(
    "mentor confirms with private meeting",
    await request(mentor, "mentor-booking-action", {
      id: booking.id,
      version: 1,
      action: "CONFIRM",
      meeting_url: "https://meet.example.test/private-room",
    }),
  );
  const center = ok(
    "participant can see meeting link",
    await request(student, "mentor-center"),
  );
  assert.equal(
    center.bookings.find((b) => b.id === booking.id).meeting_url,
    "https://meet.example.test/private-room",
  );
  const publicAfter = ok(
    "public directory never returns meeting or goal",
    await request(null, "mentor-directory?mentor=" + mentor.userId),
  );
  assert.ok(!JSON.stringify(publicAfter).includes("private-room"));
  assert.equal(publicAfter.slots.length, 0);
  ok(
    "cannot complete before scheduled end",
    await request(mentor, "mentor-booking-action", {
      id: booking.id,
      version: 2,
      action: "COMPLETE",
    }),
    409,
  );
  ok(
    "student cancels confirmed booking",
    await request(student, "mentor-booking-action", {
      id: booking.id,
      version: 2,
      action: "CANCEL",
      reason: "Tôi cần đổi thời gian học",
    }),
  );
  assert.equal(row("mentor_slots", slot.id).status, "OPEN");
  const rebook = ok(
    "slot released for new booking",
    await request(stranger, "mentor-book", {
      slot_id: slot.id,
      version: row("mentor_slots", slot.id).version,
      goal: "Học cloud và kiểm thử hệ thống",
    }),
    201,
  );
  database
    .prepare("UPDATE mentor_bookings SET expires_at=? WHERE id=?")
    .run(new Date(Date.now() - 1000).toISOString(), rebook.id);
  ok(
    "request expiration runs without student browser",
    await request(owner, "operations-run", { backup_if_due: false }),
  );
  assert.equal(row("mentor_bookings", rebook.id).status, "EXPIRED");
  assert.equal(row("mentor_slots", slot.id).status, "OPEN");
  const final = ok(
    "book released slot again",
    await request(student, "mentor-book", {
      slot_id: slot.id,
      version: row("mentor_slots", slot.id).version,
      goal: "Học cách hoàn thành đồ án",
    }),
    201,
  );
  ok(
    "confirm final appointment",
    await request(mentor, "mentor-booking-action", {
      id: final.id,
      version: 1,
      action: "CONFIRM",
      meeting_url: "https://meet.example.test/room",
    }),
  );
  database
    .prepare("UPDATE mentor_slots SET starts_at=?,ends_at=? WHERE id=?")
    .run(
      new Date(Date.now() - 7200000).toISOString(),
      new Date(Date.now() - 3600000).toISOString(),
      slot.id,
    );
  await setMentorCapability(false);
  ok(
    "revoked mentor cannot complete a confirmed booking",
    await request(mentor, "mentor-booking-action", {
      id: final.id,
      version: 2,
      action: "COMPLETE",
    }),
    403,
  );
  assert.equal(row("mentor_bookings", final.id).status, "CONFIRMED");
  await setMentorCapability(true);
  ok(
    "mentor completes past confirmed session",
    await request(mentor, "mentor-booking-action", {
      id: final.id,
      version: 2,
      action: "COMPLETE",
    }),
  );
  ok(
    "nonstudent cannot review",
    await request(mentor, "mentor-feedback", {
      id: final.id,
      rating: 5,
      comment: "Kiểm thử đánh giá",
    }),
    404,
  );
  ok(
    "student leaves one feedback",
    await request(student, "mentor-feedback", {
      id: final.id,
      rating: 5,
      comment: "Rõ ràng, dễ hiểu",
    }),
  );
  ok(
    "duplicate feedback rejected",
    await request(student, "mentor-feedback", { id: final.id, rating: 4 }),
    409,
  );
  assert.equal(
    ok(
      "directory aggregates ratings safely",
      await request(null, "mentor-directory?mentor=" + mentor.userId),
    ).profiles[0].rating,
    5,
  );
  ok(
    "learner cannot access operations or backup",
    await request(student, "operations"),
    403,
  );
  ok(
    "learner cannot run operations",
    await request(student, "operations-run", {}),
    403,
  );
  ok(
    "backup disabled without encryption key",
    await request(owner, "backup-create", {}),
    503,
  );
  globalThis.__mohocTest.env.BACKUP_ENCRYPTION_KEY = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64");
  const backup = ok(
    "backup creates encrypted snapshot and file copies",
    await request(owner, "backup-create", {}),
    201,
  );
  assert.ok(backup.file_count > 0);
  const backupRow = row("backups", backup.id);
  assert.equal(backupRow.status, "READY");
  const encrypted = files.get(backupRow.object_key);
  assert.ok(!new TextDecoder().decode(encrypted).includes("Người học mới"));
  ok(
    "encrypted manifest download requires admin",
    await request(student, "backup-download/" + backup.id),
    403,
  );
  ok(
    "admin downloads encrypted manifest",
    await request(owner, "backup-download/" + backup.id),
  );
  const preview = ok(
    "owner previews restore counts",
    await request(owner, "backup-preview", { id: backup.id }),
  );
  assert.ok(
    preview.tables.find((t) => t.table === "mentor_bookings").count >= 3,
  );
  ok(
    "restore requires exact confirmation",
    await request(owner, "backup-restore", {
      preview_id: preview.preview_id,
      confirmation: "yes",
    }),
    409,
  );
  ok(
    "changed profile after snapshot",
    await request(student, "profile", {
      name: "Thay đổi sau sao lưu",
      bio: "Thay đổi sau snapshot",
      goal: 3,
    }),
  );
  const late = {
    userId: "created-after-backup",
    displayName: "Người đến sau",
    email: "late@example.test",
  };
  ok("new identity after snapshot", await request(late, "state"));
  // Leave an unrelated restore preview to prove restoring does not retain an invalid FK.
  database
    .prepare(
      "INSERT INTO restore_previews(id,user_id,backup_id,manifest_hash,expires_at) VALUES(?,?,?,?,?)",
    )
    .run(
      "late-preview",
      late.userId,
      backup.id,
      backupRow.manifest_hash,
      new Date(Date.now() + 10000).toISOString(),
    );
  const originalKey = database
    .prepare(
      "SELECT object_key FROM materials UNION SELECT object_key FROM retired_objects",
    )
    .get().object_key;
  const original = Uint8Array.from(files.get(originalKey));
  files.delete(originalKey);
  ok(
    "atomic restore restores database and missing object",
    await request(owner, "backup-restore", {
      preview_id: preview.preview_id,
      confirmation: "KHOI PHUC",
    }),
  );
  assert.equal(row("members", student.userId).name, "Người học mới");
  assert.equal(row("members", late.userId), undefined);
  assert.deepEqual(files.get(originalKey), original);
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  ok(
    "restore preview cannot be reused",
    await request(owner, "backup-restore", {
      preview_id: preview.preview_id,
      confirmation: "KHOI PHUC",
    }),
    409,
  );
  const corruptPreview = ok(
    "another restore preview",
    await request(owner, "backup-preview", { id: backup.id }),
  );
  const originalManifest = Uint8Array.from(files.get(backupRow.object_key));
  files.set(backupRow.object_key, new TextEncoder().encode("tampered"));
  ok(
    "tampered backup rejected before mutation",
    await request(owner, "backup-restore", {
      preview_id: corruptPreview.preview_id,
      confirmation: "KHOI PHUC",
    }),
    422,
  );
  assert.equal(row("members", student.userId).name, "Người học mới");
  files.set(backupRow.object_key, originalManifest);
  database
    .prepare("INSERT INTO operation_leases VALUES(?,?,?)")
    .run(
      "operations",
      "another-operation",
      new Date(Date.now() + 60000).toISOString(),
    );
  ok(
    "concurrent operation lease blocks backup",
    await request(owner, "backup-create", {}),
    409,
  );
  database.prepare("DELETE FROM operation_leases WHERE key='operations'").run();
  const lockPreview = ok(
    "prepare restore lock check",
    await request(owner, "backup-preview", { id: backup.id }),
  );
  database
    .prepare("INSERT INTO operation_leases VALUES(?,?,?)")
    .run(
      "request:in-flight",
      "in-flight",
      new Date(Date.now() + 60000).toISOString(),
    );
  ok(
    "restore waits for in-flight requests",
    await request(owner, "backup-restore", {
      preview_id: lockPreview.preview_id,
      confirmation: "KHOI PHUC",
    }),
    409,
  );
  database
    .prepare("DELETE FROM operation_leases WHERE key='request:in-flight'")
    .run();
  database
    .prepare("INSERT INTO operation_leases VALUES(?,?,?)")
    .run(
      "restore",
      "test-exclusive",
      new Date(Date.now() + 60000).toISOString(),
    );
  ok(
    "restore maintenance blocks profile writes",
    await request(student, "profile", { name: "Không được ghi", goal: 3 }),
    503,
  );
  ok(
    "restore maintenance blocks identity-changing reads",
    await request(student, "state"),
    503,
  );
  database.prepare("DELETE FROM operation_leases WHERE key='restore'").run();
  const tick = ok(
    "operations daily backup is idempotent",
    await request(owner, "operations-run", {}),
  );
  assert.equal(tick.backup, undefined);
  const ops = ok(
    "admin operations expose verified state",
    await request(owner, "operations"),
  );
  assert.equal(ops.backup_configured, true);
  assert.equal(ops.can_restore, true);
  assert.equal(ops.health.database, true);
  assert.equal(ops.feature_schema.ready, true);
  assert.deepEqual(ops.feature_schema.tables, [
    "auth_email_verifications",
    "email_tokens",
    "tutor_messages",
    "tutor_threads",
  ]);
  ok(
    "readiness checks database and storage",
    await request(null, "health/ready"),
  );
  console.log(
    "PASS multi-quiz, mentor privacy/CAS, source lookup, encrypted restore and lease boundary checks",
  );
}
