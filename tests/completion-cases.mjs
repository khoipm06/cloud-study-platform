import assert from "node:assert/strict";
export async function runCompletionChecks({
  request,
  ok,
  database,
  owner,
  files,
}) {
  const row = (t, id) =>
      database.prepare(`SELECT * FROM ${t} WHERE id=?`).get(id),
    account = (e) =>
      database.prepare("SELECT * FROM auth_accounts WHERE email=?").get(e);
  const pass = "ban mai tren doi 2026!",
    newPass = "nhung ngoi sao tren bien 2026!";
  const call = (cookie, path, body) =>
    request(null, path, body, { headers: { Cookie: cookie } });
  const cookieOf = (r) => r.res.headers.get("set-cookie").split(";")[0];
  ok(
    "public auth configuration describes manual approval honestly",
    await request(null, "auth-config"),
  );
  ok(
    "register enforces a long password",
    await request(null, "auth-register", {
      name: "Test",
      email: "short@example.test",
      password: "short",
    }),
    422,
  );
  const registered = await request(null, "auth-register", {
    name: "QA <script>alert(1)</script>",
    email: "local-a@example.test",
    password: pass,
    role: "ADMIN",
  });
  const signup = ok(
    "register separate account with one-time recovery codes",
    registered,
    201,
  );
  assert.equal(signup.recovery_codes.length, 5);
  assert.equal(signup.status, "PENDING");
  let a = account("local-a@example.test");
  assert.equal(row("members", a.user_id).role, "LEARNER");
  assert.ok(a.password_hash.startsWith("scrypt:32768:8:3:"));
  assert.ok(!a.password_hash.includes(pass));
  assert.ok(
    !database
      .prepare("SELECT code_hash FROM auth_recovery_codes WHERE user_id=?")
      .get(a.user_id)
      .code_hash.includes(signup.recovery_codes[0]),
  );
  ok(
    "pending account cannot sign in",
    await request(null, "auth-login", { email: a.email, password: pass }),
    403,
  );
  ok(
    "wrong password rejected",
    await request(null, "auth-login", {
      email: a.email,
      password: "wrong password that is long",
    }),
    401,
  );
  ok(
    "anonymous cannot approve accounts",
    await request(null, "auth-approve", {
      user_id: a.user_id,
      version: 1,
      status: "ACTIVE",
      reason: "Not authorized",
    }),
    401,
  );
  ok(
    "owner approves without claiming email verification",
    await request(owner, "auth-approve", {
      user_id: a.user_id,
      version: a.version,
      status: "ACTIVE",
      reason: "Đã đối chiếu thành viên nhóm đồ án",
    }),
  );
  const login = await request(null, "auth-login", {
    email: a.email,
    password: pass,
  });
  ok("approved account signs in with secure cookie", login);
  const setCookie = login.res.headers.get("set-cookie");
  assert.ok(setCookie.includes("HttpOnly"));
  assert.ok(setCookie.includes("Secure"));
  assert.ok(setCookie.includes("SameSite=Lax"));
  let cookieA = cookieOf(login);
  const state = ok(
    "password session supplies server identity without ChatGPT",
    await call(cookieA, "state"),
  );
  assert.equal(state.user.auth_provider, "PASSWORD");
  assert.equal(state.user.id, a.user_id);
  assert.equal(state.user.password_hash, undefined);
  ok(
    "local account cannot grant roles",
    await call(cookieA, "auth-approve", {
      user_id: a.user_id,
      version: 2,
      status: "ACTIVE",
      reason: "Unauthorized action",
    }),
    403,
  );
  ok(
    "forged password cookie cannot fall back to admin identity",
    await request(owner, "state", undefined, {
      headers: { Cookie: "__Host-mohoc-session=forged" },
    }),
    401,
  );
  const hashing = globalThis.__mohocTest.hashPassword(
    "parallel password test " + crypto.randomUUID(),
  );
  await assert.rejects(
    async () =>
      globalThis.__mohocTest.hashPassword(
        "another password test " + crypto.randomUUID(),
      ),
    (e) => e.name === "PasswordBusy",
  );
  await hashing;
  console.log("PASS password hashing uses a bounded worker slot");
  const bSignup = ok(
    "second local account registers",
    await request(null, "auth-register", {
      name: "Học viên tài khoản B",
      email: "local-b@example.test",
      password: pass,
    }),
    201,
  );
  let b = account("local-b@example.test");
  ok(
    "approve second learner",
    await request(owner, "auth-approve", {
      user_id: b.user_id,
      version: b.version,
      status: "ACTIVE",
      reason: "Thành viên nhóm kiểm thử thứ hai",
    }),
  );
  const loginB = await request(null, "auth-login", {
    email: b.email,
    password: pass,
  });
  ok("second local learner signs in", loginB);
  const cookieB = cookieOf(loginB);
  ok(
    "existing platform email cannot be claimed by registration",
    await request(null, "auth-register", {
      name: "Không phải quản trị",
      email: "owner@example.test",
      password: pass,
    }),
    409,
  );
  assert.equal(account("owner@example.test"), undefined);
  ok(
    "account linking endpoint is unavailable",
    await call(cookieA, "password-enable", { password: pass }),
    404,
  );

  const c = ok(
    "create wallet course",
    await request(owner, "course-save", {
      title: "Khóa thanh toán và chứng nhận",
      description: "Khóa dùng để nghiệm thu thanh toán mô phỏng và chứng nhận",
      category: "Công nghệ",
      level: "Cơ bản",
    }),
    201,
  );
  const l = ok(
    "create required certificate lesson",
    await request(owner, "lesson-save", {
      course_id: c.id,
      title: "Bài học bắt buộc",
      content: "Nội dung bài học để kiểm thử quyền truy cập và hoàn thành.",
      minutes: 5,
      required: true,
    }),
    201,
  );
  const questions = [
    {
      id: "cert-question",
      prompt: "Chọn đáp án đúng",
      options: ["Đúng", "Sai"],
      correct: 0,
      explanation: "Đáp án đầu đúng.",
      lesson_id: l.id,
    },
  ];
  ok(
    "save certificate quiz",
    await request(owner, "quiz-save", {
      course_id: c.id,
      version: row("courses", c.id).version,
      questions,
    }),
  );
  ok(
    "publish wallet course",
    await request(owner, "course-status", {
      course_id: c.id,
      version: row("courses", c.id).version,
      status: "PUBLISHED",
    }),
  );
  ok(
    "learner cannot change price",
    await call(cookieA, "course-price", {
      course_id: c.id,
      version: row("courses", c.id).version,
      price_vnd: 50000,
    }),
    403,
  );
  ok(
    "author sets wallet price",
    await request(owner, "course-price", {
      course_id: c.id,
      version: row("courses", c.id).version,
      price_vnd: 50000,
    }),
  );
  const publicCourse = ok(
    "catalog exposes price but not paid lesson content",
    await request(null, "courses/" + c.id),
  );
  assert.equal(publicCourse.price_vnd, 50000);
  assert.equal(publicCourse.lessons[0].content, undefined);
  ok(
    "paid course cannot use free enrollment API",
    await call(cookieA, "enroll", { course_id: c.id }),
    402,
  );
  const orderPayload = {
    course_id: c.id,
    version: row("courses", c.id).version,
  };
  const ownerBefore = ok(
    "seller can read their own wallet balance",
    await request(owner, "wallet?summary=1"),
  ).balance_vnd;
  const beforeFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("Wallet purchases must remain internal");
  };
  try {
    ok(
      "retired checkout cannot create an order",
      await call(cookieA, "payment-create", { course_id: c.id }),
      410,
    );
    ok(
      "retired checkout cannot simulate a result",
      await call(cookieA, "payment-simulate", {
        order_id: "old",
        outcome: "SUCCESS",
      }),
      410,
    );
    ok(
      "retired payments history route returns gone",
      await call(cookieA, "payments"),
      410,
    );
    ok(
      "removed IPN endpoint cannot grant enrollment",
      await request(null, "vnpay-ipn?vnp_TxnRef=forged&vnp_ResponseCode=00"),
      410,
    );
    ok(
      "removed return endpoint cannot redirect or grant enrollment",
      await request(null, "vnpay-return?vnp_TxnRef=forged"),
      410,
    );
    ok(
      "wallet purchase requires CSRF header",
      await request(null, "wallet-buy", orderPayload, {
        headers: { Cookie: cookieA, "X-Mo-Hoc": "" },
      }),
      403,
    );
    const paid = ok(
      "password session buys using server-side price and buyer identity",
      await call(cookieA, "wallet-buy", {
        ...orderPayload,
        amount_vnd: 1,
        user_id: b.user_id,
      }),
    );
    assert.equal(paid.balance_vnd, state.wallet_balance - 50000);
    const credit = ok(
      "seller receives the full course price",
      await request(owner, "wallet?summary=1"),
    );
    assert.equal(credit.balance_vnd, ownerBefore + 50000);
    const replay = ok(
      "repeating a wallet purchase does not charge again",
      await call(cookieA, "wallet-buy", orderPayload),
    );
    assert.equal(replay.balance_vnd, paid.balance_vnd);
    assert.equal(
      database
        .prepare(
          "SELECT count(*) n FROM enrollments WHERE user_id=? AND course_id=?",
        )
        .get(a.user_id, c.id).n,
      1,
    );
    ok(
      "another learner purchases their own enrollment",
      await call(cookieB, "wallet-buy", orderPayload),
    );
  } finally {
    globalThis.fetch = beforeFetch;
  }
  const paidDetail = ok(
    "local cookie unlocks enrolled lesson without ChatGPT headers",
    await call(cookieA, "courses/" + c.id),
  );
  assert.ok(paidDetail.lessons[0].content.includes("Nội dung"));
  ok(
    "certificate refuses incomplete course",
    await call(cookieA, "certificate-issue", { course_id: c.id }),
    422,
  );
  ok(
    "complete required lesson",
    await call(cookieA, "complete", { lesson_id: l.id }),
  );
  ok(
    "certificate requires a passing quiz as well",
    await call(cookieA, "certificate-issue", { course_id: c.id }),
    422,
  );
  let attempt = ok(
    "start certificate quiz",
    await call(cookieA, "quiz-start", { course_id: c.id }),
    201,
  );
  attempt = ok(
    "persist correct certificate answer",
    await call(cookieA, "quiz-answers", {
      attempt_id: attempt.id,
      version: attempt.version,
      answers: { "cert-question": 0 },
    }),
  );
  ok(
    "submit certificate quiz",
    await call(cookieA, "quiz-submit", {
      attempt_id: attempt.id,
      version: attempt.version,
    }),
  );
  const certificate = ok(
    "eligible learner receives private certificate",
    await call(cookieA, "certificate-issue", { course_id: c.id }),
  );
  assert.equal(certificate.shared, 0);
  assert.equal(certificate.score, 100);
  assert.equal(
    ok(
      "certificate issuance is idempotent",
      await call(cookieA, "certificate-issue", { course_id: c.id }),
    ).id,
    certificate.id,
  );
  ok(
    "private certificate not exposed by verification endpoint",
    await request(null, "certificate-verify/" + certificate.id),
    404,
  );
  ok(
    "other learner cannot download private certificate",
    await call(cookieB, "certificates/" + certificate.id),
    404,
  );
  const document = ok(
    "certificate print document escapes learner supplied HTML",
    await call(cookieA, "certificates/" + certificate.id),
  );
  assert.ok(document.includes("&lt;script&gt;"));
  assert.ok(!document.includes("<script>alert(1)</script>"));
  ok(
    "owner opts in to public certificate",
    await call(cookieA, "certificate-share", {
      id: certificate.id,
      version: certificate.version,
      shared: true,
    }),
  );
  const publicCert = ok(
    "public certificate exposes minimal verification fields",
    await request(null, "certificate-verify/" + certificate.id),
  );
  assert.equal(publicCert.user_id, undefined);
  assert.equal(publicCert.email, undefined);
  const certRow = row("certificates", certificate.id);
  ok(
    "admin revokes with audit reason",
    await request(owner, "certificate-revoke", {
      id: certificate.id,
      version: certRow.version,
      reason: "Kiểm tra luồng thu hồi chứng nhận",
    }),
  );
  assert.ok(
    ok(
      "public verifier reports revocation",
      await request(null, "certificate-verify/" + certificate.id),
    ).revoked_at,
  );
  const outsider = {
    userId: "social-outsider",
    displayName: "Người ngoài nhóm",
    email: "outsider@example.test",
  };
  ok("initialize social outsider", await request(outsider, "state"));
  const chat = ok(
    "same course learners start private conversation",
    await call(cookieA, "conversation-start", {
      course_id: c.id,
      peer_id: b.user_id,
    }),
  );
  assert.equal(
    ok(
      "opposite direction reuses conversation",
      await call(cookieB, "conversation-start", {
        course_id: c.id,
        peer_id: a.user_id,
      }),
    ).id,
    chat.id,
  );
  ok(
    "nonparticipant admin cannot read private messages",
    await request(owner, "messages/" + chat.id),
    404,
  );
  ok(
    "outsider cannot read private messages",
    await request(outsider, "messages/" + chat.id),
    404,
  );
  const messageId = crypto.randomUUID();
  ok(
    "send private message",
    await call(cookieA, "message-send", {
      conversation_id: chat.id,
      request_id: messageId,
      body: "Nội dung riêng của hai học viên",
    }),
    201,
  );
  ok(
    "repeated send with request id is idempotent",
    await call(cookieA, "message-send", {
      conversation_id: chat.id,
      request_id: messageId,
      body: "Nội dung riêng của hai học viên",
    }),
  );
  assert.equal(
    database
      .prepare("SELECT count(*) n FROM direct_messages WHERE id=?")
      .get(messageId).n,
    1,
  );
  const messages = ok(
    "recipient reads private conversation",
    await call(cookieB, "messages/" + chat.id),
  );
  assert.equal(messages.messages[0].body, "Nội dung riêng của hai học viên");
  assert.equal(messages.messages[0].has_attachments, 0);
  ok(
    "recipient marks messages read",
    await call(cookieB, "message-read", { conversation_id: chat.id }),
  );
  assert.ok(row("direct_messages", messageId).read_at);
  ok(
    "recipient cannot delete sender message",
    await call(cookieB, "message-delete", { id: messageId, version: 1 }),
    404,
  );
  ok(
    "participant blocks peer",
    await call(cookieA, "message-block", {
      conversation_id: chat.id,
      blocked: true,
    }),
  );
  ok(
    "blocked peer cannot send",
    await call(cookieB, "message-send", {
      conversation_id: chat.id,
      request_id: crypto.randomUUID(),
      body: "Không được gửi",
    }),
    429,
  );
  ok(
    "peer cannot remove another persons block",
    await call(cookieB, "message-block", {
      conversation_id: chat.id,
      blocked: false,
    }),
  );
  ok(
    "block still applies in both directions",
    await call(cookieA, "message-send", {
      conversation_id: chat.id,
      request_id: crypto.randomUUID(),
      body: "Không được gửi",
    }),
    429,
  );
  ok(
    "block owner can unblock",
    await call(cookieA, "message-block", {
      conversation_id: chat.id,
      blocked: false,
    }),
  );
  ok(
    "recipient disables incoming direct messages",
    await call(cookieB, "message-preference", { enabled: false }),
  );
  ok(
    "disabled preference blocks new messages",
    await call(cookieA, "message-send", {
      conversation_id: chat.id,
      request_id: crypto.randomUUID(),
      body: "Không được gửi khi đã tắt nhận",
    }),
    429,
  );
  const people = ok(
    "people directory hides members who disabled messaging",
    await call(cookieA, "community-people/" + c.id),
  );
  assert.ok(!people.people.some((x) => x.id === b.user_id));
  ok(
    "recipient enables messaging again",
    await call(cookieB, "message-preference", { enabled: true }),
  );
  const post = ok(
    "create post for quarantined files",
    await call(cookieA, "post-save", {
      course_id: c.id,
      title: "Học liệu chia sẻ trong nhóm",
      body: "Tệp đi kèm dùng để kiểm thử cách ly và duyệt.",
    }),
    201,
  );
  const upload = async (cookie, name, postId = post.id, messageId = null) => {
    const f = new FormData();
    if (postId) f.set("post_id", postId);
    if (messageId) f.set("message_id", messageId);
    f.set(
      "file",
      new File(["%PDF-1.4\n%%EOF"], name, { type: "application/pdf" }),
    );
    return call(cookie, "community-upload", f);
  };
  ok(
    "another member cannot attach to authors post",
    await upload(cookieB, "other.pdf"),
    403,
  );
  const file = ok(
    "upload starts quarantined",
    await upload(cookieA, "review.pdf"),
    201,
  );
  assert.equal(row("community_files", file.id).status, "PENDING");
  ok(
    "quarantined download denied even to uploader",
    await call(cookieA, "community-file/" + file.id),
    403,
  );
  ok(
    "member cannot approve their own upload",
    await call(cookieA, "community-file-review", {
      id: file.id,
      version: 1,
      status: "READY",
      reason: "Tự duyệt không hợp lệ",
    }),
    403,
  );
  ok(
    "admin manually approves with explicit provenance",
    await request(owner, "community-file-review", {
      id: file.id,
      version: 1,
      status: "READY",
      reason: "Đã kiểm tra tệp fixture trong đồ án",
    }),
  );
  assert.equal(row("community_files", file.id).scan_result, "MANUAL_APPROVED");
  ok(
    "group participant can download approved file",
    await call(cookieB, "community-file/" + file.id),
  );
  ok(
    "outsider cannot download group file",
    await request(outsider, "community-file/" + file.id),
    403,
  );
  const scanFile = ok(
    "second upload queued for scanner",
    await upload(cookieA, "scan.pdf"),
    201,
  );
  globalThis.__mohocTest.env.AV_SCAN_URL = "https://scanner.example.test/scan";
  globalThis.__mohocTest.env.AV_SCAN_TOKEN = "scanner-test-only-token";
  const originalFetch = globalThis.fetch;
  let clean = false;
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://scanner.example.test/scan");
    assert.equal(
      options.headers.Authorization,
      "Bearer scanner-test-only-token",
    );
    assert.ok(options.body instanceof ArrayBuffer);
    return Response.json({
      clean,
      sha256: options.headers["X-File-SHA256"],
      engine: "Fixture scanner",
    });
  };
  try {
    ok(
      "operations processes scanner results in background",
      await request(owner, "operations-run", { backup_if_due: false }),
    );
    assert.equal(row("community_files", scanFile.id).status, "REJECTED");
    ok(
      "scanner rejected file cannot be downloaded",
      await call(cookieB, "community-file/" + scanFile.id),
      403,
    );
    ok(
      "manual review cannot override completed scanner rejection",
      await request(owner, "community-file-review", {
        id: scanFile.id,
        version: 2,
        status: "READY",
        reason: "Không được ghi đè kết quả scanner",
      }),
      409,
    );
    const cleanFile = ok(
      "private message attachment is also quarantined",
      await upload(cookieB, "private.pdf", null, messageId),
      403,
    ); // Sender ownership is required.
    assert.ok(cleanFile.error);
    const ownMsg = crypto.randomUUID();
    ok(
      "recipient sends message for own attachment",
      await call(cookieB, "message-send", {
        conversation_id: chat.id,
        request_id: ownMsg,
        body: "Tệp dành cho người tham gia hội thoại",
      }),
      201,
    );
    const attached = ok(
      "sender attaches to own private message",
      await upload(cookieB, "private.pdf", null, ownMsg),
      201,
    );
    const withAttachment = ok(
      "messages expose attachment presence to participants",
      await call(cookieA, "messages/" + chat.id),
    );
    assert.equal(withAttachment.messages.find((m) => m.id === ownMsg).has_attachments, 1);
    clean = true;
    ok(
      "scanner can release a matching clean file",
      await request(owner, "operations-run", { backup_if_due: false }),
    );
    assert.equal(
      row("community_files", attached.id).scan_result,
      "SCANNER_CLEAN",
    );
    ok(
      "other participant reads private approved attachment",
      await call(cookieA, "community-file/" + attached.id),
    );
    ok(
      "nonparticipant admin cannot use normal private attachment download",
      await request(owner, "community-file/" + attached.id),
      404,
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.__mohocTest.env.AV_SCAN_URL;
    delete globalThis.__mohocTest.env.AV_SCAN_TOKEN;
  }
  ok(
    "sender removes own message",
    await call(cookieA, "message-delete", { id: messageId, version: 1 }),
  );
  assert.equal(
    ok(
      "deleted message body is redacted",
      await call(cookieB, "messages/" + chat.id),
    ).messages.find((m) => m.id === messageId).body,
    null,
  );
  database.prepare("DELETE FROM auth_rate_limits").run();
  ok(
    "invalid recovery code cannot start password reset",
    await request(null, "auth-recover-verify", {
      email: a.email,
      recovery_code: "00000000-00000000-00000000-00000000",
    }),
    422,
  );
  const beforeRotation = ok(
    "valid recovery code produces a reset grant",
    await request(null, "auth-recover-verify", {
      email: a.email,
      recovery_code: signup.recovery_codes[0],
    }),
  );
  ok(
    "recovery-code rotation requires the current password",
    await call(cookieA, "account-recovery-codes", { current_password: "wrong password" }),
    422,
  );
  const rotated = ok(
    "generate a new set of recovery codes",
    await call(cookieA, "account-recovery-codes", { current_password: pass }),
  );
  assert.equal(rotated.recovery_codes.length, 5);
  ok(
    "previous recovery grants stop working after rotation",
    await request(null, "auth-recover", {
      email: a.email, grant: beforeRotation.grant, password: newPass,
    }),
    409,
  );
  const { grant } = ok(
    "verify a replacement recovery code",
    await request(null, "auth-recover-verify", {
      email: a.email, recovery_code: rotated.recovery_codes[0],
    }),
  );
  ok(
    "verified grant resets password and invalidates sessions",
    await request(null, "auth-recover", { email: a.email, grant, password: newPass }),
  );
  ok("old session rejected after recovery", await call(cookieA, "state"), 401);
  ok(
    "recovery grant cannot be reused",
    await request(null, "auth-recover", { email: a.email, grant, password: pass }),
    422,
  );
  ok(
    "consumed recovery code cannot create a new grant",
    await request(null, "auth-recover-verify", {
      email: a.email, recovery_code: rotated.recovery_codes[0],
    }),
    422,
  );
  const recovered = await request(null, "auth-login", {
    email: a.email,
    password: newPass,
  });
  ok("new password signs in after recovery", recovered);
  cookieA = cookieOf(recovered);
  ok(
    "change password requires correct current password",
    await call(cookieA, "password-change", {
      current_password: "not the correct password",
      password: pass,
    }),
    422,
  );
  ok(
    "authenticated password change revokes old sessions",
    await call(cookieA, "password-change", {
      current_password: newPass,
      password: pass,
    }),
  );
  ok(
    "session rejected after password change",
    await call(cookieA, "state"),
    401,
  );
  console.log(
    "PASS separate auth, recovery, simulated payment lifecycle, certificates, private messaging and quarantined attachments",
  );
  return { cookieB };
}
