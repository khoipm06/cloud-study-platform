import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { AiProvider, aiConfiguration } from "../lib/aws/ai-provider";
import { tutorAnswer, reserveTutorRequest } from "../lib/aws/ai-tutor";
import { aiQuizWrite } from "../lib/aws/ai-quiz";
import { labHint } from "../lib/aws/lab-hints";
import { analyzeGaps, scheduleRemedial } from "../lib/aws/study-coach";
import { serviceIdentity } from "../lib/aws/mcp-auth";
import { tutorDocuments } from "../lib/aws/tutor-documents";
import { directUpload } from "../lib/aws/uploads";
import { S3Storage } from "../lib/aws/storage";
import type { PostgresDatabase } from "../lib/aws/postgres";

export async function runAwsFeatureChecks(database: PostgresDatabase) {
  class Failure extends Error {
    constructor(
      readonly status: number,
      message: string,
    ) {
      super(message);
    }
  }
  const statement = (sql: string, ...args: any[]) =>
    database.prepare(sql).bind(...args);
  const s: any = {
    db: () => database,
    statement,
    one: async (sql: string, ...args: any[]) => statement(sql, ...args).first(),
    all: async (sql: string, ...args: any[]) =>
      (await statement(sql, ...args).all()).results,
    run: async (sql: string, ...args: any[]) => statement(sql, ...args).run(),
    uid: randomUUID,
    now: () => new Date().toISOString(),
    str: (value: any) => {
      if (typeof value !== "string" || !value.trim())
        throw new Failure(422, "Invalid value");
      return value;
    },
    fail: (status: number, message: string) => {
      throw new Failure(status, message);
    },
    json: (data: any, status = 200) => Response.json(data, { status }),
    env: {},
  };
  s.course = async (id: string) =>
    s.one("SELECT * FROM courses WHERE id=?", id);
  s.access = async (user: any, course: any) => {
    if (
      user.role === "ADMIN" ||
      course.owner_id === user.id ||
      (await s.one(
        "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
        user.id,
        course.id,
      ))
    )
      return;
    throw new Failure(403, "Access denied");
  };
  s.owns = (user: any, course: any) =>
    user.role === "ADMIN" || course.owner_id === user.id;
  s.assertEditable = (user: any, course: any) => {
    if (!s.owns(user, course)) throw new Failure(403, "Access denied");
  };
  s.checkVersion = (row: any, body: any) => {
    if (row.version !== body.version) throw new Failure(409, "Stale version");
  };
  s.log = (user: any, action: string, resource: string, reason = "") =>
    s.run(
      "INSERT INTO audit(id,actor_id,action,resource,reason,created_at) VALUES(?,?,?,?,?,?)",
      randomUUID(),
      user.id,
      action,
      resource,
      reason,
      s.now(),
    );
  const instructor = { id: "aws-test-instructor", role: "INSTRUCTOR" },
    learner = { id: "aws-test-learner", role: "LEARNER" },
    admin = { id: "aws-test-admin", role: "ADMIN" };
  for (const user of [instructor, learner, admin])
    await s.run(
      "INSERT INTO members(id,name,email,role,created_at) VALUES(?,?,?,?,?)",
      user.id,
      user.id,
      user.id + "@example.test",
      user.role,
      s.now(),
    );
  for (const id of ["aws-test-course", "aws-other-course"])
    await s.run(
      "INSERT INTO courses(id,owner_id,title,description,category,level,color,status,created_at) VALUES(?,?,?,'Description','Technology','Beginner','mint','PUBLISHED',?)",
      id,
      instructor.id,
      id,
      s.now(),
    );
  await s.run(
    "INSERT INTO lessons(id,course_id,title,content,position,minutes) VALUES('aws-test-lesson','aws-test-course','Variables','Variables store values in memory.',1,10)",
  );
  await s.run(
    "INSERT INTO lessons(id,course_id,title,content,position,minutes) VALUES('aws-other-lesson','aws-other-course','Private data','Never reveal the other course secret.',1,10)",
  );
  await s.run(
    "INSERT INTO enrollments(user_id,course_id,created_at) VALUES(?,'aws-test-course',?)",
    learner.id,
    s.now(),
  );
  await s.run(
    "INSERT INTO tutor_threads(id,user_id,course_id,title,created_at,updated_at) VALUES('aws-thread',?,'aws-test-course','Test',?,?)",
    learner.id,
    s.now(),
    s.now(),
  );
  await Promise.all(
    Array.from({ length: 20 }, () =>
      reserveTutorRequest(s, learner, randomUUID()),
    ),
  );
  await assert.rejects(
    reserveTutorRequest(s, learner, randomUUID()),
    (error: any) => error.status === 429,
  );
  await s.run("DELETE FROM ai_daily_reservations WHERE user_id=?", learner.id);
  console.log("PASS atomic 20-request UTC quota under concurrent reservations");

  const documentId = randomUUID();
  const removedTurn = randomUUID();
  const retainedTurn = randomUUID();
  const document = () =>
    s.run(
      "INSERT INTO tutor_documents(id,thread_id,name,content,created_at) VALUES(?,'aws-thread','Material','Private lesson text',?)",
      documentId,
      s.now(),
    );
  const addTurn = async (id: string, documentIds: string[]) => {
    await s.run(
      "INSERT INTO tutor_messages(id,thread_id,request_id,question,answer,citations,mode,created_at) VALUES(?,'aws-thread',?,'Question','Answer','[]','RAG',?)",
      id,
      id,
      s.now(),
    );
    await s.run(
      "INSERT INTO tutor_message_sources(message_id,document_ids) VALUES(?,?)",
      id,
      JSON.stringify(documentIds),
    );
  };
  await document();
  await addTurn(removedTurn, [documentId]);
  await addTurn(retainedTurn, []);
  await tutorDocuments.remove(s, { id: "aws-thread" }, learner, documentId);
  assert.equal(
    await s.one("SELECT id FROM tutor_messages WHERE id=?", removedTurn),
    null,
  );
  assert.ok(
    await s.one("SELECT id FROM tutor_messages WHERE id=?", retainedTurn),
  );
  await document();
  await addTurn(removedTurn, [documentId]);
  await database.batch(tutorDocuments.restoreCleanup(s));
  assert.equal(
    await s.one("SELECT id FROM tutor_documents WHERE id=?", documentId),
    null,
  );
  assert.equal(
    await s.one("SELECT id FROM tutor_messages WHERE id=?", removedTurn),
    null,
  );
  assert.ok(
    await s.one("SELECT id FROM tutor_messages WHERE id=?", retainedTurn),
  );
  await s.run("DELETE FROM tutor_messages WHERE id=?", retainedTurn);
  console.log(
    "PASS private document deletion removes uncited dependent turns and survives restore",
  );

  const storage = new S3Storage("test-bucket", "ap-southeast-1");
  storage.client.config.credentials = async () => ({
    accessKeyId: "test-access-key",
    secretAccessKey: "test-signing-key",
  });
  const put = new URL(
    await storage.upload("test.png", 8, "image/png", "A".repeat(43) + "="),
  );
  const signedHeaders = put.searchParams.get("X-Amz-SignedHeaders")?.split(";");
  assert.ok(signedHeaders?.includes("x-amz-checksum-sha256"));
  assert.ok(signedHeaders?.includes("content-type"));
  assert.ok(!put.searchParams.has("x-amz-checksum-sha256"));
  console.log("PASS S3 PUT URL signs the content type and checksum headers");

  const backing = Buffer.from([99, 1, 2, 3, 99]);
  storage.client.send = (async () => ({
    Body: { transformToByteArray: async () => backing.subarray(1, 4) },
  })) as any;
  const object = await storage.get("materials/test");
  assert.deepEqual([...new Uint8Array(await object!.arrayBuffer())], [1, 2, 3]);
  console.log(
    "PASS S3 bounded background reads exclude unrelated buffer bytes",
  );

  s.lesson = async (user: any, id: string) => {
    const l = await s.one("SELECT * FROM lessons WHERE id=?", id),
      c = await s.course(l.course_id);
    s.assertEditable(user, c);
    return { l, c };
  };
  const transferred: string[] = [];
  s.env.BUCKET = {
    upload: async () =>
      "https://test-bucket.s3.ap-southeast-1.amazonaws.com/upload",
    head: async () => ({
      size: 8,
      mime: "application/pdf",
      checksum: "A".repeat(43) + "=",
      etag: "test-etag",
    }),
    prefix: async () =>
      new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 49, 46, 55]),
    copy: async (source: string, destination: string) => {
      transferred.push(source, destination);
    },
    delete: async () => {},
  };
  const uploadRequest = (body: any) =>
    new Request("https://test.local/api/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const intent: any = await (
    await directUpload(
      s,
      uploadRequest({
        lesson_id: "aws-test-lesson",
        name: "test.pdf",
        size: 8,
        mime: "application/pdf",
        checksum: "A".repeat(43) + "=",
      }),
      ["upload-url"],
      instructor,
    )
  ).json();
  assert.equal(intent.expires_in, 300);
  await assert.rejects(
    directUpload(
      s,
      uploadRequest({ id: intent.id }),
      ["upload-complete"],
      learner,
    ),
    (error: any) => error.status === 404,
  );
  assert.equal(
    (
      await directUpload(
        s,
        uploadRequest({ id: intent.id }),
        ["upload-complete"],
        instructor,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await directUpload(
        s,
        uploadRequest({ id: intent.id }),
        ["upload-complete"],
        instructor,
      )
    ).status,
    200,
  );
  assert.equal(transferred.length, 2);
  assert.ok(transferred[0].startsWith("materials/detached/"));
  console.log(
    "PASS direct S3 upload intent enforces ownership and idempotent finalization",
  );

  process.env.AI_PROVIDER = "gemini";
  process.env.AI_ENABLED = "true";
  process.env.GEMINI_API_KEY = "test-only-key";
  const originalJson = AiProvider.prototype.json,
    originalEmbed = AiProvider.prototype.embed;
  let payload: any;
  AiProvider.prototype.embed = async () =>
    Array(1024)
      .fill(0)
      .map((_, index) => (index === 0 ? 1 : 0));
  AiProvider.prototype.json = async (_system: string, data: any) => {
    payload = data;
    return {
      answer: "Variables store values.",
      citations: [
        {
          source_id: 1,
          quote: "Variables store values in memory.",
        },
      ],
    };
  };
  try {
    const vector = Array(1024)
      .fill(0)
      .map((_, index) => (index === 0 ? 1 : 0));
    for (const [lesson, course, title, quote] of [
      [
        "aws-test-lesson",
        "aws-test-course",
        "Variables",
        "Variables store values in memory.",
      ],
      [
        "aws-other-lesson",
        "aws-other-course",
        "Private data",
        "Never reveal the other course secret.",
      ],
    ]) {
      await s.run(
        "INSERT INTO rag_chunks(id,course_id,lesson_id,lesson_title,quote,content_hash,model,embedding) VALUES(?,?,?,?,?,?,?,?::vector)",
        randomUUID(),
        course,
        lesson,
        title,
        quote,
        createHash("sha256").update(quote).digest("hex"),
        "gemini:gemini-embedding-001",
        JSON.stringify(vector),
      );
    }
    const thread = { course_id: "aws-test-course" };
    const reply = await tutorAnswer(
      s,
      learner,
      thread,
      "What are variables?",
      [
        {
          lesson_id: "aws-test-lesson",
          lesson_title: "Variables",
          excerpt: "Variables store values in memory.",
        },
      ],
      AbortSignal.timeout(10000),
    );
    assert.equal(reply?.mode, "RAG");
    assert.equal(reply?.citations.length, 1);
    assert.ok(!JSON.stringify(payload).includes("other course secret"));
    await assert.rejects(
      s.access(learner, await s.course("aws-other-course")),
      (error: any) => error.status === 403,
    );
    AiProvider.prototype.json = async () => ({
      answer: "Unsupported answer",
      citations: [
        {
          source_id: 999,
          quote: "Never reveal the other course secret.",
        },
      ],
    });
    const denied = await tutorAnswer(
      s,
      learner,
      thread,
      "Question",
      [
        {
          lesson_id: "aws-test-lesson",
          lesson_title: "Variables",
          excerpt: "Variables store values in memory.",
        },
      ],
      AbortSignal.timeout(10000),
    );
    assert.equal(denied, null);
    assert.ok(payload.sources.length <= 4);
    console.log(
      "PASS semantic retrieval and citations remain scoped to the enrolled course",
    );

    AiProvider.prototype.json = async () => ({
      questions: [
        {
          prompt: "What stores values?",
          options: ["Variables", "Colors", "Pages", "Fonts"],
          correct: 0,
          explanation: "Variables store values.",
          lesson_id: "aws-test-lesson",
        },
      ],
    });
    const generated = await aiQuizWrite(
      s,
      ["tutor-generate-quiz"],
      instructor,
      {
        course_id: "aws-test-course",
        lesson_id: "aws-test-lesson",
        question_count: 1,
        difficulty: "EASY",
      },
    );
    assert.equal(generated.status, 201);
    const output: any = await generated.json(),
      draftId = output.questions[0].id;
    assert.equal(
      (
        await s.one(
          "SELECT count(*) n FROM question_bank WHERE course_id='aws-test-course'",
        )
      ).n,
      0,
    );
    await assert.rejects(
      aiQuizWrite(s, ["tutor-generate-quiz"], learner, {
        course_id: "aws-test-course",
      }),
      (error: any) => error.status === 403,
    );
    await aiQuizWrite(s, ["tutor-quiz-review"], instructor, {
      course_id: "aws-test-course",
      id: draftId,
      version: 1,
      action: "ACCEPT",
    });
    assert.equal(
      (await s.one("SELECT count(*) n FROM question_bank WHERE id=?", draftId))
        .n,
      1,
    );
    console.log(
      "PASS AI quiz remains a draft until explicit owner confirmation",
    );

    const question = {
      id: "gap-q",
      prompt: "Test",
      options: ["A", "B"],
      correct: 0,
      explanation: "A",
      lesson_id: "aws-test-lesson",
    };
    await s.run(
      "INSERT INTO attempts(id,user_id,course_id,snapshot,answers,score,status,created_at,expires_at,submitted_at) VALUES('aws-gap-attempt',?,'aws-test-course',?,'{}',0,'SUBMITTED',?,?,?)",
      learner.id,
      JSON.stringify([question]),
      s.now(),
      s.now(),
      s.now(),
    );
    assert.equal(
      (await analyzeGaps(s, admin, learner.id)).lessons[0].error_rate,
      1,
    );
    await assert.rejects(
      analyzeGaps(s, learner, learner.id),
      (error: any) => error.status === 403,
    );
    const scheduled = await scheduleRemedial(s, admin, {
      user_id: learner.id,
      lesson_ids: ["aws-test-lesson"],
    });
    const session = await s.one(
      "SELECT * FROM study_sessions WHERE id=?",
      scheduled.sessions[0].id,
    );
    assert.equal(
      Date.parse(session.starts_at) - Date.parse(session.reminder_at),
      15 * 60000,
    );
    assert.equal(
      (
        await scheduleRemedial(s, admin, {
          user_id: learner.id,
          lesson_ids: ["aws-test-lesson"],
        })
      ).sessions[0].id,
      session.id,
    );
    console.log(
      "PASS adaptive coach enforces access and schedules an idempotent 15-minute reminder",
    );

    await s.run(
      "INSERT INTO lab_exercises(id,course_id,title,instructions,starter_code,cases,created_at,updated_at) VALUES('aws-hint-lab','aws-test-course','Example lab','Read and print values.','','[]',?,?)",
      s.now(),
      s.now(),
    );
    const results = [
      { index: 1, status: 4, hidden: false, output: "2", error: "" },
      {
        index: 2,
        status: 4,
        hidden: true,
        output: "HIDDEN_OUTPUT_SENTINEL",
        error: "HIDDEN_ERROR_SENTINEL",
      },
    ];
    await s.run(
      "INSERT INTO lab_runs(id,lab_id,course_id,user_id,lab_version,snapshot,source_code,results,status,created_at,updated_at,expires_at) VALUES('aws-hint-run','aws-hint-lab','aws-test-course',?,1,?,'print(2)',?,'COMPLETED',?,?,?)",
      learner.id,
      JSON.stringify({
        cases: [{ stdin: "HIDDEN_INPUT_SENTINEL", expected_output: "SECRET" }],
      }),
      JSON.stringify(results),
      s.now(),
      s.now(),
      s.now(),
    );
    AiProvider.prototype.json = async (_system: string, data: any) => {
      payload = data;
      return {
        line: 1,
        observation: "Check the arithmetic.",
        guiding_question: "What should the visible example print?",
      };
    };
    const hint = await labHint(s, ["tutor-lab-hint"], learner, {
      run_id: "aws-hint-run",
    });
    assert.equal(hint.status, 200);
    assert.ok(!JSON.stringify(payload).includes("HIDDEN_"));
    assert.ok(!JSON.stringify(payload).includes("SECRET"));
    await assert.rejects(
      labHint(s, ["tutor-lab-hint"], instructor, { run_id: "aws-hint-run" }),
      (error: any) => error.status === 404,
    );
    console.log(
      "PASS Socratic hint excludes hidden input, output and diagnostics",
    );

    process.env.MCP_SIGNING_KEY =
      "test-only-signing-key-with-at-least-32-chars";
    const claims = Buffer.from(
      JSON.stringify({
        sub: admin.id,
        scope: ["run_operations"],
        exp: Math.floor(Date.now() / 1000) + 120,
        jti: randomUUID(),
      }),
    ).toString("base64url");
    const token =
      claims +
      "." +
      createHmac("sha256", process.env.MCP_SIGNING_KEY)
        .update(claims)
        .digest("base64url");
    const request = new Request("https://test.local/api/operations-run", {
      headers: { Authorization: "Bearer " + token },
    });
    assert.equal(
      (await serviceIdentity(s, request, ["operations-run"])).id,
      admin.id,
    );
    await assert.rejects(
      serviceIdentity(s, request, ["operations-run"]),
      (error: any) => error.status === 401,
    );
    console.log("PASS signed MCP service authorization rejects token replay");

    AiProvider.prototype.json = originalJson;
    AiProvider.prototype.embed = originalEmbed;
    const openaiConfig = aiConfiguration({
      AI_ENABLED: "true",
      AI_PROVIDER: "openai",
      OPENAI_API_KEY: "test-openai-key",
      OPENAI_BASE_URL: "https://integrate.api.nvidia.com/v1/",
      OPENAI_CHAT_MODEL: "nvidia/nemotron-3.5-lightning-30b-a3b",
      OPENAI_EMBEDDING_MODEL: "nvidia/nemotron-3.5-embed-1b",
      OPENAI_DISABLE_THINKING: "true",
      OPENAI_EMBEDDING_INPUT_TYPE: "true",
    });
    assert.ok(openaiConfig && openaiConfig.provider === "openai");
    assert.equal(openaiConfig.baseUrl, "https://integrate.api.nvidia.com/v1");
    const openaiProvider = new AiProvider(openaiConfig);
    assert.equal(
      openaiProvider.indexKey,
      "openai:nvidia/nemotron-3.5-embed-1b",
    );
    const originalFetch = globalThis.fetch;
    const fetchCalls: Array<{
      url: string;
      headers: Record<string, string>;
      body: any;
    }> = [];
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      fetchCalls.push({
        url: String(url),
        headers: (init?.headers as Record<string, string>) || {},
        body: JSON.parse(String(init?.body || "{}")),
      });
      if (String(url).endsWith("/chat/completions"))
        return Response.json({
          choices: [{ message: { content: JSON.stringify({ ok: true }) } }],
        });
      return Response.json({ data: [{ embedding: Array(1024).fill(0.5) }] });
    }) as typeof fetch;
    try {
      const jsonReply = await openaiProvider.json(
        "System prompt",
        { question: "test" },
        AbortSignal.timeout(5000),
      );
      assert.deepEqual(jsonReply, { ok: true });
      const embedReply = await openaiProvider.embed(
        "Query text",
        AbortSignal.timeout(5000),
        "query",
      );
      assert.equal(embedReply.length, 1024);
      assert.equal(
        fetchCalls[0].url,
        "https://integrate.api.nvidia.com/v1/chat/completions",
      );
      assert.equal(
        fetchCalls[0].headers.Authorization,
        "Bearer test-openai-key",
      );
      assert.deepEqual(fetchCalls[0].body.chat_template_kwargs, {
        enable_thinking: false,
      });
      assert.equal(
        fetchCalls[1].url,
        "https://integrate.api.nvidia.com/v1/embeddings",
      );
      assert.equal(fetchCalls[1].body.input_type, "query");
      assert.equal(fetchCalls[1].body.dimensions, 1024);
      console.log(
        "PASS OpenAI-compatible AI provider sends NIM chat and embedding contracts",
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  } finally {
    AiProvider.prototype.json = originalJson;
    AiProvider.prototype.embed = originalEmbed;
    for (const key of [
      "AI_PROVIDER",
      "AI_ENABLED",
      "GEMINI_API_KEY",
      "OPENAI_API_KEY",
      "MCP_SIGNING_KEY",
    ])
      delete process.env[key];
  }
}
