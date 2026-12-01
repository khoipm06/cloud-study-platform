import assert from "node:assert/strict";

export async function runRelease16Checks({
  request,
  ok,
  database,
  owner,
  files,
}) {
  const env = globalThis.__mohocTest.env,
    originalFetch = globalThis.fetch,
    mail = [];
  const anon = (path, body, ip = "192.0.2.16") =>
    request(null, path, body, { headers: { "cf-connecting-ip": ip } });
  let deliveryFailure = false;
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(String(url), "https://mail-gateway.example.test/send");
    assert.equal(options.headers.Authorization, "Bearer email-fixture-token");
    assert.equal(options.redirect, "error");
    if (deliveryFailure)
      throw new Error("provider unavailable with secret response");
    const payload = JSON.parse(options.body);
    assert.equal(payload.from, "learning@example.test");
    assert.equal(payload.idempotency_key, options.headers["Idempotency-Key"]);
    mail.push(payload);
    return Response.json(
      { id: "mail-fixture-" + mail.length },
      { status: 202 },
    );
  };
  const token = (kind = "verify") =>
    mail
      .at(-1)
      .text.match(new RegExp("#auth/" + kind + "/([a-f0-9]{64})"))?.[1];
  try {
    ok(
      "email configuration remains disabled without gateway credentials",
      await request(null, "auth-config"),
    );
    ok(
      "email recovery has actionable unavailable status",
      await anon("auth-email-request", {
        email: "absent@example.test",
        purpose: "RESET",
      }),
      503,
    );
    env.EMAIL_GATEWAY_URL = "https://mail-gateway.example.test/send";
    env.EMAIL_GATEWAY_TOKEN = "email-fixture-token";
    env.EMAIL_FROM = "learning@example.test";
    assert.equal(
      ok(
        "email capability becomes available only with configured gateway",
        await request(null, "auth-config"),
      ).email_delivery,
      true,
    );
    const email = "release16@example.test",
      password = "Initial account password 2026";
    const account = ok(
      "registration sends verification without auto-approving account",
      await anon("auth-register", { name: "Học viên email", email, password }),
      201,
    );
    assert.equal(account.status, "PENDING");
    assert.equal(account.email_accepted, true);
    const verifyToken = token();
    assert.ok(verifyToken);
    assert.ok(!JSON.stringify(account).includes(verifyToken));
    const user = database
      .prepare("SELECT * FROM auth_accounts WHERE email=?")
      .get(email);
    assert.equal(
      database
        .prepare("SELECT token_hash FROM email_tokens WHERE user_id=?")
        .get(user.user_id).token_hash.length,
      64,
    );
    assert.notEqual(
      database
        .prepare("SELECT token_hash FROM email_tokens WHERE user_id=?")
        .get(user.user_id).token_hash,
      verifyToken,
    );
    ok(
      "GET or email preview cannot consume verification link",
      await request(null, "auth-email-verify"),
      401,
    );
    ok(
      "verification validates control of email address",
      await anon("auth-email-verify", { token: verifyToken }),
    );
    assert.equal(
      database
        .prepare("SELECT status FROM auth_accounts WHERE user_id=?")
        .get(user.user_id).status,
      "PENDING",
    );
    ok(
      "verification link is single-use",
      await anon("auth-email-verify", { token: verifyToken }),
      422,
    );
    ok(
      "email verification does not bypass administrator approval",
      await anon("auth-login", { email, password }),
      403,
    );
    ok(
      "administrator can approve email-verified account",
      await request(owner, "auth-approve", {
        user_id: user.user_id,
        version: user.version,
        status: "ACTIVE",
        reason: "Duyệt tài khoản thử email",
      }),
    );
    const sent = ok(
      "request a sign-in link for an approved verified address",
      await anon("auth-email-login-request", { email }),
    );
    const loginToken = mail.at(-1).text.match(/\/email#([a-f0-9]{64})/)?.[1];
    assert.ok(loginToken);
    assert.equal(
      ok(
        "requesting a link for another address returns the same response",
        await anon("auth-email-login-request", {
          email: "unregistered@example.test",
        }),
      ).message,
      sent.message,
    );
    ok(
      "link preview cannot sign in",
      await request(null, "auth-email-login-confirm"),
      401,
    );
    ok(
      "email sign-in link requires matching email",
      await anon("auth-email-login-confirm", {
        token: loginToken,
        email: "unregistered@example.test",
      }),
      422,
    );
    const linked = await anon("auth-email-login-confirm", {
      token: loginToken,
      email,
    });
    ok("confirm email sign-in link", linked);
    const linkedCookie = linked.res.headers.get("set-cookie").split(";")[0];
    const linkSession = ok(
      "email link opens a learner session",
      await request(null, "state", undefined, {
        headers: { Cookie: linkedCookie },
      }),
    );
    assert.equal(linkSession.user.id, user.user_id);
    ok(
      "email sign-in link is single use",
      await anon("auth-email-login-confirm", { token: loginToken, email }),
      422,
    );
    let login = await anon("auth-login", { email, password });
    ok("approved verified account can sign in", login);
    const cookie = login.res.headers.get("set-cookie").split(";")[0];
    const security = ok(
      "security page reports actual verification independently of approval",
      await request(null, "account-security", undefined, {
        headers: { Cookie: cookie },
      }),
    );
    assert.equal(security.email_verified, true);
    const a = ok(
      "forgot-password response for a registered address",
      await anon("auth-email-request", { email, purpose: "RESET" }),
    );
    const resetToken = token("reset");
    assert.ok(resetToken);
    const b = ok(
      "forgot-password response does not enumerate unknown addresses",
      await anon("auth-email-request", {
        email: "unknown-release16@example.test",
        purpose: "RESET",
      }),
    );
    assert.deepEqual(a, b);
    ok(
      "invalid reset token cannot change a password",
      await anon("auth-email-reset", {
        token: "0".repeat(64),
        password: "A new password of enough length",
      }),
      422,
    );
    ok(
      "password policy is enforced before consuming email token",
      await anon("auth-email-reset", { token: resetToken, password: "short" }),
      422,
    );
    const newPassword = "A replacement password 2026";
    ok(
      "valid email reset changes password",
      await anon("auth-email-reset", {
        token: resetToken,
        password: newPassword,
      }),
    );
    ok(
      "email password reset ends previously issued sessions",
      await request(null, "state", undefined, { headers: { Cookie: cookie } }),
      401,
    );
    ok(
      "reset link cannot be replayed",
      await anon("auth-email-reset", {
        token: resetToken,
        password: newPassword,
      }),
      422,
    );
    ok(
      "previous password is rejected after email reset",
      await anon("auth-login", { email, password }),
      401,
    );
    ok(
      "replacement password signs in",
      await anon("auth-login", { email, password: newPassword }),
    );
    const before = database
      .prepare("SELECT count(*) n FROM email_tokens")
      .get().n;
    deliveryFailure = true;
    ok(
      "mail provider errors keep generic public response",
      await anon("auth-email-request", { email, purpose: "RESET" }),
    );
    assert.equal(
      database.prepare("SELECT count(*) n FROM email_tokens").get().n,
      before,
    );
    deliveryFailure = false;
    for (let i = 0; i < 3; i++)
      ok(
        "email resend limit allows bounded requests " + i,
        await anon(
          "auth-email-request",
          { email: "rate-limit@example.test", purpose: "VERIFY" },
          "192.0.2.55",
        ),
      );
    ok(
      "email resend throttles repeated address requests",
      await anon(
        "auth-email-request",
        { email: "rate-limit@example.test", purpose: "VERIFY" },
        "192.0.2.56",
      ),
      429,
    );
    // A fresh address isolates expiry checks from request throttles.
    const expiring = "expiry16@example.test";
    ok(
      "create pending account for expiry check",
      await anon(
        "auth-register",
        { name: "Email hết hạn", email: expiring, password },
        "192.0.2.17",
      ),
      201,
    );
    const expired = token();
    database
      .prepare(
        "UPDATE email_tokens SET expires_at='2000-01-01T00:00:00.000Z' WHERE user_id=(SELECT user_id FROM auth_accounts WHERE email=?)",
      )
      .run(expiring);
    ok(
      "expired verification link is rejected",
      await anon("auth-email-verify", { token: expired }),
      422,
    );
    const blocked = "blocked16@example.test";
    ok(
      "create account for blocked email check",
      await anon(
        "auth-register",
        { name: "Email bị khóa", email: blocked, password },
        "192.0.2.18",
      ),
      201,
    );
    const blockedToken = token();
    database.prepare("UPDATE members SET blocked=1 WHERE email=?").run(blocked);
    ok(
      "blocking an account prevents verification with an issued link",
      await anon("auth-email-verify", { token: blockedToken }),
      422,
    );
    database.prepare("UPDATE members SET blocked=0 WHERE email=?").run(blocked);
    ok(
      "cross-origin reset request rejected before sending email",
      await request(
        null,
        "auth-email-request",
        { email, purpose: "RESET" },
        { headers: { Origin: "https://foreign.example.test" } },
      ),
      403,
    );
    env.EMAIL_GATEWAY_URL = "http://mail-gateway.example.test/send";
    assert.equal(
      ok(
        "insecure email gateway is not enabled",
        await request(null, "auth-config"),
      ).email_delivery,
      false,
    );
    env.EMAIL_GATEWAY_URL = "https://mail-gateway.example.test/send";
  } finally {
    globalThis.fetch = originalFetch;
    delete env.EMAIL_GATEWAY_URL;
    delete env.EMAIL_GATEWAY_TOKEN;
    delete env.EMAIL_FROM;
  }

  const student = {
      userId: "tutor16",
      displayName: "Người hỏi học liệu",
      email: "tutor16@example.test",
    },
    outsider = {
      userId: "tutor16-other",
      displayName: "Người khác",
      email: "tutor16-other@example.test",
    };
  for (const u of [student, outsider])
    ok("create tutor identity " + u.userId, await request(u, "state"));
  const course = database
    .prepare(
      "SELECT * FROM courses WHERE title='Khóa kiểm thử nhiều bài luyện'",
    )
    .get();
  assert.ok(course);
  const lesson = database
    .prepare(
      "SELECT * FROM lessons WHERE course_id=? ORDER BY position LIMIT 1",
    )
    .get(course.id);
  ok(
    "unauthenticated conversation history denied",
    await request(null, "tutor-threads?course_id=" + course.id),
    401,
  );
  ok(
    "unenrolled conversation creation denied",
    await request(student, "tutor-create", { course_id: course.id }),
    403,
  );
  ok(
    "enroll conversation owner",
    await request(student, "enroll", { course_id: course.id }),
  );
  let thread = ok(
    "create private course conversation",
    await request(student, "tutor-create", { course_id: course.id }),
    201,
  );
  const id = thread.thread.id;
  assert.equal(thread.ai_configured, false);
  assert.equal(thread.mode, "EXTRACTIVE_SEARCH");
  const first = {
    thread_id: id,
    version: thread.thread.version,
    question: "Biến lưu dữ liệu như thế nào?",
    request_id: crypto.randomUUID(),
  };
  thread = ok(
    "conversation returns actual course excerpts with sources",
    await request(student, "tutor-message", first),
    201,
  );
  assert.equal(thread.messages.length, 1);
  assert.equal(thread.messages[0].citations[0].lesson_id, lesson.id);
  assert.ok(thread.messages[0].citations[0].excerpt.includes("Biến"));
  assert.equal(
    ok(
      "request retries do not duplicate conversation turns",
      await request(student, "tutor-message", first),
    ).total,
    1,
  );
  ok(
    "same request identifier cannot answer a different question",
    await request(student, "tutor-message", {
      ...first,
      question: "Câu hỏi khác",
    }),
    409,
  );
  ok(
    "out-of-date conversation write is rejected",
    await request(student, "tutor-message", {
      ...first,
      request_id: crypto.randomUUID(),
    }),
    409,
  );
  ok(
    "other learners cannot read private conversations",
    await request(outsider, "tutor-thread/" + id),
    404,
  );
  ok(
    "administrator cannot read another persons conversation",
    await request(owner, "tutor-thread/" + id),
    404,
  );
  ok(
    "other learners cannot delete private conversations",
    await request(outsider, "tutor-delete", {
      thread_id: id,
      version: thread.thread.version,
    }),
    404,
  );
  thread = ok(
    "short follow-up retains previous question context",
    await request(student, "tutor-message", {
      thread_id: id,
      version: thread.thread.version,
      question: "Giải thích thêm",
      request_id: crypto.randomUUID(),
    }),
    201,
  );
  const followUp = thread.messages.at(-1);
  assert.ok(followUp.citations.length);
  const laterClock = new Date(Date.now() + 60_000).toISOString();
  database
    .prepare("UPDATE tutor_messages SET created_at=? WHERE id=?")
    .run(laterClock, followUp.id);
  thread = ok(
    "unknown question does not invent material or claim AI output",
    await request(student, "tutor-message", {
      thread_id: id,
      version: thread.thread.version,
      question: "zzunknownmaterialzz",
      request_id: crypto.randomUUID(),
    }),
    201,
  );
  assert.equal(thread.messages.at(-1).citations.length, 0);
  assert.equal(thread.messages.at(-1).mode, "EXTRACTIVE_SEARCH");
  assert.equal(thread.messages.at(-1).question, "zzunknownmaterialzz");
  assert.equal(
    ok(
      "conversation history survives a page reload",
      await request(student, "tutor-thread/" + id),
    ).total,
    3,
  );
  database.prepare("UPDATE courses SET hidden=1 WHERE id=?").run(course.id);
  ok(
    "course hiding revokes access to saved source excerpts",
    await request(student, "tutor-thread/" + id),
    403,
  );
  database.prepare("UPDATE courses SET hidden=0 WHERE id=?").run(course.id);
  database
    .prepare("DELETE FROM enrollments WHERE course_id=? AND user_id=?")
    .run(course.id, student.userId);
  ok(
    "removing enrollment revokes saved conversation access",
    await request(student, "tutor-thread/" + id),
    403,
  );
  ok(
    "restore enrollment for remaining acceptance checks",
    await request(student, "enroll", { course_id: course.id }),
  );
  const disposable = ok(
    "create disposable conversation",
    await request(student, "tutor-create", { course_id: course.id }),
    201,
  );
  ok(
    "owner can delete their own conversation",
    await request(student, "tutor-delete", {
      thread_id: disposable.thread.id,
      version: 1,
    }),
  );
  ok(
    "deleted conversation cannot be reopened",
    await request(student, "tutor-thread/" + disposable.thread.id),
    404,
  );

  const backup = ok(
    "new backup includes verified addresses and conversation history",
    await request(owner, "backup-create", {}),
    201,
  );
  assert.equal(
    database
      .prepare("SELECT schema_version FROM backups WHERE id=?")
      .get(backup.id).schema_version,
    5,
  );
  ok(
    "learners cannot download full encrypted backup",
    await request(student, "backup-export/" + backup.id),
    403,
  );
  const exported = ok(
    "owner exports standalone encrypted snapshot and object copies",
    await request(owner, "backup-export/" + backup.id),
  );
  const cancelled = await request(
    owner,
    "backup-export/" + backup.id,
    undefined,
    { rawResponse: true },
  );
  ok("streaming export holds maintenance lease while open", cancelled);
  assert.ok(
    database
      .prepare("SELECT 1 FROM operation_leases WHERE key='operations'")
      .get(),
  );
  await cancelled.res.body.cancel();
  assert.equal(
    database
      .prepare("SELECT 1 FROM operation_leases WHERE key='operations'")
      .get(),
    undefined,
  );
  const magic = new TextEncoder().encode("MOHOC-BACKUP-1\n");
  assert.deepEqual(exported.slice(0, magic.length), magic);
  assert.ok(!new TextDecoder().decode(exported).includes("Người hỏi học liệu"));
  const upload = (bytes, headers = {}) =>
    request(owner, "backup-import", bytes, {
      headers: { "Content-Type": "application/octet-stream", ...headers },
    });
  ok(
    "learner cannot import backup",
    await request(student, "backup-import", exported, {
      headers: { "Content-Type": "application/octet-stream" },
    }),
    403,
  );
  ok(
    "wrong media type is rejected before parsing backup",
    await request(owner, "backup-import", exported, {
      headers: { "Content-Type": "text/plain" },
    }),
    415,
  );
  ok(
    "oversized portable upload rejected from declared size",
    await upload(new Uint8Array([0]), {
      "Content-Length": String(128 * 1024 * 1024 + 1),
    }),
    413,
  );
  ok(
    "invalid portable magic is rejected",
    await upload(new Uint8Array(30)),
    422,
  );
  const altered = Uint8Array.from(exported);
  altered[altered.length - 1] ^= 1;
  const nameBefore = database
    .prepare("SELECT name FROM members WHERE id=?")
    .get(student.userId).name;
  ok(
    "tampered encrypted file is rejected before restoring any live data",
    await upload(altered),
    422,
  );
  assert.equal(
    database.prepare("SELECT name FROM members WHERE id=?").get(student.userId)
      .name,
    nameBefore,
  );
  ok(
    "truncated standalone backup is rejected",
    await upload(exported.slice(0, -7)),
    422,
  );
  const trailing = new Uint8Array(exported.length + 1);
  trailing.set(exported);
  ok("trailing archive data is rejected", await upload(trailing), 422);
  const keyBefore = env.BACKUP_ENCRYPTION_KEY;
  env.BACKUP_ENCRYPTION_KEY = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64");
  try {
    ok(
      "incorrect backup key is rejected without live changes",
      await upload(exported),
      422,
    );
  } finally {
    env.BACKUP_ENCRYPTION_KEY = keyBefore;
  }
  const original = database
    .prepare("SELECT * FROM backups WHERE id=?")
    .get(backup.id);
  for (const key of [...files.keys()])
    if (key.startsWith("backups/" + backup.id + "/")) files.delete(key);
  database
    .prepare("UPDATE backups SET status='FAILED' WHERE id=?")
    .run(backup.id);
  const imported = ok(
    "full package imports after all source backup objects are removed",
    await upload(exported),
    201,
  );
  assert.equal(imported.file_count, backup.file_count);
  let offset = 0;
  const chunked = new ReadableStream({
    pull(controller) {
      if (offset === exported.length) {
        controller.close();
        return;
      }
      const end = Math.min(offset + 37, exported.length);
      controller.enqueue(exported.slice(offset, end));
      offset = end;
    },
  });
  ok(
    "portable import handles fragmented network streams",
    await upload(chunked),
    201,
  );
  assert.equal(
    database.prepare("SELECT name FROM members WHERE id=?").get(student.userId)
      .name,
    nameBefore,
  );
  const preview = ok(
    "imported backup supports normal restore preview",
    await request(owner, "backup-preview", { id: imported.id }),
  );
  assert.ok(
    preview.tables.find((t) => t.table === "tutor_messages").count >= 3,
  );
  assert.ok(
    preview.tables.find((t) => t.table === "auth_email_verifications").count >=
      1,
  );
  const walletRows = database
    .prepare("SELECT * FROM wallet_transactions ORDER BY id")
    .all();
  const reviewRows = database
    .prepare("SELECT * FROM course_review_events ORDER BY id")
    .all();
  assert.ok(walletRows.length > 0 && reviewRows.length > 0);
  assert.equal(
    preview.tables.find((t) => t.table === "wallet_transactions").count,
    walletRows.length,
  );
  assert.equal(
    preview.tables.find((t) => t.table === "course_review_events").count,
    reviewRows.length,
  );
  ok(
    "credit a wallet after the backup snapshot",
    await request(owner, "wallet-grant", {
      user_id: student.userId,
      amount_vnd: 90000,
      request_id: crypto.randomUUID(),
      reason: "Dữ liệu phát sinh sau bản sao lưu",
    }),
  );
  ok(
    "change a live record after portable backup was created",
    await request(student, "profile", {
      name: "Tên sau sao lưu di chuyển",
      goal: 2,
      bio: "",
    }),
  );
  const workingKey = database
    .prepare(
      "SELECT object_key FROM materials UNION SELECT object_key FROM community_files LIMIT 1",
    )
    .get().object_key;
  const workingCopy = Uint8Array.from(files.get(workingKey));
  files.delete(workingKey);
  ok(
    "portable restore recovers live records and missing files",
    await request(owner, "backup-restore", {
      preview_id: preview.preview_id,
      confirmation: "KHOI PHUC",
    }),
  );
  assert.equal(
    database.prepare("SELECT name FROM members WHERE id=?").get(student.userId)
      .name,
    nameBefore,
  );
  assert.deepEqual(files.get(workingKey), workingCopy);
  assert.deepEqual(
    database.prepare("SELECT * FROM wallet_transactions ORDER BY id").all(),
    walletRows,
  );
  assert.deepEqual(
    database.prepare("SELECT * FROM course_review_events ORDER BY id").all(),
    reviewRows,
  );
  console.log(
    "PASS portable restore recovers the wallet ledger and review history",
  );
  assert.equal(
    ok(
      "conversation survives backup and restore",
      await request(student, "tutor-thread/" + id),
    ).total,
    3,
  );
  assert.equal(
    database.prepare("SELECT count(*) n FROM email_tokens").get().n,
    0,
  );
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
  for (const failed of database
    .prepare("SELECT id FROM backups WHERE status='FAILED' AND id<>?")
    .all(backup.id))
    assert.equal(
      [...files.keys()].filter((k) =>
        k.startsWith("backups/" + failed.id + "/"),
      ).length,
      0,
    );
  // Construct a package with the documented schema-2 envelope to check upgrade compatibility.
  const hlen = new DataView(
      exported.buffer,
      exported.byteOffset + magic.length,
      4,
    ).getUint32(0),
    header = JSON.parse(
      new TextDecoder().decode(
        exported.slice(magic.length + 4, magic.length + 4 + hlen),
      ),
    );
  const start = magic.length + 4 + hlen,
    metadata = exported.slice(start, start + header.snapshot_length),
    cryptoKey = await crypto.subtle.importKey(
      "raw",
      Buffer.from(keyBefore, "base64"),
      "AES-GCM",
      false,
      ["encrypt", "decrypt"],
    );
  const aad = new TextEncoder().encode("mohoc-backup-v1");
  const snapshot = JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: metadata.slice(0, 12), additionalData: aad },
        cryptoKey,
        metadata.slice(12),
      ),
    ),
  );
  delete snapshot.schema_version;
  for (const t of [
    "auth_email_verifications",
    "tutor_threads",
    "tutor_messages",
    "course_review_events",
    "wallet_transactions",
  ]) {
    delete snapshot.columns[t];
    delete snapshot.tables[t];
  }
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    cipher = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: aad },
        cryptoKey,
        new TextEncoder().encode(JSON.stringify(snapshot)),
      ),
    );
  const legacyMetadata = new Uint8Array(iv.length + cipher.length);
  legacyMetadata.set(iv);
  legacyMetadata.set(cipher, iv.length);
  header.snapshot_length = legacyMetadata.length;
  const legacyHeader = new TextEncoder().encode(JSON.stringify(header)),
    legacyFiles = exported.slice(start + metadata.length),
    legacy = new Uint8Array(
      magic.length +
        4 +
        legacyHeader.length +
        legacyMetadata.length +
        legacyFiles.length,
    );
  legacy.set(magic);
  new DataView(legacy.buffer).setUint32(magic.length, legacyHeader.length);
  legacy.set(legacyHeader, magic.length + 4);
  legacy.set(legacyMetadata, magic.length + 4 + legacyHeader.length);
  legacy.set(
    legacyFiles,
    magic.length + 4 + legacyHeader.length + legacyMetadata.length,
  );
  const old = ok(
    "schema-2 backup imports with empty new feature tables",
    await upload(legacy),
    201,
  );
  const oldPreview = ok(
    "schema-2 backup remains previewable after migration",
    await request(owner, "backup-preview", { id: old.id }),
  );
  assert.equal(
    oldPreview.tables.find((t) => t.table === "tutor_messages").count,
    0,
  );
  assert.equal(
    oldPreview.tables.find((t) => t.table === "wallet_transactions").count,
    0,
  );
  assert.equal(
    oldPreview.tables.find((t) => t.table === "course_review_events").count,
    0,
  );
  console.log(
    "PASS email token lifecycle, private material conversations and standalone encrypted backup roundtrip",
  );
}
