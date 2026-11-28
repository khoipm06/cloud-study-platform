import assert from "node:assert/strict";

export async function runTutorAiChecks({ request, ok, database, owner, env }) {
  const learner = {
    userId: "tutor-ai-student",
    displayName: "Tên người học",
    email: "tutor-ai-student@example.test",
  };
  const course = database
    .prepare(
      "SELECT id FROM courses WHERE title='Khóa kiểm thử nhiều bài luyện'",
    )
    .get();
  const courseId = course.id;
  const question = "Biến lưu dữ liệu như thế nào?";
  ok("initialize learner for the AI tutor", await request(learner, "state"));
  ok(
    "enroll learner for the AI tutor",
    await request(learner, "enroll", { course_id: courseId }),
  );

  const account = "ad".repeat(16);
  const token = "test-only-ai-token";
  const originalFetch = globalThis.fetch;
  let calls = [];
  let reply = async () =>
    Response.json({
      success: true,
      result: {
        response:
          "<think>internal</think>Biến lưu trữ dữ liệu trong bộ nhớ. [1]",
      },
    });
  env.CLOUDFLARE_ACCOUNT_ID = account;
  env.CLOUDFLARE_AI_TOKEN = token;
  globalThis.fetch = async (url, options) => {
    assert.equal(
      url,
      "https://api.cloudflare.com/client/v4/accounts/" +
        account +
        "/ai/run/@cf/qwen/qwen3-30b-a3b-fp8",
    );
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, "Bearer " + token);
    const { messages, max_tokens } = JSON.parse(options.body);
    const data = JSON.parse(messages[1].content.split("\n/no_think")[0]);
    assert.equal(max_tokens, 480);
    assert.deepEqual(Object.keys(data).sort(), [
      "excerpts",
      "question",
      "topic",
    ]);
    assert.ok(data.excerpts.length <= 3);
    assert.deepEqual(Object.keys(data.excerpts[0]).sort(), [
      "excerpt",
      "lesson",
      "source",
    ]);
    assert.match(data.excerpts[0].excerpt, /Biến/);
    assert.ok(
      !options.body.includes(learner.email) &&
        !options.body.includes("advanced-q1"),
    );
    calls.push(data);
    return reply();
  };
  try {
    const status = ok(
      "operations reports AI configuration",
      await request(owner, "operations"),
    );
    assert.equal(status.ai_configured, true);
    const { thread } = ok(
      "start a grounded AI conversation",
      await request(learner, "tutor-create", { course_id: courseId }),
      201,
    );
    const send = (version, text = question, id = crypto.randomUUID()) =>
      request(learner, "tutor-message", {
        thread_id: thread.id,
        question: text,
        version,
        request_id: id,
      });

    const batchId = crypto.randomUUID();
    const first = ok(
      "AI answer is grounded and omits model reasoning",
      await send(thread.version, question, batchId),
      201,
    );
    assert.deepEqual(
      calls.map((call) => call.question),
      [question],
    );
    assert.equal(first.messages[0].mode, "WORKERS_AI");
    assert.match(
      first.messages[0].answer,
      /Biến lưu trữ dữ liệu trong bộ nhớ\. \[1\]/,
    );
    assert.equal(first.messages[0].citations[0].course_id, courseId);
    assert.equal(first.messages[0].citations[0].source_number, 1);
    ok(
      "AI retry returns the saved answer",
      await send(thread.version, question, batchId),
    );
    assert.equal(calls.length, 1);

    reply = async () =>
      Response.json({
        success: true,
        result: { response: "Trích sai nguồn [99]" },
      });
    const second = ok(
      "invalid AI citation falls back to extracts",
      await send(first.thread.version, "Ví dụ?"),
      201,
    );
    assert.equal(
      second.messages.find((message) => message.question === "Ví dụ?").mode,
      "EXTRACTIVE_SEARCH",
    );
    assert.equal(calls.at(-1).topic, question);

    reply = async () => new Response("", { status: 429 });
    const providerErrorId = crypto.randomUUID();
    const third = ok(
      "provider quota error falls back to extracts",
      await send(second.thread.version, question, providerErrorId),
      201,
    );
    assert.equal(
      third.messages.find((message) => message.request_id === providerErrorId)
        .mode,
      "EXTRACTIVE_SEARCH",
    );
    const beforeUnknown = calls.length;
    const fourth = ok(
      "skip AI when the course has no matching source",
      await send(third.thread.version, "xyzunfindable"),
      201,
    );
    assert.equal(calls.length, beforeUnknown);
    assert.deepEqual(
      fourth.messages.find((message) => message.question === "xyzunfindable")
        .citations,
      [],
    );

    const greetingThread = ok(
      "start a conversation for greetings",
      await request(learner, "tutor-create", { course_id: courseId }),
      201,
    ).thread;
    const greeting = ok(
      "a greeting works without looking up sources",
      await request(learner, "tutor-message", {
        thread_id: greetingThread.id,
        question: "Xin chào",
        version: greetingThread.version,
        request_id: crypto.randomUUID(),
      }),
      201,
    );
    assert.equal(greeting.messages[0].mode, "CONVERSATION");
    assert.deepEqual(greeting.messages[0].citations, []);
    assert.equal(calls.length, beforeUnknown);

    const insert = database.prepare(
      "INSERT INTO tutor_ai_calls VALUES(?,?,?,?,?)",
    );
    const clearFixtureCalls = database.prepare(
      "DELETE FROM tutor_ai_calls WHERE thread_id='quota-fixture'",
    );
    const now = new Date().toISOString();
    for (let index = 0; index < 8; index++) {
      insert.run(
        crypto.randomUUID(),
        learner.userId,
        "quota-fixture",
        index,
        now,
      );
    }
    const fifth = ok(
      "per-learner AI limit still allows extractive help",
      await send(fourth.thread.version),
      201,
    );
    assert.equal(calls.length, beforeUnknown);
    clearFixtureCalls.run();
    for (let index = 0; index < 100; index++) {
      insert.run(
        crypto.randomUUID(),
        "other-quota-users",
        "quota-fixture",
        index,
        now,
      );
    }
    const sixth = ok(
      "application daily AI cap still allows extractive help",
      await send(fifth.thread.version),
      201,
    );
    assert.equal(calls.length, beforeUnknown);
    clearFixtureCalls.run();

    const invoked = Promise.withResolvers();
    const release = Promise.withResolvers();
    reply = async () => {
      invoked.resolve();
      await release.promise;
      return Response.json({
        success: true,
        result: { response: "Biến lưu dữ liệu. [1]" },
      });
    };
    const pending = send(sixth.thread.version);
    try {
      await Promise.race([
        invoked.promise,
        pending.then(() => {
          throw Error("AI call was not made");
        }),
      ]);
      ok(
        "concurrent AI send for the same conversation version is rejected",
        await send(sixth.thread.version),
        409,
      );
      assert.equal(calls.length, beforeUnknown + 1);
    } finally {
      release.resolve();
      ok(
        "first concurrent AI send commits its answer once",
        await pending,
        201,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
    delete env.CLOUDFLARE_ACCOUNT_ID;
    delete env.CLOUDFLARE_AI_TOKEN;
  }
}
