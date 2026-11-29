"use client";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  RefreshCw,
  Paperclip,
} from "lucide-react";
import { featureApi as api } from "./features-client";
import { Dialog } from "./dialog";

export function TutorChat({ course }: { course: any }) {
  const [threads, setThreads] = useState<any[]>([]),
    [documentsEnabled, setDocumentsEnabled] = useState(false),
    [data, setData] = useState<any>(null),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [deleting, setDeleting] = useState(false),
    [removingDocument, setRemovingDocument] = useState<{
      id: string;
      name: string;
    } | null>(null);
  const lock = useRef(false),
    sequence = useRef(0),
    pending = useRef<{ question: string; id: string } | null>(null),
    end = useRef<HTMLDivElement>(null),
    composer = useRef<HTMLTextAreaElement>(null);
  const load = async () => {
    const r = await api(
      "tutor-threads?course_id=" + encodeURIComponent(course.id),
    );
    setThreads(r.threads);
    setDocumentsEnabled(r.documents_enabled === true);
  };
  useEffect(() => {
    let live = true;
    sequence.current++;
    setData(null);
    setThreads([]);
    setQuestion("");
    setError("");
    pending.current = null;
    api("tutor-threads?course_id=" + encodeURIComponent(course.id))
      .then((r) => {
        if (live) {
          setThreads(r.threads);
          setDocumentsEnabled(r.documents_enabled === true);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
      sequence.current++;
    };
  }, [course.id]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [data?.messages?.length]);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const select = async (id: string) => {
    const n = ++sequence.current;
    const r = await api("tutor-thread/" + encodeURIComponent(id));
    if (n === sequence.current) {
      setData(r);
      setQuestion("");
      pending.current = null;
    }
  };
  const createThread = async () => {
    const thread = await api("tutor-create", { course_id: course.id });
    setData(thread);
    return thread;
  };
  const send = async () => {
    const text = question.trim();
    if (text.length < 2) return;
    const current = data ?? (await createThread());
    if (!pending.current || pending.current.question !== text)
      pending.current = { question: text, id: crypto.randomUUID() };
    const r = await api("tutor-message", {
      thread_id: current.thread.id,
      version: current.thread.version,
      question: text,
      request_id: pending.current.id,
    });
    setData(r);
    setQuestion("");
    pending.current = null;
    await load();
  };
  const upload = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) throw new Error("Tài liệu tối đa 2 MB.");
    const current = data ?? (await createThread());
    const form = new FormData();
    form.set("thread_id", current.thread.id);
    form.set("file", file);
    const response = await fetch("/api/tutor-document", {
      method: "POST",
      headers: { "X-Mo-Hoc": "1" },
      body: form,
    });
    const result: { error?: string } = await response.json();
    if (!response.ok)
      throw new Error(result.error || "Không tải được tài liệu. Thử lại nhé.");
    setData(result);
    await load();
    composer.current?.focus();
  };
  return (
    <section className="panel section tutor-panel">
      <div className="panel-heading">
        <div>
          <h2>
            <MessageCircle size={19} /> Hỏi đáp
          </h2>
          <p className="form-help">
            Hỏi về bài học hoặc tài liệu bạn thêm vào cuộc trò chuyện.
          </p>
        </div>
      </div>
      <div className="tutor-layout">
        <aside className="tutor-sidebar">
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                setData(await api("tutor-create", { course_id: course.id }));
                pending.current = null;
                setQuestion("");
                await load();
              })
            }
          >
            <Plus size={15} /> Cuộc trò chuyện mới
          </button>
          <div className="tutor-threads" aria-label="Lịch sử hỏi học liệu">
            {threads.map((t) => (
              <button
                key={t.id}
                disabled={busy}
                className={
                  "tutor-thread " + (data?.thread.id === t.id ? "selected" : "")
                }
                onClick={() => run(() => select(t.id))}
              >
                {t.title}
              </button>
            ))}
            {!threads.length && (
              <p className="form-help">
                Câu hỏi và nguồn sẽ được lưu khi bạn bắt đầu.
              </p>
            )}
          </div>
        </aside>
        <div className="tutor-main">
          {error && (
            <div className="alert" role="alert">
              {error}{" "}
              {data && (
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() => run(() => select(data.thread.id))}
                >
                  <RefreshCw size={14} /> Tải lại hội thoại
                </button>
              )}
            </div>
          )}
          <div
            className="tutor-log"
            role="log"
            aria-label="Nội dung hỏi học liệu"
            aria-live="polite"
          >
            {!data?.messages.length && (
              <div className="tutor-empty">
                <BookOpen size={28} />
                <p>Bạn muốn tìm hiểu phần nào trong khóa học?</p>
              </div>
            )}
            {data?.total > 40 && (
              <p className="form-help">
                Hiển thị 40 lượt gần nhất trong {data.total} lượt.
              </p>
            )}
            {data?.messages.map((m: any) => (
              <article className="tutor-turn" key={m.id}>
                <div className="tutor-question">
                  <b>Bạn</b>
                  <p>{m.question}</p>
                </div>
                <div className="tutor-answer">
                  <b>
                    {m.mode === "EXTRACTIVE_SEARCH"
                      ? "Trích từ tài liệu"
                      : "Trợ lý"}
                  </b>
                  <p className="tutor-answer-text">{m.answer}</p>
                  {m.citations.map((c: any) => (
                    <blockquote key={c.source_number}>
                      <p>{c.excerpt}</p>
                      {c.document_id ? (
                        <footer>
                          [{c.source_number}] {c.lesson_title}
                        </footer>
                      ) : (
                        <a
                          className="text-btn"
                          href={
                            c.material_id
                              ? "/api/files/" +
                                encodeURIComponent(c.material_id)
                              : `#learn/${c.course_id}/${c.lesson_id}`
                          }
                        >
                          <BookOpen size={14} /> [{c.source_number}]{" "}
                          {c.lesson_title}
                          {c.paragraph ? " · Đoạn " + c.paragraph : ""}
                        </a>
                      )}
                    </blockquote>
                  ))}
                </div>
              </article>
            ))}
            {busy && <p role="status">Đang xử lý…</p>}
            <div ref={end} />
          </div>
          {documentsEnabled && (
            <div className="tutor-documents">
              <label className="tutor-file">
                <Paperclip size={16} /> Thêm tài liệu
                <input
                  type="file"
                  name="file"
                  accept=".pdf,.txt,.md,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.webp"
                  disabled={busy}
                  aria-describedby={"tutor-file-help-" + course.id}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) run(() => upload(file));
                  }}
                />
              </label>
              <span className="form-help" id={"tutor-file-help-" + course.id}>
                PDF, Word, Excel, PowerPoint, ảnh, TXT hoặc Markdown · tối đa 2 MB mỗi tệp. AI nhận các đoạn liên quan đến câu hỏi.
              </span>
              {data?.documents?.map(
                (document: { id: string; name: string }) => (
                  <button
                    key={document.id}
                    type="button"
                    className="btn secondary"
                    disabled={busy}
                    title={"Xóa " + document.name}
                    onClick={() => setRemovingDocument(document)}
                  >
                    <Trash2 size={14} /> {document.name}
                  </button>
                ),
              )}
            </div>
          )}
          <form
            className="tutor-compose"
            onSubmit={(e) => {
              e.preventDefault();
              run(send);
            }}
          >
            <label className="sr-only" htmlFor={"tutor-question-" + course.id}>
              Câu hỏi về học liệu
            </label>
            <textarea
              ref={composer}
              id={"tutor-question-" + course.id}
              name="question"
              value={question}
              readOnly={busy}
              aria-describedby={"tutor-keyboard-" + course.id}
              onKeyDown={(event) => {
                if (
                  event.key !== "Enter" ||
                  event.shiftKey ||
                  event.nativeEvent.isComposing ||
                  event.nativeEvent.keyCode === 229
                )
                  return;
                event.preventDefault();
                if (!busy && !event.repeat && question.trim().length >= 2)
                  event.currentTarget.form?.requestSubmit();
              }}
              onChange={(e) => setQuestion(e.target.value)}
              required
              minLength={2}
              maxLength={2000}
              rows={2}
              placeholder="Nhập câu hỏi…"
            />
            <button
              className="btn primary"
              type="submit"
              disabled={busy || question.trim().length < 2}
            >
              <Send size={16} />
              Gửi
            </button>
          </form>
          <div className="tutor-footer">
            <span className="form-help" id={"tutor-keyboard-" + course.id}>
              Enter để gửi · Shift+Enter để xuống dòng
            </span>
            {data && (
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={14} /> Xóa cuộc trò chuyện
              </button>
            )}
          </div>
        </div>
      </div>
      {removingDocument && data && (
        <Dialog
          title="Xóa tài liệu này?"
          onClose={() => setRemovingDocument(null)}
        >
          <p>Các lượt chat trích dẫn tài liệu này cũng sẽ bị xóa.</p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => setRemovingDocument(null)}
            >
              Giữ lại
            </button>
            <button
              type="button"
              className="btn danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  setData(
                    await api("tutor-document-delete", {
                      thread_id: data.thread.id,
                      document_id: removingDocument.id,
                    }),
                  );
                  setRemovingDocument(null);
                })
              }
            >
              Xóa tài liệu
            </button>
          </div>
        </Dialog>
      )}
      {deleting && data && (
        <Dialog
          title="Xóa cuộc trò chuyện này?"
          onClose={() => setDeleting(false)}
        >
          <p>Câu hỏi và các trích đoạn trong cuộc trò chuyện này sẽ bị xóa.</p>
          <div className="modal-actions">
            <button
              className="btn secondary"
              onClick={() => setDeleting(false)}
            >
              Giữ lại
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("tutor-delete", {
                    thread_id: data.thread.id,
                    version: data.thread.version,
                  });
                  setDeleting(false);
                  setData(null);
                  await load();
                })
              }
            >
              Xóa cuộc trò chuyện
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
