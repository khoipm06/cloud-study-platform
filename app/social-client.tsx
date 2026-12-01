"use client";
import { uploadFile } from "./direct-upload";
import { useState, useEffect, useRef } from "react";
import {
  MessageCircle,
  Plus,
  Send,
  Paperclip,
  Download,
  Trash2,
  ShieldCheck,
  RefreshCw,
  Users,
} from "lucide-react";
import { featureApi as api, Pagination } from "./features-client";
import { Dialog } from "./dialog";
function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    lock = useRef(false);
  return {
    busy,
    error,
    setError,
    run: async (fn: () => Promise<void>) => {
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      setError("");
      try {
        await fn();
      } catch (e: any) {
        setError(e.message);
      } finally {
        setBusy(false);
        lock.current = false;
      }
    },
  };
}
export function AttachmentBox({
  user,
  postId,
  messageId,
  canUpload = false,
}: {
  user: any;
  postId?: string;
  messageId?: string;
  canUpload?: boolean;
}) {
  const [data, setData] = useState<any>(null);
  const { busy, error, run, setError } = useTask();
  const query = new URLSearchParams(
    postId ? { post_id: postId } : { message_id: messageId! },
  ).toString();
  const load = async () => setData(await api("attachments?" + query));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [postId, messageId]);
  useEffect(() => {
    if (!data?.files.some((f: any) => f.status === "PENDING")) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        load().catch((e) => setError(e.message));
    }, 15000);
    return () => clearInterval(t);
  }, [data?.files.some((f: any) => f.status === "PENDING"), postId, messageId]);
  if (!canUpload && !data?.files.length && !error) return null;

  return (
    <section className="attachment-box">
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {data?.files.map((f: any) => (
        <div className="attachment-row" key={f.id}>
          <Paperclip size={15} />
          <div>
            <b>{f.name}</b>
            <small>
              {Math.ceil(f.size / 1024)} KiB ·{" "}
              {f.status === "PENDING"
                ? "Đang chờ kiểm tra tệp"
                : f.status === "REJECTED"
                  ? "Đã từ chối"
                  : f.scan_result === "MANUAL_APPROVED"
                    ? "Đã duyệt thủ công"
                    : "Đã quét tệp"}
            </small>
          </div>
          {f.status === "READY" && (
            <a
              className="text-btn"
              href={"/api/community-file/" + f.id}
              download
              aria-label={"Tải " + f.name}
            >
              <Download size={15} />
            </a>
          )}
          {f.owner_id === user.id && (
            <button
              className="icon-btn"
              aria-label={"Gỡ " + f.name}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("community-file-delete", {
                    id: f.id,
                    version: f.version,
                  });
                  await load();
                })
              }
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ))}
      {canUpload && (!data || data.files.length < 3) && (
        <label className={`upload-btn ${busy ? "disabled" : ""}`}>
          <Paperclip size={14} /> Đính kèm PDF / ảnh
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              run(async () => {
                const body = new FormData();
                if (postId) body.set("post_id", postId);
                else body.set("message_id", messageId!);
                body.set("file", f);
                const r = await uploadFile("/api/community-upload", {
                  method: "POST",
                  headers: { "X-Mo-Hoc": "1" },
                  body,
                });
                const result: any = await r.json();
                if (!r.ok) throw new Error(result.error);
                await load();
              });
              e.target.value = "";
            }}
          />
        </label>
      )}
      {canUpload && (
        <p className="form-help">
          Tối đa 3 tệp, mỗi tệp 5 MiB. Tệp được cách ly; quản trị có thể tải để
          kiểm tra trước khi duyệt; duyệt thủ công không phải quét mã độc.
        </p>
      )}
    </section>
  );
}
export function MessagesPage({
  user,
  courses,
  conversationId,
  onChanged,
}: {
  user: any;
  courses: any[];
  conversationId?: string;
  onChanged: () => Promise<any>;
}) {
  const [list, setList] = useState<any>(null),
    [thread, setThread] = useState<any>(null),
    [page, setPage] = useState(1),
    [body, setBody] = useState(""),
    [start, setStart] = useState(false),
    [courseId, setCourseId] = useState(""),
    [people, setPeople] = useState<any[]>([]),
    [q, setQ] = useState(""),
    [files, setFiles] = useState("");
  const { busy, error, run, setError } = useTask();
  const currentView = useRef({ conversationId, page });
  currentView.current = { conversationId, page };
  const loadList = async () => setList(await api("conversations"));
  const load = async () => {
    await loadList();
    if (conversationId) {
      const d = await api("messages/" + conversationId + "?page=" + page);
      if (
        currentView.current.conversationId !== conversationId ||
        currentView.current.page !== page
      )
        return;
      setThread(d);
      await api("message-read", { conversation_id: conversationId });
    }
  };
  useEffect(() => {
    setThread(null);
    setPage(1);
    setFiles("");
  }, [conversationId]);
  useEffect(() => {
    if (user) load().catch((e) => setError(e.message));
  }, [user?.id, conversationId, page]);
  useEffect(() => {
    if (!user || !conversationId) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        load().catch((e) => setError(e.message));
    }, 5000);
    return () => clearInterval(t);
  }, [user?.id, conversationId, page]);
  useEffect(() => {
    if (!courseId) {
      setPeople([]);
      return;
    }
    let live = true;
    api("community-people/" + courseId + "?q=" + encodeURIComponent(q))
      .then((d) => {
        if (live) setPeople(d.people);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [courseId, q]);
  if (!user)
    return (
      <div className="blank">
        <MessageCircle />
        <h3>Đăng nhập để nhắn tin</h3>
        <p>Trao đổi riêng với thành viên trong cùng khóa học.</p>
        <a className="btn primary" href="#auth">
          Đăng nhập
        </a>
      </div>
    );
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">MỘT CUỘC TRAO ĐỔI, THÊM MỘT GÓC NHÌN</div>
          <h1>Tin nhắn riêng</h1>
          <p>Hội thoại theo nhóm học, chỉ hai người tham gia xem được.</p>
        </div>
        <button className="btn primary" onClick={() => setStart(true)}>
          <Plus size={15} /> Hội thoại mới
        </button>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <div className="message-preference">
        <label>
          <input
            type="checkbox"
            checked={!!user.dm_enabled}
            disabled={busy}
            onChange={(e) =>
              run(async () => {
                await api("message-preference", { enabled: e.target.checked });
                await onChanged();
              })
            }
          />{" "}
          Cho phép thành viên cùng khóa nhắn tin cho tôi
        </label>
      </div>
      <div className="messenger-layout">
        <aside className="panel conversation-list">
          {list?.conversations.map((c: any) => (
            <button
              key={c.id}
              className={conversationId === c.id ? "selected" : ""}
              onClick={() => {
                window.location.hash = "messages/" + c.id;
              }}
            >
              <span className="avatar">{c.peer_name.slice(0, 1)}</span>
              <div>
                <b>{c.peer_name}</b>
                <small>{c.course_title}</small>
              </div>
              {c.unread > 0 && <span className="unread-count">{c.unread}</span>}
            </button>
          ))}
          {list && !list.conversations.length && (
            <p className="advanced-pad muted">
              Chưa có hội thoại. Chọn một thành viên trong khóa học để bắt đầu.
            </p>
          )}
        </aside>
        <section className="panel messenger-thread">
          {!conversationId ? (
            <div className="blank">
              <MessageCircle />
              <h3>Chọn một cuộc trò chuyện</h3>
              <p>Tin nhắn mới được cập nhật mỗi 5 giây khi trang đang mở.</p>
            </div>
          ) : thread ? (
            <>
              <div className="panel-heading">
                <div>
                  <h2>{thread.peer.name}</h2>
                  <p className="form-help">Hội thoại riêng trong nhóm học</p>
                </div>
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("message-block", {
                        conversation_id: conversationId,
                        blocked: !thread.blocked_by_me,
                      });
                      await load();
                    })
                  }
                >
                  {thread.blocked_by_me ? "Bỏ chặn" : "Chặn người này"}
                </button>
              </div>
              <div className="message-history">
                {thread.messages.map((m: any) => (
                  <article
                    className={`message-bubble ${m.sender_id === user.id ? "mine" : ""}`}
                    key={m.id}
                  >
                    <p>
                      {m.deleted ? "Tin nhắn đã được người gửi gỡ." : m.body}
                    </p>
                    <div className="message-meta">
                      <small>
                        {new Date(m.created_at).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {m.sender_id === user.id && m.read_at
                          ? " · Đã đọc"
                          : ""}
                      </small>
                      {!m.deleted && (
                        <>
                          {(m.has_attachments || m.sender_id === user.id) && (
                            <button
                              type="button"
                              className="text-btn"
                              aria-expanded={files === m.id}
                              aria-label={m.has_attachments ? "Tệp đính kèm" : "Đính kèm tệp"}
                              title={m.has_attachments ? "Tệp đính kèm" : "Đính kèm tệp"}
                              onClick={() => setFiles(files === m.id ? "" : m.id)}
                            >
                              <Paperclip size={12} aria-hidden="true" />
                              {!!m.has_attachments && "Tệp"}
                            </button>
                          )}
                          {m.sender_id === user.id && (
                            <button
                              className="text-btn"
                              disabled={busy}
                              onClick={() =>
                                run(async () => {
                                  await api("message-delete", {
                                    id: m.id,
                                    version: m.version,
                                  });
                                  await load();
                                })
                              }
                            >
                              Gỡ
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {files === m.id && !m.deleted && (m.has_attachments || m.sender_id === user.id) ? (
                      <AttachmentBox
                        user={user}
                        messageId={m.id}
                        canUpload={m.sender_id === user.id}
                      />
                    ) : null}
                  </article>
                ))}
                {!thread.messages.length && (
                  <p className="muted">
                    Bắt đầu bằng một câu hỏi hoặc lời chào.
                  </p>
                )}
              </div>
              <Pagination
                page={page}
                total={thread.total}
                limit={20}
                onChange={setPage}
              />
              {thread.blocked || !thread.peer.dm_enabled || !user.dm_enabled ? (
                <p className="advanced-pad muted">
                  Chưa thể gửi: hội thoại bị chặn hoặc một người đã tắt nhận
                  tin.
                </p>
              ) : (
                <form
                  className="message-compose"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await api("message-send", {
                        conversation_id: conversationId,
                        body,
                        request_id: crypto.randomUUID(),
                      });
                      setBody("");
                      setPage(1);
                      await load();
                    });
                  }}
                >
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    aria-label="Nội dung tin nhắn"
                    required
                    maxLength={5000}
                    placeholder="Viết điều bạn muốn trao đổi…"
                  />
                  <button
                    className="btn primary"
                    disabled={busy || !body.trim()}
                  >
                    <Send size={15} /> Gửi
                  </button>
                </form>
              )}
            </>
          ) : (
            <p className="advanced-pad muted">Đang mở hội thoại…</p>
          )}
        </section>
      </div>
      {start && (
        <Dialog title="Bắt đầu hội thoại" onClose={() => setStart(false)}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <label>
            Khóa học
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              <option value="">Chọn khóa học bạn tham gia</option>
              {courses
                .filter(
                  (c) => !c.hidden && (c.enrolled || c.owner_id === user.id),
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </label>
          {courseId && (
            <>
              <label>
                Tìm thành viên
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  maxLength={80}
                />
              </label>
              <div className="people-list">
                {people.map((p) => (
                  <div className="advanced-row" key={p.id}>
                    <span className="avatar">{p.name.slice(0, 1)}</span>
                    <div className="advanced-main">
                      <h3>{p.name}</h3>
                    </div>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const c = await api("conversation-start", {
                            course_id: courseId,
                            peer_id: p.id,
                          });
                          setStart(false);
                          await loadList();
                          window.location.hash = "messages/" + c.id;
                        })
                      }
                    >
                      Nhắn tin
                    </button>
                  </div>
                ))}
                {!people.length && (
                  <p className="muted">
                    Chưa có thành viên phù hợp đang bật nhận tin.
                  </p>
                )}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
export function FileReview() {
  const [data, setData] = useState<any>(null),
    [selected, setSelected] = useState<any>(null);
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("file-reviews"));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <div>
          <h2>
            <ShieldCheck size={18} /> Tệp cộng đồng chờ kiểm tra
          </h2>
          <p className="form-help">
            {data?.scanner_configured
              ? "Scanner tự động đã cấu hình."
              : "Chưa cấu hình scanner; tệp giữ cách ly cho đến khi được duyệt thủ công."}
          </p>
        </div>
        <button className="text-btn" disabled={busy} onClick={() => run(load)}>
          <RefreshCw size={14} /> Làm mới
        </button>
      </div>
      <div className="advanced-pad">
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {data?.files.map((f: any) => (
          <div className="advanced-row" key={f.id}>
            <div className="advanced-main">
              <h3>{f.name}</h3>
              <p>
                {f.owner_name} · {Math.ceil(f.size / 1024)} KiB ·{" "}
                {f.status === "PENDING" ? "Cách ly" : "Từ chối"}
              </p>
            </div>
            <div className="button-row">
              <a
                className="text-btn"
                href={"/api/community-file-review/" + f.id}
                download
              >
                Tải để kiểm tra
              </a>
              {f.status === "PENDING" && (
                <button className="text-btn" onClick={() => setSelected(f)}>
                  Duyệt thủ công
                </button>
              )}
            </div>
          </div>
        ))}
        {data && !data.files.length && (
          <p className="muted">Không có tệp đang chờ kiểm tra.</p>
        )}
      </div>
      {selected && (
        <Dialog
          title="Duyệt thủ công tệp cộng đồng"
          onClose={() => setSelected(null)}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <p className="learning-notice">
            Duyệt thủ công không phải quét mã độc. Chỉ mở tải cho thành viên sau
            khi bạn đã kiểm tra tệp theo quy trình của nhóm.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await api("community-file-review", {
                  id: selected.id,
                  version: selected.version,
                  status: f.status,
                  reason: f.reason,
                });
                setSelected(null);
                await load();
              });
            }}
          >
            <label>
              Kết quả
              <select name="status">
                <option value="REJECTED">Từ chối</option>
                <option value="READY">
                  Cho phép tải sau kiểm tra thủ công
                </option>
              </select>
            </label>
            <label>
              Lý do / kết quả kiểm tra
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Lưu kết quả
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
