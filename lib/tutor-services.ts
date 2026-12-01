import { boundedBody } from "./request-body";
import { searchCourseMaterials } from "./advanced-services";
import { generateTutorAnswer, tutorAiConfigured } from "./tutor-ai";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[?.!]+$/g, "")
    .trim();
const followUp = (text: string) =>
  /^(giai thich them|noi ro hon|vi du|cho vi du|tiep tuc|tai sao vay)$/.test(
    normalize(text),
  );

function tutorMode(s: any) {
  const ai_configured = s.env.AI
    ? s.env.AI.configured()
    : tutorAiConfigured(s.env);
  return {
    ai_configured,
    documents_enabled: !!s.env.TUTOR_DOCUMENTS,
    mode: ai_configured
      ? s.env.AI
        ? "RAG"
        : "WORKERS_AI"
      : "EXTRACTIVE_SEARCH",
  };
}

async function ownThread(s: any, u: any, id: any, requireAccess = true) {
  const thread = await s.one(
    "SELECT * FROM tutor_threads WHERE id=? AND user_id=?",
    s.str(id),
    u.id,
  );
  if (!thread) s.fail(404, "Không tìm thấy cuộc trò chuyện của bạn.");
  if (requireAccess) await s.access(u, await s.course(thread.course_id));
  return thread;
}
async function threadView(s: any, thread: any) {
  const rows = await s.all(
    "SELECT * FROM (SELECT * FROM tutor_messages WHERE thread_id=? ORDER BY created_at DESC,id DESC LIMIT 40) ORDER BY created_at,id",
    thread.id,
  );
  const validLessons = new Set(
    (
      await s.all("SELECT id FROM lessons WHERE course_id=?", thread.course_id)
    ).map((x: any) => x.id),
  );
  const documents = (await s.env.TUTOR_DOCUMENTS?.list(s, thread)) ?? [];
  const validDocuments = new Set(
    documents.map((document: { id: string }) => document.id),
  );
  return {
    thread,
    documents,
    ...tutorMode(s),
    messages: rows.map((m: any) => ({
      ...m,
      citations: JSON.parse(m.citations)
        .filter((citation: any) =>
          citation.document_id
            ? validDocuments.has(citation.document_id)
            : validLessons.has(citation.lesson_id),
        )
        .map((citation: any, index: number) => ({
          ...citation,
          source_number: index + 1,
        })),
    })),
    total: (
      await s.one(
        "SELECT count(*) n FROM tutor_messages WHERE thread_id=?",
        thread.id,
      )
    ).n,
  };
}
export async function tutorRead(s: any, req: Request, path: string[], u: any) {
  if (path[0] === "tutor-threads") {
    const id = s.str(new URL(req.url).searchParams.get("course_id"));
    await s.access(u, await s.course(id));
    return s.json({
      ...tutorMode(s),
      threads: await s.all(
        "SELECT * FROM tutor_threads WHERE user_id=? AND course_id=? ORDER BY updated_at DESC,id LIMIT 30",
        u.id,
        id,
      ),
    });
  }
  if (path[0] === "tutor-thread")
    return s.json(await threadView(s, await ownThread(s, u, path[1])));
  return null;
}
export async function tutorUpload(s: any, req: Request, u: any) {
  if (!s.env.TUTOR_DOCUMENTS) return s.fail(404, "Tải tài liệu chưa khả dụng.");
  const bytes = await boundedBody(req, 2200000);
  const form = await new Response(bytes, {
    headers: { "content-type": req.headers.get("content-type") || "" },
  })
    .formData()
    .catch(() => s.fail(400, "Không đọc được tệp tải lên."));
  const thread = await ownThread(s, u, form.get("thread_id"));
  await s.env.TUTOR_DOCUMENTS.upload(s, thread, u, form);
  return s.json(await threadView(s, thread), 201);
}

export async function tutorWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] === "tutor-create") {
    const c = await s.course(s.str(b.course_id));
    await s.access(u, c);
    const id = s.uid(),
      title = s.str(b.title || "Cuộc trò chuyện mới", 1, 100);
    const r = await s.run(
      `INSERT INTO tutor_threads(id,user_id,course_id,title,created_at,updated_at)
      SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM tutor_threads WHERE user_id=? AND course_id=?)<30`,
      id,
      u.id,
      c.id,
      title,
      s.now(),
      s.now(),
      u.id,
      c.id,
    );
    if (!r.meta.changes)
      s.fail(
        422,
        "Tối đa 30 cuộc trò chuyện mỗi khóa. Hãy xóa cuộc cũ trước khi tạo thêm.",
      );
    return s.json(await threadView(s, await ownThread(s, u, id)), 201);
  }
  if (
    !["tutor-message", "tutor-delete", "tutor-document-delete"].includes(
      path[0],
    )
  )
    return null;
  if (path[0] === "tutor-document-delete" && !s.env.TUTOR_DOCUMENTS)
    return null;
  const thread = await ownThread(s, u, b.thread_id, path[0] !== "tutor-delete");
  if (path[0] === "tutor-document-delete") {
    await s.env.TUTOR_DOCUMENTS.remove(s, thread, u, s.str(b.document_id));
    return s.json(await threadView(s, await ownThread(s, u, thread.id)));
  }
  if (path[0] === "tutor-delete") {
    s.checkVersion(thread, b);
    const r = s.env.TUTOR_DOCUMENTS
      ? await s.env.TUTOR_DOCUMENTS.removeThread(s, thread.id, u.id, b.version)
      : await s.run(
          "DELETE FROM tutor_threads WHERE id=? AND user_id=? AND version=?",
          thread.id,
          u.id,
          b.version,
        );
    if (!r.meta.changes)
      s.fail(409, "Cuộc trò chuyện vừa thay đổi. Hãy tải lại.");
    return s.json({ ok: true });
  }
  const requestId = s.str(b.request_id, 8, 80),
    question = s.str(b.question, 2, 2000);
  if (!/^[a-zA-Z0-9_-]+$/.test(requestId))
    s.fail(422, "Mã yêu cầu không hợp lệ.");
  const previous = await s.one(
    "SELECT question FROM tutor_messages WHERE thread_id=? AND request_id=?",
    thread.id,
    requestId,
  );
  if (previous) {
    if (previous.question !== question)
      s.fail(409, "Mã yêu cầu đã được dùng cho câu hỏi khác.");
    return s.json(await threadView(s, thread));
  }
  s.checkVersion(thread, b);
  const dayStart = s.now().slice(0, 10) + "T00:00:00.000Z";
  const daily = await s.one(
    "SELECT count(*) n FROM tutor_messages m JOIN tutor_threads t ON t.id=m.thread_id WHERE t.user_id=? AND m.created_at>=?",
    u.id,
    dayStart,
  );
  if (daily.n >= 20)
    s.fail(
      429,
      "Bạn đã dùng hết 20 lượt hỏi đáp hôm nay. Hạn mức đặt lại lúc 00:00 UTC.",
    );
  await s.env.AI?.reserve(s, u, thread.id + ":" + requestId);
  let query = question;
  if (followUp(question)) {
    const recent: { question: string }[] = await s.all(
      "SELECT question FROM tutor_messages WHERE thread_id=? ORDER BY created_at DESC,id DESC LIMIT 6",
      thread.id,
    );
    const topic = recent.find((turn) => !followUp(turn.question));
    if (topic) query = topic.question;
  }
  const greeting =
    /^(xin chao|chao( ban| anh| chi| em| tutor)?|hi|hello|hey)[\s!.?,]*$/.test(
      normalize(question),
    );
  const sources = greeting
    ? []
    : await s.env.TUTOR_DOCUMENTS?.sources(s, thread, u);
  const found = greeting
    ? { results: [] }
    : await searchCourseMaterials(s, u, thread.course_id, query, sources ?? []);
  let citations = found.results.slice(0, 4);
  const rag = greeting
    ? null
    : await s.env.AI?.tutor(
        s,
        u,
        thread,
        question,
        found.results,
        AbortSignal.timeout(26000),
        query,
      );
  const generated = greeting
    ? "Chào bạn! Bạn muốn tìm hiểu phần nào trong khóa học?"
    : s.env.AI
      ? rag?.answer
      : await generateTutorAnswer(
          s,
          u.id,
          thread,
          question,
          query === question ? "" : query.slice(0, 450),
          citations,
        );
  if (rag) citations = rag.citations;
  const answer =
    generated ??
    (citations.length
      ? "Các đoạn dưới đây liên quan đến câu hỏi của bạn. Bạn có thể mở nguồn để đọc thêm."
      : "Mình chưa tìm thấy phần liên quan. Bạn thử hỏi cụ thể hơn hoặc tải tài liệu vào cuộc trò chuyện nhé.");
  const mode = greeting
    ? "CONVERSATION"
    : rag
      ? "RAG"
      : generated
        ? "WORKERS_AI"
        : "EXTRACTIVE_SEARCH";
  const id = s.uid();
  const latest: { created_at: string } | null = await s.one(
    "SELECT created_at FROM tutor_messages WHERE thread_id=? ORDER BY created_at DESC,id DESC LIMIT 1",
    thread.id,
  );
  const now = s.now();
  // The thread version serializes turns even when the wall clock does not advance.
  const timestamp =
    latest && latest.created_at >= now
      ? new Date(Date.parse(latest.created_at) + 1).toISOString()
      : now;
  const provenance = rag?.documentIds;
  const r = await s.db().batch([
    s.statement(
      `INSERT INTO tutor_messages(id,thread_id,request_id,question,answer,citations,mode,created_at)
    SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM tutor_threads WHERE id=? AND user_id=? AND version=?)
    AND (SELECT count(*) FROM tutor_messages WHERE thread_id=?)<100
    AND (SELECT count(*) FROM tutor_messages m JOIN tutor_threads t ON t.id=m.thread_id WHERE t.user_id=? AND m.created_at>=?)<20`,
      id,
      thread.id,
      requestId,
      question,
      answer,
      JSON.stringify(citations),
      mode,
      timestamp,
      thread.id,
      u.id,
      b.version,
      thread.id,
      u.id,
      dayStart,
    ),
    ...(provenance
      ? [
          s.statement(
            `INSERT INTO tutor_message_sources(message_id,document_ids)
       SELECT id,? FROM tutor_messages WHERE id=?`,
            JSON.stringify(provenance),
            id,
          ),
        ]
      : []),
    s.statement(
      `UPDATE tutor_threads SET title=CASE WHEN title='Cuộc trò chuyện mới' THEN ? ELSE title END,version=version+1,updated_at=?
    WHERE id=? AND user_id=? AND version=? AND EXISTS(SELECT 1 FROM tutor_messages WHERE id=?)`,
      question.slice(0, 100),
      timestamp,
      thread.id,
      u.id,
      b.version,
      id,
    ),
  ]);
  if (
    !r[0].meta.changes &&
    (
      await s.one(
        "SELECT count(*) n FROM tutor_messages m JOIN tutor_threads t ON t.id=m.thread_id WHERE t.user_id=? AND m.created_at>=?",
        u.id,
        dayStart,
      )
    ).n >= 20
  )
    s.fail(
      429,
      "Bạn đã dùng hết 20 lượt hỏi đáp hôm nay. Hạn mức đặt lại lúc 00:00 UTC.",
    );
  if (!r[0].meta.changes)
    s.fail(
      409,
      "Cuộc trò chuyện vừa thay đổi hoặc đã đủ 100 lượt. Hãy tải lại rồi thử tiếp.",
    );
  return s.json(await threadView(s, await ownThread(s, u, thread.id)), 201);
}
