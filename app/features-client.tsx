"use client";
import { useEffect, useState } from "react";
import {
  Plus,
  PenLine,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  Archive,
  Library,
  ExternalLink,
  Search,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import { videoSource } from "../lib/rules";
export async function featureApi(path: string, body?: any) {
  const r = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined
        ? {}
        : { "Content-Type": "application/json", "X-Mo-Hoc": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j: any = await r.json();
  if (!r.ok) throw new Error(j.error || "Không thể kết nối.");
  return j;
}
function Notice({ error }: { error: string }) {
  return error ? (
    <div className="alert" role="alert">
      {error}
    </div>
  ) : null;
}
export function VideoLesson({ url }: { url: string }) {
  const v = videoSource(url);
  const [play, setPlay] = useState(false);
  if (!v) return null;
  return (
    <section className="video-lesson">
      {v.embed && play ? (
        <iframe
          src={v.embed}
          title="Video bài học"
          allow="fullscreen; picture-in-picture"
          referrerPolicy="no-referrer"
          allowFullScreen
        />
      ) : (
        <div className="video-placeholder">
          <BookOpen size={32} />
          <h3>Bài học qua video</h3>
          <p>Video được cung cấp bởi trang bên ngoài.</p>
          {v.embed && (
            <button className="btn primary" onClick={() => setPlay(true)}>
              Phát video trong trang
            </button>
          )}
        </div>
      )}
      <a className="text-btn" href={v.url} target="_blank" rel="noreferrer">
        Mở video tại nguồn <ExternalLink size={14} />
      </a>
    </section>
  );
}
export function Pagination({
  page,
  total,
  limit,
  onChange,
}: {
  page: number;
  total: number;
  limit: number;
  onChange: (n: number) => void;
}) {
  const max = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pagination">
      <span>
        Trang {page}/{max} · {total} kết quả
      </span>
      <button
        className="btn secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={15} /> Trước
      </button>
      <button
        className="btn secondary"
        disabled={page >= max}
        onClick={() => onChange(page + 1)}
      >
        Sau <ChevronRight size={15} />
      </button>
    </div>
  );
}
export function CategoryManager({
  onChanged,
}: {
  onChanged: () => Promise<any>;
}) {
  const [rows, setRows] = useState<any[]>([]),
    [editing, setEditing] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = async () => setRows(await featureApi("categories"));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Danh mục khóa học</h2>
        <button
          className="text-btn"
          onClick={() => setEditing({ name: "", active: 1 })}
        >
          <Plus size={16} /> Thêm danh mục
        </button>
      </div>
      <div className="feature-body">
        <Notice error={error} />
        {editing && (
          <form
            className="inline-feature-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                await featureApi("category-save", {
                  name: f.get("name"),
                  original: editing.version ? editing.name : undefined,
                  version: editing.version,
                  active: f.get("active") === "1",
                });
                setEditing(null);
                await load();
                await onChanged();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Tên danh mục
              <input
                name="name"
                minLength={2}
                maxLength={80}
                required
                defaultValue={editing.name}
              />
            </label>
            <label>
              Trạng thái
              <select name="active" defaultValue={String(editing.active)}>
                <option value="1">Đang sử dụng</option>
                <option value="0">Ngừng sử dụng</option>
              </select>
            </label>
            <button className="btn primary" disabled={busy}>
              Lưu
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setEditing(null)}
            >
              Hủy
            </button>
          </form>
        )}
        <div className="category-list">
          {rows.map((r) => (
            <div key={r.name}>
              <span>
                <b>{r.name}</b>
                <small>
                  {r.course_count} khóa học ·{" "}
                  {r.active ? "Đang sử dụng" : "Đã ngừng sử dụng"}
                </small>
              </span>
              <button
                className="icon-btn"
                aria-label={"Sửa danh mục " + r.name}
                onClick={() => setEditing(r)}
              >
                <PenLine size={16} />
              </button>
            </div>
          ))}
        </div>
        <p className="form-help">
          Ngừng sử dụng chỉ chặn chọn danh mục cho khóa mới. Khóa đã xuất bản
          vẫn giữ nguyên dữ liệu.
        </p>
      </div>
    </section>
  );
}
export function DraftTools({
  course,
  onChanged,
  onDeleted,
}: {
  course: any;
  onChanged: () => Promise<any>;
  onDeleted: () => void;
}) {
  const [confirm, setConfirm] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (course.status !== "DRAFT") return null;
  const act = async (fn: () => Promise<any>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Cấu trúc bản nháp</h2>
        <button
          className="text-btn danger-text"
          onClick={() => setConfirm({ course: true })}
        >
          <Trash2 size={15} /> Xóa khóa nháp
        </button>
      </div>
      <div className="feature-body">
        <Notice error={error} />
        {confirm ? (
          <div className="confirm-box">
            <h3>
              {confirm.course
                ? "Xóa toàn bộ khóa nháp?"
                : "Xóa bài “" + confirm.title + "”?"}
            </h3>
            <p>
              Bài, câu hỏi liên quan và ghi chú của bản nháp sẽ bị xóa. Tệp được
              đưa vào diện dọn sau ít nhất 7 ngày. Hành động này không hoàn tác
              được.
            </p>
            <div className="button-row">
              <button
                className="btn secondary"
                onClick={() => setConfirm(null)}
              >
                Giữ lại
              </button>
              <button
                className="btn danger"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await featureApi("draft-delete", {
                      course_id: course.id,
                      version: course.version,
                      lesson_id: confirm.course ? undefined : confirm.id,
                    });
                    if (confirm.course) onDeleted();
                    else await onChanged();
                    setConfirm(null);
                  })
                }
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        ) : (
          course.lessons.map((l: any, i: number) => (
            <div className="structure-row" key={l.id}>
              <span>
                {i + 1}. {l.title}
                <small>
                  {l.required ? "Bắt buộc" : "Tự chọn"} ·{" "}
                  {l.type === "VIDEO_LINK" ? "Video" : "Bài đọc"}
                </small>
              </span>
              <button
                className="icon-btn"
                disabled={busy || i === 0}
                aria-label={"Đưa lên " + l.title}
                onClick={() =>
                  act(async () => {
                    const ids = course.lessons.map((x: any) => x.id);
                    [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                    await featureApi("lesson-order", {
                      course_id: course.id,
                      version: course.version,
                      ids,
                    });
                    await onChanged();
                  })
                }
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-btn"
                disabled={busy || i === course.lessons.length - 1}
                aria-label={"Đưa xuống " + l.title}
                onClick={() =>
                  act(async () => {
                    const ids = course.lessons.map((x: any) => x.id);
                    [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]];
                    await featureApi("lesson-order", {
                      course_id: course.id,
                      version: course.version,
                      ids,
                    });
                    await onChanged();
                  })
                }
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon-btn"
                disabled={busy}
                aria-label={"Xóa " + l.title}
                onClick={() => setConfirm(l)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
export function FileBin({
  courseId,
  onChanged,
}: {
  courseId: string;
  onChanged: () => Promise<any>;
}) {
  const [rows, setRows] = useState<any[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = async () => setRows(await featureApi("file-bin/" + courseId));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [courseId, onChanged]);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Tài liệu đã gỡ</h2>
        <span>Khôi phục trong 7 ngày</span>
      </div>
      <div className="feature-body">
        <Notice error={error} />
        {!rows.length ? (
          <p className="muted">Không có tài liệu đã gỡ.</p>
        ) : (
          rows.map((f) => (
            <div className="structure-row" key={f.id}>
              <span>
                {f.name}
                <small>
                  {f.lesson_title} · Gỡ ngày{" "}
                  {new Date(f.detached_at).toLocaleDateString("vi-VN")}
                </small>
              </span>
              <button
                className="btn secondary"
                disabled={
                  busy ||
                  Date.now() - new Date(f.detached_at).getTime() >= 7 * 86400000
                }
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await featureApi("file-restore", {
                      id: f.id,
                      version: f.version,
                    });
                    await load();
                    await onChanged();
                  } catch (e: any) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <RotateCcw size={14} /> Khôi phục
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
export function CourseReport({ courseId }: { courseId: string }) {
  const [data, setData] = useState<any>(null),
    [page, setPage] = useState(1),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setError("");
    setData(null);
    featureApi("report/" + courseId + "?page=" + page)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [courseId, page]);
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">HIỂU HÀNH TRÌNH NGƯỜI HỌC</div>
          <h1>Báo cáo khóa học</h1>
          <p>{data?.course.title}</p>
        </div>
        {data?.can_view_learners && (
          <a
            className="btn secondary"
            href={"/api/report/" + courseId + "?format=csv&page=" + page}
          >
            <Download size={16} /> Xuất trang này (CSV)
          </a>
        )}
      </div>
      <Notice error={error} />
      {data ? (
        <>
          <div className="admin-stats">
            <div className="panel">
              <strong>{data.stats.enrollments}</strong>
              <span>Số người tham gia</span>
            </div>
            <div className="panel">
              <strong>{data.stats.completed}</strong>
              <span>
                Hoàn thành ·{" "}
                {data.stats.enrollments
                  ? Math.round(
                      (data.stats.completed / data.stats.enrollments) * 100,
                    )
                  : 0}
                %
              </span>
            </div>
            <div className="panel">
              <strong>{data.stats.average_score ?? "—"}</strong>
              <span>Điểm TB / {data.stats.submissions} lượt nộp</span>
            </div>
          </div>
          {data.can_view_learners ? (
            <div className="panel table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Học viên</th>
                    <th>Tiến độ bắt buộc</th>
                    <th>Điểm gần nhất</th>
                    <th>Quiz đã nộp</th>
                    <th>Lần học gần nhất</th>
                  </tr>
                </thead>
                <tbody>
                  {data.learners.map((r: any) => (
                    <tr key={r.email}>
                      <td>
                        <b>{r.name}</b>
                        <small className="block">{r.email}</small>
                      </td>
                      <td>
                        {r.completed_lessons}/{data.required_count}
                      </td>
                      <td>{r.last_score ?? "Chưa làm"}</td>
                      <td>{r.attempt_count}</td>
                      <td>
                        {r.last_accessed_at
                          ? new Date(r.last_accessed_at).toLocaleString("vi-VN")
                          : "Chưa mở bài"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.learners.length && (
                <p className="padded muted">Chưa có người tham gia khóa học.</p>
              )}
              <Pagination
                page={page}
                total={data.total}
                limit={data.limit}
                onChange={setPage}
              />
            </div>
          ) : (
            <p className="muted">
              Quản trị viên xem số liệu tổng hợp. Danh sách học viên chỉ dành
              cho người tạo khóa học.
            </p>
          )}
        </>
      ) : (
        !error && (
          <div className="loading">
            <LoaderCircle className="spin" /> Đang tổng hợp báo cáo…
          </div>
        )
      )}
    </>
  );
}
export function QuestionBank({
  course,
  onChanged,
}: {
  course: any;
  onChanged: () => Promise<any>;
}) {
  const [rows, setRows] = useState<any[]>([]),
    [q, setQ] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [term, setTerm] = useState("");
  const load = async () =>
    setRows((await featureApi("bank/" + course.id)).questions);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [course.id]);
  const blank = () => ({
    id: crypto.randomUUID(),
    prompt: "",
    options: ["", ""],
    correct: 0,
    explanation: "",
    lesson_id: "",
    archived: 0,
  });
  const save = async (question: any, archived = false) => {
    setBusy(true);
    setError("");
    try {
      await featureApi("bank-save", {
        course_id: course.id,
        question,
        version: question.version,
        archived,
      });
      setQ(null);
      await load();
      await onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>
          <Library size={19} /> Ngân hàng câu hỏi
        </h2>
        <button className="text-btn" onClick={() => setQ(blank())}>
          <Plus size={16} /> Tạo câu hỏi
        </button>
      </div>
      <div className="feature-body">
        <p className="form-help">
          Lưu câu hỏi để tái sử dụng trong quiz của khóa này. Sửa ngân hàng
          không thay đổi đề đang làm hoặc kết quả đã nộp; hãy chọn lại câu hỏi
          và lưu một phiên bản quiz mới.
        </p>
        <Notice error={error} />
        {q ? (
          <form
            className="bank-form"
            onSubmit={(e) => {
              e.preventDefault();
              save(q);
            }}
          >
            <label>
              Câu hỏi
              <input
                value={q.prompt}
                onChange={(e) => setQ({ ...q, prompt: e.target.value })}
                required
                maxLength={1000}
              />
            </label>
            {q.options.map((v: string, i: number) => (
              <div className="option-edit" key={i}>
                <input
                  type="radio"
                  name="bank-correct"
                  aria-label={"Chọn đáp án đúng " + (i + 1)}
                  checked={q.correct === i}
                  onChange={() => setQ({ ...q, correct: i })}
                />
                <input
                  required
                  maxLength={500}
                  aria-label={"Đáp án " + (i + 1)}
                  value={v}
                  onChange={(e) =>
                    setQ({
                      ...q,
                      options: q.options.map((x: string, n: number) =>
                        n === i ? e.target.value : x,
                      ),
                    })
                  }
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={"Xóa lựa chọn " + (i + 1)}
                    onClick={() =>
                      setQ({
                        ...q,
                        options: q.options.filter(
                          (_: any, n: number) => n !== i,
                        ),
                        correct:
                          q.correct === i
                            ? 0
                            : q.correct > i
                              ? q.correct - 1
                              : q.correct,
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            <button
              className="text-btn"
              type="button"
              disabled={q.options.length >= 6}
              onClick={() => setQ({ ...q, options: [...q.options, ""] })}
            >
              <Plus size={14} /> Thêm lựa chọn
            </button>
            <label>
              Bài học cần ôn khi trả lời sai
              <select
                value={q.lesson_id || ""}
                onChange={(e) => setQ({ ...q, lesson_id: e.target.value })}
              >
                <option value="">Không liên kết</option>
                {course.lessons.map((l: any) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Giải thích
              <textarea
                value={q.explanation}
                onChange={(e) => setQ({ ...q, explanation: e.target.value })}
                maxLength={2000}
              />
            </label>
            <div className="button-row">
              <button className="btn primary" disabled={busy}>
                Lưu câu hỏi
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setQ(null)}
              >
                Hủy
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="catalog-search">
              <Search size={17} />
              <input
                aria-label="Tìm trong ngân hàng câu hỏi"
                placeholder="Tìm câu hỏi…"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </div>
            {rows
              .filter((r) =>
                r.prompt
                  .toLocaleLowerCase("vi")
                  .includes(term.toLocaleLowerCase("vi")),
              )
              .map((r) => (
                <div className="bank-row" key={r.id}>
                  <div>
                    <b>{r.prompt}</b>
                    <small>
                      {r.archived ? "Đã lưu trữ" : "Đang dùng"} ·{" "}
                      {r.options.length} lựa chọn · Phiên bản {r.version}
                      {r.lesson_id ? " · Có bài ôn tập" : ""}
                    </small>
                  </div>
                  <button
                    className="icon-btn"
                    aria-label={"Sửa câu hỏi " + r.prompt}
                    onClick={() => setQ(r)}
                  >
                    <PenLine size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={
                      (r.archived ? "Khôi phục " : "Lưu trữ ") + r.prompt
                    }
                    disabled={busy}
                    onClick={() => save(r, !r.archived)}
                  >
                    {r.archived ? (
                      <RotateCcw size={16} />
                    ) : (
                      <Archive size={16} />
                    )}
                  </button>
                </div>
              ))}
          </>
        )}
      </div>
    </section>
  );
}
export function BankPicker({
  courseId,
  selected,
  onPick,
}: {
  courseId: string;
  selected: any[];
  onPick: (q: any) => void;
}) {
  const [open, setOpen] = useState(false),
    [rows, setRows] = useState<any[]>([]),
    [error, setError] = useState("");
  return (
    <div className="bank-picker">
      <button
        type="button"
        className="btn secondary"
        onClick={async () => {
          setOpen(!open);
          if (!open)
            try {
              setRows((await featureApi("bank/" + courseId)).questions);
            } catch (e: any) {
              setError(e.message);
            }
        }}
      >
        <Library size={16} /> Chọn từ ngân hàng
      </button>
      <Notice error={error} />
      {open && (
        <div className="bank-picker-list">
          {rows
            .filter((r) => !r.archived)
            .map((r) => (
              <div key={r.id}>
                <span>{r.prompt}</span>
                <button
                  type="button"
                  className="text-btn"
                  disabled={
                    selected.length >= 50 &&
                    !selected.some((q) => q.id === r.id)
                  }
                  onClick={() => onPick(r)}
                >
                  {selected.some((q) => q.id === r.id)
                    ? "Cập nhật bản mới"
                    : "Thêm vào quiz"}
                </button>
              </div>
            ))}
          {!rows.some((r) => !r.archived) && (
            <p className="muted">Chưa có câu hỏi đang dùng.</p>
          )}
        </div>
      )}
    </div>
  );
}
export function AuditHistory() {
  const [page, setPage] = useState(1),
    [data, setData] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    featureApi("audit?page=" + page)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page]);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Nhật ký quản trị</h2>
      </div>
      <Notice error={error} />
      {data?.rows.map((a: any) => (
        <div className="audit-row" key={a.id}>
          <span className="audit-dot" />
          <div>
            <b>{a.action}</b>
            <small>
              {a.name} · {new Date(a.created_at).toLocaleString("vi-VN")}
            </small>
            {a.reason && <p className="audit-reason">Lý do: {a.reason}</p>}
          </div>
        </div>
      ))}
      {data && (
        <Pagination
          page={page}
          total={data.total}
          limit={20}
          onChange={setPage}
        />
      )}
    </section>
  );
}
export function Maintenance() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Lưu trữ học liệu</h2>
      </div>
      <div className="feature-body">
        <p className="muted">
          Tệp đã gỡ bị chặn tải ngay. Chỉ tệp hết hạn giữ 7 ngày mới được dọn;
          mỗi lần xử lý tối đa 60 tệp.
        </p>
        <button
          className="btn secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await featureApi("maintenance", {});
              setMessage("Đã dọn " + r.deleted + " tệp hết hạn.");
            } catch (e: any) {
              setMessage(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Trash2 size={15} /> Dọn tệp hết hạn
        </button>
        {message && <p role="status">{message}</p>}
      </div>
    </section>
  );
}
