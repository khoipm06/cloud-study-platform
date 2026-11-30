"use client";
import { useState, useEffect } from "react";
import {
  Users,
  Plus,
  PenLine,
  CalendarDays,
  ArrowUpRight,
  Search,
  ShieldCheck,
  Database,
  RefreshCw,
  Download,
  BookOpen,
  Check,
  Target,
  Clock,
  Star,
  ChevronRight,
} from "lucide-react";
import { featureApi as api, Pagination } from "./features-client";
import { Dialog } from "./dialog";
import { TutorChat } from "./tutor-client";
import { PortableBackupControls } from "./portable-backup-client";
import { QuizEditor, Result } from "./quiz-client";
import { QuizPreview, WalletGrantDialog } from "./marketplace-client";
import { localToUTC, localDateTime } from "../lib/planning";
function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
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
  return { busy, error, run, setError };
}
function Notice({ error }: { error: string }) {
  return error ? (
    <div className="alert" role="alert">
      {error}
    </div>
  ) : null;
}
const stamp = (v: string, z = "Asia/Ho_Chi_Minh") =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: z,
  }).format(new Date(v));
const roles: Record<string, string> = {
  ADMIN: "Quản trị viên",
  LEARNER: "Người dùng",
};
const status: any = {
  REQUESTED: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  REJECTED: "Đã từ chối",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
  COMPLETED: "Đã hoàn tất",
  OPEN: "Còn trống",
  CLOSED: "Đã đóng",
  DRAFT: "Bản nháp",
  PUBLISHED: "Đã xuất bản",
  ARCHIVED: "Đã lưu trữ",
};
const zones = [
  "Asia/Ho_Chi_Minh",
  "UTC",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];
type ManagedAccount = {
  id: string;
  name: string;
  email: string;
  role: string;
  blocked: number;
  is_mentor: number;
  version: number;
};
export function AccountManager({
  onChanged,
}: {
  onChanged: () => Promise<unknown>;
}) {
  const [data, setData] = useState<{
    rows: ManagedAccount[];
    total: number;
  } | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<ManagedAccount | null>(null);
  const [granting, setGranting] = useState<ManagedAccount | null>(null);
  const [notice, setNotice] = useState("");
  const { busy, error, run, setError } = useTask();
  const path =
    "members?" +
    new URLSearchParams({ page: String(page), q, role, status: filter });

  useEffect(() => {
    let active = true;
    api(path)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [path]);

  return (
    <section className="panel section">
      <div className="panel-heading">
        <div>
          <h2>
            <Users size={18} /> Tài khoản và cấp VND
          </h2>
          <p className="form-help">
            Tìm tài khoản, quản lý quyền mentor và cấp thêm VND mô phỏng.
          </p>
        </div>
      </div>
      <div className="advanced-pad">
        <Notice error={error} />
        {notice && (
          <p className="wallet-grant-notice" role="status">
            {notice}
          </p>
        )}
        <div className="account-filters">
          <input
            aria-label="Tìm tài khoản"
            placeholder="Tên hoặc email…"
            value={q}
            maxLength={100}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Lọc vai trò"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Mọi vai trò</option>
            {Object.entries(roles).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc trạng thái tài khoản"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Mọi trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="BLOCKED">Tạm khóa</option>
          </select>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((member) => (
              <tr key={member.id}>
                <td>
                  <b>{member.name}</b>
                  <small className="block">{member.email}</small>
                </td>
                <td>
                  {roles[member.role]}
                  {member.is_mentor === 1 && (
                    <small className="block">Mentor</small>
                  )}
                </td>
                <td>{member.blocked ? "Tạm khóa" : "Hoạt động"}</td>
                <td>
                  <div className="button-row">
                    <button
                      className="text-btn"
                      onClick={() => {
                        setError("");
                        setEditing(member);
                      }}
                    >
                      Chỉnh sửa <PenLine size={14} />
                    </button>
                    {!member.blocked && (
                      <button
                        className="text-btn"
                        onClick={() => {
                          setNotice("");
                          setGranting(member);
                        }}
                      >
                        Cấp VND
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.total === 0 && (
          <p className="advanced-pad muted">
            Không tìm thấy tài khoản phù hợp.
          </p>
        )}
      </div>
      {data && (
        <Pagination
          page={page}
          total={data.total}
          limit={20}
          onChange={setPage}
        />
      )}
      {editing && (
        <Dialog
          title="Cập nhật tài khoản"
          onClose={() => {
            if (!busy) setEditing(null);
          }}
        >
          <Notice error={error} />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void run(async () => {
                await api("member-manage", {
                  id: editing.id,
                  version: editing.version,
                  role: editing.role,
                  blocked: form.get("blocked") === "1",
                  is_mentor: form.get("is_mentor") === "on",
                  reason: form.get("reason"),
                });
                setEditing(null);
                setData(await api(path));
                await onChanged();
              });
            }}
          >
            <p className="muted">
              {editing.name} · {roles[editing.role]}
            </p>
            <label>
              Trạng thái
              <select name="blocked" defaultValue={String(editing.blocked)}>
                <option value="0">Hoạt động</option>
                {editing.role !== "ADMIN" && (
                  <option value="1">Tạm khóa</option>
                )}
              </select>
            </label>
            <label className="check-setting">
              <input
                type="checkbox"
                name="is_mentor"
                defaultChecked={!!editing.is_mentor}
              />{" "}
              Cho phép tạo hồ sơ và nhận lịch mentor
            </label>
            <label>
              Lý do thay đổi
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Lưu thay đổi
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {granting && (
        <WalletGrantDialog
          key={granting.id}
          member={granting}
          onClose={() => setGranting(null)}
          onGranted={(message) => {
            setGranting(null);
            setNotice(message);
            onChanged().catch((error) => setError(error.message));
          }}
        />
      )}
    </section>
  );
}
export function CourseQuizzes({
  course,
  onChanged,
}: {
  course: any;
  onChanged?: () => Promise<any>;
}) {
  const [data, setData] = useState<any>(null),
    [editor, setEditor] = useState<any>(null),
    [preview, setPreview] = useState<any>(null),
    [title, setTitle] = useState(""),
    [create, setCreate] = useState(false),
    [attempt, setAttempt] = useState<any>(null),
    [confirm, setConfirm] = useState(false);
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("course-quizzes/" + course.id));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [course.id, course.version]);
  if (!course.can_manage && !error && !data?.quizzes.length) return null;
  return (
    <section className="panel section named-quizzes">
      <div className="panel-heading">
        <div>
          <h2>
            <Target size={19} /> Bài luyện tập theo chủ đề
          </h2>
          <p className="form-help">
            Mỗi bài có đề và lịch sử riêng. Bạn có thể tiếp tục lượt chưa nộp.
          </p>
        </div>
        {data?.can_edit && (
          <button className="btn secondary" onClick={() => setCreate(true)}>
            <Plus size={15} /> Tạo quiz
          </button>
        )}
      </div>
      <div className="advanced-pad">
        <Notice error={error} />
        {!data ? (
          <p className="muted">Đang tải bài luyện tập…</p>
        ) : !data.quizzes.length ? (
          <p className="muted">Chưa có bài luyện tập theo chủ đề.</p>
        ) : (
          data.quizzes.map((q: any) => (
            <div className="advanced-row" key={q.id}>
              <span className="small-course-icon lavender">
                <Target size={21} />
              </span>
              <div className="advanced-main">
                <h3>{q.title}</h3>
                <p>
                  {q.question_count} câu · Phiên bản {q.revision}{" "}
                  {data.can_preview && "· " + status[q.status]}
                </p>
              </div>
              <div className="button-row">
                {data.can_edit ? (
                  <>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const v = await api("named-quiz/" + q.id);
                          setTitle(v.title);
                          setEditor(v);
                        })
                      }
                    >
                      <PenLine size={14} /> Soạn
                    </button>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api("named-quiz-status", {
                            id: q.id,
                            version: q.version,
                            status:
                              q.status === "PUBLISHED"
                                ? "ARCHIVED"
                                : "PUBLISHED",
                          });
                          await load();
                          await onChanged?.();
                        })
                      }
                    >
                      {q.status === "PUBLISHED" ? "Lưu trữ" : "Mở làm bài"}
                    </button>
                  </>
                ) : (
                  <>
                    {data.can_preview && (
                      <button
                        className="text-btn"
                        disabled={busy}
                        onClick={() =>
                          run(async () =>
                            setPreview(await api("named-quiz/" + q.id)),
                          )
                        }
                      >
                        Xem câu hỏi <ArrowUpRight size={15} />
                      </button>
                    )}
                    {(!data.can_preview || course.enrolled) && (
                      <button
                        className="btn secondary"
                        disabled={
                          busy || !course.enrolled || q.status !== "PUBLISHED"
                        }
                        onClick={() =>
                          run(async () =>
                            setAttempt(
                              await api("named-quiz-start", { quiz_id: q.id }),
                            ),
                          )
                        }
                      >
                        Làm bài <ChevronRight size={15} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}
        {!course.enrolled && !data?.can_preview && (
          <p className="form-help">
            Tham gia khóa học để làm các bài luyện tập này.
          </p>
        )}
      </div>
      {preview && (
        <Dialog title={preview.title} onClose={() => setPreview(null)}>
          <QuizPreview questions={preview.questions} />
        </Dialog>
      )}
      {create && (
        <Dialog title="Tạo bài luyện tập" onClose={() => setCreate(false)}>
          <Notice error={error} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                const q = await api("named-quiz-save", {
                  course_id: course.id,
                  title: f.get("title"),
                });
                setCreate(false);
                const v = await api("named-quiz/" + q.id);
                setEditor(v);
                setTitle(v.title);
                await load();
              });
            }}
          >
            <label>
              Tên bài luyện tập
              <input
                name="title"
                required
                minLength={3}
                maxLength={150}
                placeholder="Ví dụ: Ôn tập chương 1"
              />
            </label>
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Tạo và soạn câu hỏi
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {editor && (
        <Dialog title="Biên soạn bài luyện tập" onClose={() => setEditor(null)} wide>
          <Notice error={error} />
          <QuizEditor
            headingField={
              <label>
                Tên bài luyện tập
                <input
                  name="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={150}
                  minLength={3}
                  required
                />
              </label>
            }
            key={editor.id}
            initial={editor.questions}
            courseId={course.id}
            lessons={course.lessons}
            busy={busy}
            onSave={(questions) =>
              run(async () => {
                await api("named-quiz-save", {
                  course_id: course.id,
                  id: editor.id,
                  title,
                  questions,
                  version: editor.version,
                });
                setEditor(null);
                await load();
                await onChanged?.();
              })
            }
          />
        </Dialog>
      )}
      {attempt && (
        <Dialog
          title={
            attempt.status === "SUBMITTED"
              ? "Kết quả bài luyện tập"
              : "Làm bài luyện tập"
          }
          onClose={() => {
            setAttempt(null);
            setConfirm(false);
          }}
        >
          <Notice error={error} />
          {attempt.status === "SUBMITTED" ? (
            <Result
              a={attempt}
              onLesson={(v) => {
                setAttempt(null);
                window.location.hash = v;
              }}
            />
          ) : (
            <>
              <p className="muted">
                Đáp án được lưu sau mỗi lựa chọn. Lượt làm hết hạn sau 24 giờ.
              </p>
              {attempt.questions.map((q: any, i: number) => (
                <fieldset className="question" key={q.id}>
                  <legend>
                    <span>Câu {i + 1}</span>
                    {q.prompt}
                  </legend>
                  {q.options.map((o: string, n: number) => (
                    <label
                      className={`answer-option ${attempt.answers[q.id] === n ? "chosen" : ""}`}
                      key={n}
                    >
                      <input
                        type="radio"
                        name={"named-" + q.id}
                        checked={attempt.answers[q.id] === n}
                        disabled={busy}
                        onChange={() =>
                          run(async () =>
                            setAttempt(
                              await api("named-answers", {
                                attempt_id: attempt.id,
                                version: attempt.version,
                                answers: { ...attempt.answers, [q.id]: n },
                              }),
                            ),
                          )
                        }
                      />
                      <span>{String.fromCharCode(65 + n)}</span>
                      {o}
                    </label>
                  ))}
                  {attempt.answers[q.id] !== undefined && (
                    <button
                      className="clear-choice"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const answers = { ...attempt.answers };
                          delete answers[q.id];
                          setAttempt(
                            await api("named-answers", {
                              attempt_id: attempt.id,
                              version: attempt.version,
                              answers,
                            }),
                          );
                        })
                      }
                    >
                      Bỏ chọn câu này
                    </button>
                  )}
                </fieldset>
              ))}
              {confirm && (
                <p className="learning-notice">
                  Còn{" "}
                  {attempt.questions.length -
                    Object.keys(attempt.answers).length}{" "}
                  câu chưa trả lời, được tính 0 điểm. Chọn “Xác nhận nộp” để kết
                  thúc.
                </p>
              )}
              <div className="modal-actions">
                <span className="muted">
                  Đã chọn {Object.keys(attempt.answers).length}/
                  {attempt.questions.length}
                </span>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !confirm &&
                      Object.keys(attempt.answers).length <
                        attempt.questions.length
                    ) {
                      setConfirm(true);
                      return;
                    }
                    run(async () => {
                      setAttempt(
                        await api("named-submit", {
                          attempt_id: attempt.id,
                          version: attempt.version,
                        }),
                      );
                      setConfirm(false);
                      await onChanged?.();
                    });
                  }}
                >
                  {confirm ? "Xác nhận nộp" : "Nộp bài"} <Check size={15} />
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  );
}
export function MaterialSearch({ course }: { course: any }) {
  return <TutorChat key={course.id} course={course} />;
}
export function MentorHub({ user }: { user: any }) {
  const [directory, setDirectory] = useState<any>(null),
    [selected, setSelected] = useState(""),
    [details, setDetails] = useState<any>(null),
    [center, setCenter] = useState<any>(null),
    [page, setPage] = useState(1),
    [modal, setModal] = useState<any>(null),
    [zone, setZone] = useState("Asia/Ho_Chi_Minh");
  const { busy, error, run, setError } = useTask();
  const load = async () => {
    setDirectory(await api("mentor-directory"));
    if (selected)
      setDetails(
        await api("mentor-directory?mentor=" + encodeURIComponent(selected)),
      );
    if (user) setCenter(await api("mentor-center?page=" + page));
  };
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [user?.id, page]);
  useEffect(() => {
    if (!selected) {
      setDetails(null);
      return;
    }
    let live = true;
    api("mentor-directory?mentor=" + encodeURIComponent(selected))
      .then((d) => {
        if (live) setDetails(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [selected]);
  const close = () => setModal(null);
  const act = (b: any, action: string) =>
    setModal({ type: "action", value: b, action });
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">HỌC CÙNG NGƯỜI CÓ KINH NGHIỆM</div>
          <h1>Kết nối mentor</h1>
          <p>
            Chọn người đồng hành và đặt một buổi trao đổi về mục tiêu học tập.
          </p>
        </div>
        {user?.is_mentor === 1 && (
          <button
            className="btn primary"
            onClick={() => {
              setZone(center?.profile?.timezone || "Asia/Ho_Chi_Minh");
              setModal({ type: "profile" });
            }}
          >
            <PenLine size={16} /> Hồ sơ mentor của tôi
          </button>
        )}
      </div>
      <Notice error={error} />
      <div className="mentor-layout">
        <section>
          <div className="mentor-grid">
            {directory?.profiles.map((m: any) => (
              <button
                className={`mentor-card ${selected === m.user_id ? "selected" : ""}`}
                key={m.user_id}
                onClick={() => setSelected(m.user_id)}
              >
                <span className="avatar mentor-avatar">
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <h3>{m.name}</h3>
                <p>{m.headline}</p>
                <span className="tag mint">{m.expertise}</span>
                <small>
                  <Star size={13} />
                  {m.review_count
                    ? `${m.rating}/5 · ${m.review_count} đánh giá`
                    : "Chưa có đánh giá"}
                </small>
                <span className="text-btn">
                  Xem khung giờ <ArrowUpRight size={14} />
                </span>
              </button>
            ))}
          </div>
          {directory && !directory.profiles.length && (
            <div className="planner-empty">
              <Users size={30} />
              <h3>Mentor đang chuẩn bị hồ sơ</h3>
              <p>
                Quản trị viên có thể cấp quyền mentor trong mục Tài khoản.
                Mentor tự giới thiệu và mở giờ trước khi xuất hiện ở đây.
              </p>
            </div>
          )}
        </section>
        <aside className="panel mentor-detail">
          <div className="panel-heading">
            <h2>
              <CalendarDays size={18} /> Khung giờ còn trống
            </h2>
          </div>
          <div className="advanced-pad">
            {!selected ? (
              <p className="muted">
                Chọn một mentor để xem giới thiệu và lịch hẹn.
              </p>
            ) : (
              <>
                {details?.profiles[0] && (
                  <>
                    <h3>{details.profiles[0].name}</h3>
                    <p className="mentor-bio">
                      {details.profiles[0].biography}
                    </p>
                  </>
                )}
                <p className="form-help">Giờ hiển thị: Asia/Ho_Chi_Minh</p>
                {details?.slots.map((x: any) => (
                  <div className="slot-choice" key={x.id}>
                    <div>
                      <b>{stamp(x.starts_at)}</b>
                      <small>
                        {Math.round(
                          (Date.parse(x.ends_at) - Date.parse(x.starts_at)) /
                            60000,
                        )}{" "}
                        phút
                      </small>
                    </div>
                    {user ? (
                      <button
                        className="btn secondary"
                        disabled={busy || user.id === x.mentor_id}
                        onClick={() => setModal({ type: "book", value: x })}
                      >
                        Đặt lịch
                      </button>
                    ) : (
                      <a className="text-btn" href="#auth" target="_top">
                        Đăng nhập <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                ))}
                {details && !details.slots.length && (
                  <p className="muted">
                    Chưa có khung giờ trống. Hãy quay lại sau.
                  </p>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      {user && (
        <section className="panel section">
          <div className="panel-heading">
            <div>
              <h2>Lịch hẹn của bạn</h2>
              <p className="form-help">
                Yêu cầu giữ chỗ tối đa 24 giờ và cần mentor xác nhận trước giờ
                bắt đầu.
              </p>
            </div>
            <button
              className="text-btn"
              disabled={busy}
              onClick={() => run(load)}
            >
              <RefreshCw size={15} /> Làm mới
            </button>
          </div>
          <div className="advanced-pad">
            {center?.bookings.map((b: any) => (
              <article className="booking-card" key={b.id}>
                <div className="section-heading">
                  <div>
                    <h3>
                      {b.mentor_id === user.id
                        ? "Học viên: " + b.student_name
                        : "Mentor: " + b.mentor_name}
                    </h3>
                    <p>
                      {stamp(b.starts_at)} –{" "}
                      {new Date(b.ends_at).toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Ho_Chi_Minh",
                      })}{" "}
                      (Asia/Ho_Chi_Minh)
                    </p>
                  </div>
                  <span
                    className={`status-tag ${["CONFIRMED", "COMPLETED"].includes(b.status) ? "live" : ""}`}
                  >
                    {status[b.status]}
                  </span>
                </div>
                <p className="mentor-bio">Mục tiêu: {b.goal}</p>
                {b.reason && <p className="form-help">Lý do: {b.reason}</p>}
                {b.status === "REQUESTED" && (
                  <p className="form-help">
                    Hết hạn xác nhận: {stamp(b.expires_at)}
                  </p>
                )}
                {b.meeting_url &&
                  ["CONFIRMED", "COMPLETED"].includes(b.status) && (
                    <a
                      className="btn secondary"
                      href={b.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Mở phòng họp <ArrowUpRight size={15} />
                    </a>
                  )}
                <div className="button-row">
                  {!!user.is_mentor && b.mentor_id === user.id && b.status === "REQUESTED" && (
                    <>
                      <button
                        className="btn primary"
                        disabled={busy}
                        onClick={() => act(b, "CONFIRM")}
                      >
                        Xác nhận
                      </button>
                      <button
                        className="text-btn"
                        onClick={() => act(b, "REJECT")}
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                  {["REQUESTED", "CONFIRMED"].includes(b.status) &&
                    b.starts_at > new Date().toISOString() && (
                      <button
                        className="text-btn"
                        onClick={() => act(b, "CANCEL")}
                      >
                        Hủy lịch
                      </button>
                    )}
                  {!!user.is_mentor && b.mentor_id === user.id &&
                    b.status === "CONFIRMED" &&
                    b.ends_at <= new Date().toISOString() && (
                      <button
                        className="btn primary"
                        onClick={() => act(b, "COMPLETE")}
                      >
                        Hoàn tất buổi học
                      </button>
                    )}
                  {b.student_id === user.id &&
                    b.status === "COMPLETED" &&
                    !b.feedback_rating && (
                      <button
                        className="text-btn"
                        onClick={() => setModal({ type: "feedback", value: b })}
                      >
                        <Star size={15} /> Đánh giá
                      </button>
                    )}
                </div>
                {b.feedback_rating && (
                  <p className="feedback-note">
                    Đánh giá: {b.feedback_rating}/5{" "}
                    {b.feedback_comment && "· " + b.feedback_comment}
                  </p>
                )}
              </article>
            ))}
            {center && !center.bookings.length && (
              <p className="muted">
                Bạn chưa có lịch hẹn. Chọn mentor và khung giờ phù hợp để bắt
                đầu.
              </p>
            )}
          </div>
          {center && (
            <Pagination
              page={page}
              total={center.total}
              limit={20}
              onChange={setPage}
            />
          )}
        </section>
      )}
      {user?.is_mentor === 1 && (
        <section className="panel section">
          <div className="panel-heading">
            <div>
              <h2>Giờ nhận tư vấn của tôi</h2>
              <p className="form-help">
                Mỗi khung giờ dài 15–120 phút. Các khung đang mở hoặc đã đặt
                không được trùng nhau.
              </p>
            </div>
            <button
              className="btn secondary"
              disabled={!center?.profile?.active}
              onClick={() => {
                setZone(center.profile.timezone);
                setModal({ type: "slot" });
              }}
            >
              <Plus size={15} /> Mở khung giờ
            </button>
          </div>
          <div className="advanced-pad">
            {!center?.profile && (
              <p className="muted">Tạo hồ sơ mentor trước khi mở lịch.</p>
            )}
            {center?.profile && !center.profile.active && (
              <p className="muted">
                Hồ sơ đang tạm ẩn. Bật hiển thị trong hồ sơ để mở lịch mới.
              </p>
            )}
            {center?.slots.map((x: any) => (
              <div className="advanced-row" key={x.id}>
                <Clock size={18} />
                <div className="advanced-main">
                  <h3>{stamp(x.starts_at, x.timezone)}</h3>
                  <p>
                    {x.timezone} · {status[x.status]}
                  </p>
                </div>
                {x.status === "OPEN" && (
                  <button
                    className="text-btn"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api("mentor-slot-close", {
                          id: x.id,
                          version: x.version,
                        });
                        await load();
                      })
                    }
                  >
                    Đóng khung giờ
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {modal && (
        <Dialog
          title={
            modal.type === "profile"
              ? "Hồ sơ mentor"
              : modal.type === "slot"
                ? "Mở giờ tư vấn"
                : modal.type === "book"
                  ? "Gửi yêu cầu đặt lịch"
                  : modal.type === "feedback"
                    ? "Đánh giá buổi học"
                    : status[modal.action] || "Cập nhật lịch hẹn"
          }
          onClose={close}
        >
          <Notice error={error} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                if (modal.type === "profile")
                  await api("mentor-profile", {
                    ...f,
                    timezone: zone,
                    active: f.active === "on",
                    version: center?.profile?.version || 0,
                  });
                if (modal.type === "slot") {
                  const starts = localToUTC(String(f.starts), zone),
                    ends = localToUTC(String(f.ends), zone);
                  if (!starts || !ends)
                    throw new Error("Giờ không hợp lệ trong múi giờ đã chọn.");
                  await api("mentor-slot", {
                    starts_at: starts,
                    ends_at: ends,
                    timezone: zone,
                  });
                }
                if (modal.type === "book")
                  await api("mentor-book", {
                    slot_id: modal.value.id,
                    version: modal.value.version,
                    goal: f.goal,
                  });
                if (modal.type === "action")
                  await api("mentor-booking-action", {
                    id: modal.value.id,
                    version: modal.value.version,
                    action: modal.action,
                    reason: f.reason,
                    meeting_url: f.meeting_url,
                  });
                if (modal.type === "feedback")
                  await api("mentor-feedback", {
                    id: modal.value.id,
                    rating: Number(f.rating),
                    comment: f.comment,
                  });
                close();
                await load();
              });
            }}
          >
            {modal.type === "profile" && (
              <>
                <label>
                  Giới thiệu ngắn
                  <input
                    name="headline"
                    required
                    minLength={3}
                    maxLength={150}
                    defaultValue={center?.profile?.headline}
                  />
                </label>
                <label>
                  Lĩnh vực chuyên môn
                  <input
                    name="expertise"
                    required
                    minLength={3}
                    maxLength={200}
                    defaultValue={center?.profile?.expertise}
                  />
                </label>
                <label>
                  Kinh nghiệm & cách hỗ trợ
                  <textarea
                    name="biography"
                    required
                    minLength={10}
                    maxLength={2000}
                    defaultValue={center?.profile?.biography}
                  />
                </label>
                <label>
                  Múi giờ
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  >
                    {Array.from(new Set([...zones, zone])).map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
                <label className="check-setting">
                  <input
                    name="active"
                    type="checkbox"
                    defaultChecked={center?.profile?.active !== 0}
                  />{" "}
                  Hiển thị trong danh sách mentor
                </label>
              </>
            )}
            {modal.type === "slot" && (
              <>
                <label>
                  Múi giờ
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  >
                    {Array.from(new Set([...zones, zone])).map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Bắt đầu
                  <input
                    type="datetime-local"
                    name="starts"
                    min={localDateTime(new Date(), zone)}
                    required
                  />
                </label>
                <label>
                  Kết thúc
                  <input type="datetime-local" name="ends" required />
                </label>
              </>
            )}
            {modal.type === "book" && (
              <>
                <p className="muted">
                  {stamp(modal.value.starts_at)} · Giữ chỗ đến khi mentor xác
                  nhận, tối đa 24 giờ.
                </p>
                <label>
                  Bạn muốn được hỗ trợ điều gì?
                  <textarea
                    name="goal"
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </label>
                <p className="form-help">
                  Mục tiêu và liên kết họp chỉ hiển thị với hai người tham gia.
                </p>
              </>
            )}
            {modal.type === "action" && (
              <>
                <p className="muted">
                  {stamp(modal.value.starts_at)} · {modal.value.mentor_name} /{" "}
                  {modal.value.student_name}
                </p>
                {modal.action === "CONFIRM" && (
                  <label>
                    Liên kết phòng họp HTTPS
                    <input
                      name="meeting_url"
                      type="url"
                      pattern="https://.*"
                      required
                      maxLength={2048}
                      placeholder="https://meet.google.com/…"
                    />
                  </label>
                )}
                {["CANCEL", "REJECT"].includes(modal.action) && (
                  <label>
                    Lý do
                    <textarea
                      name="reason"
                      required
                      minLength={5}
                      maxLength={1000}
                    />
                  </label>
                )}
                {modal.action === "COMPLETE" && (
                  <p>
                    Đánh dấu buổi học đã hoàn tất để học viên có thể đánh giá.
                  </p>
                )}
              </>
            )}
            {modal.type === "feedback" && (
              <>
                <label>
                  Đánh giá
                  <select name="rating" defaultValue="5">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n}/5
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Nhận xét
                  <textarea name="comment" maxLength={1000} />
                </label>
                <p className="form-help">
                  Nhận xét chỉ hiển thị với hai người tham gia. Điểm trung bình
                  được công khai trên hồ sơ mentor.
                </p>
              </>
            )}
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={close}>
                Hủy
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Đang lưu…" : "Xác nhận"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
export function OperationsPanel({
  onChanged,
}: {
  onChanged: () => Promise<any>;
}) {
  const [data, setData] = useState<any>(null),
    [preview, setPreview] = useState<any>(null),
    [message, setMessage] = useState("");
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("operations"));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <section className="panel section operations-panel">
      <div className="panel-heading">
        <div>
          <h2>
            <ShieldCheck size={19} /> Vận hành & sao lưu
          </h2>
          <p className="form-help">
            Kiểm tra tác vụ nền, bảo vệ và khôi phục dữ liệu của nền tảng.
          </p>
        </div>
        <button className="text-btn" disabled={busy} onClick={() => run(load)}>
          <RefreshCw size={15} /> Làm mới
        </button>
      </div>
      <div className="advanced-pad">
        <Notice error={error} />
        {message && (
          <p className="learning-notice" role="status">
            {message}
          </p>
        )}
        <div className="capability-grid">
          <div>
            <Database size={18} />
            <b>Cơ sở dữ liệu</b>
            <span>{data?.health?.database ? "Sẵn sàng" : "Đang kiểm tra"}</span>
          </div>
          <div>
            <ShieldCheck size={18} />
            <b>Sao lưu mã hóa</b>
            <span>
              {data?.backup_configured ? "Đã cấu hình" : "Chưa cấu hình khóa"}
            </span>
          </div>
          <div>
            <Clock size={18} />
            <b>Lần vận hành gần nhất</b>
            <span>
              {data?.runs[0]
                ? stamp(data.runs[0].created_at)
                : "Chưa có lần chạy"}
            </span>
          </div>
        </div>
        <div className="button-row">
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await api("operations-run", {});
                setMessage(
                  `Đã tạo ${r.reminders_created} nhắc học, hết hạn ${r.bookings_expired} lịch và dọn ${r.files_deleted} tệp.`,
                );
                await load();
              })
            }
          >
            <RefreshCw size={15} /> Chạy vận hành ngay
          </button>
          <button
            className="btn primary"
            disabled={busy || !data?.backup_configured}
            onClick={() =>
              run(async () => {
                await api("backup-create", {});
                setMessage(
                  "Đã tạo bản sao lưu mới, gồm dữ liệu và bản sao học liệu trên cloud.",
                );
                await load();
              })
            }
          >
            <Database size={15} /> Tạo bản sao lưu
          </button>
        </div>
        <p className="form-help">
          Bản sao lưu giữ dữ liệu và bản sao học liệu trên cloud. Tệp tải về bên
          dưới là manifest mã hóa; cần khóa riêng và các bản sao trên cloud để
          khôi phục. Giữ ít nhất 7 bản sẵn sàng gần nhất.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Trạng thái</th>
                <th>Dữ liệu / tệp</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.backups.map((b: any) => (
                <tr key={b.id}>
                  <td>{stamp(b.created_at)}</td>
                  <td>
                    {b.status === "READY"
                      ? "Sẵn sàng"
                      : b.status === "FAILED"
                        ? "Thất bại"
                        : "Đang tạo"}
                    {b.message && <small className="block">{b.message}</small>}
                  </td>
                  <td>
                    {b.record_count} / {b.file_count}
                  </td>
                  <td>
                    {b.status === "READY" && (
                      <div className="button-row">
                        <a
                          className="text-btn"
                          href={"/api/backup-download/" + b.id}
                          download
                        >
                          <Download size={14} /> Manifest mã hóa
                        </a>
                        {data.can_restore && b.schema_version === 2 && (
                          <button
                            className="text-btn"
                            disabled={busy}
                            onClick={() =>
                              run(async () =>
                                setPreview(
                                  await api("backup-preview", { id: b.id }),
                                ),
                              )
                            }
                          >
                            Xem trước khôi phục
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && !data.backups.length && (
          <p className="muted">Chưa có bản sao lưu.</p>
        )}
        <div className="service-readiness">
          <p>
            Tài khoản riêng:{" "}
            {data?.auth_runtime?.ok ? "Sẵn sàng" : "Đang kiểm tra runtime"}
          </p>
          <p>Thanh toán: Mô phỏng trong ứng dụng, không thu tiền thật</p>
          <p>
            Email:{" "}
            {data?.email_configured
              ? "Đã cấu hình gateway; cần kiểm tra hộp thư thật"
              : "Chưa kết nối dịch vụ gửi"}
          </p>
          <p>
            Chatbot AI ·{" "}
            {data?.ai_configured
              ? "Đã cấu hình Workers AI"
              : "Đang tra cứu theo bài đọc"}
          </p>
          <p>
            Lab:{" "}
            {data?.lab_configured
              ? "Đã cấu hình"
              : "Chưa kết nối dịch vụ chạy mã"}
          </p>
          <p>
            Quét tệp:{" "}
            {data?.scanner_configured
              ? "Đã cấu hình"
              : "Tệp cộng đồng chờ duyệt thủ công"}
          </p>
          <p>
            Nhắc trình duyệt:{" "}
            {data?.push_runtime?.ok
              ? "Sẵn sàng; người học tự bật trên thiết bị"
              : data?.push_configured
                ? "Cần kiểm tra cấu hình"
                : "Chưa cấu hình"}
          </p>
          <p>
            Nhắc nền phụ thuộc lịch vận hành trong cài đặt website. Khi bật lịch
            hàng giờ, nhắc có thể trễ gần một giờ. Nhắc trong ứng dụng vẫn cập
            nhật khi trang đang mở.
          </p>
        </div>
        <p className="form-help">
          Hàng đợi nhắc thiết bị:{" "}
          {data?.push_queue
            ?.map(
              (x: any) =>
                `${({ PENDING: "Chờ gửi", RETRY: "Chờ thử lại", SENDING: "Đang gửi", SENT: "Dịch vụ đã nhận", FAILED: "Thất bại", SKIPPED: "Đã bỏ qua" } as Record<string, string>)[x.status] || x.status}: ${x.count}`,
            )
            .join(" · ") || "Chưa có yêu cầu"}
        </p>
        <PortableBackupControls
          backups={data?.backups || []}
          canImport={!!data?.can_restore}
          onChanged={load}
        />
        <details className="operation-history">
          <summary>Lịch sử tác vụ gần đây</summary>
          {data?.runs.map((r: any) => (
            <div className="advanced-row" key={r.id}>
              <div className="advanced-main">
                <h3>
                  {stamp(r.created_at)} ·{" "}
                  {r.status === "SUCCEEDED" ? "Thành công" : "Thất bại"}
                </h3>
                <p>
                  {(() => {
                    try {
                      const s = JSON.parse(r.summary);
                      return (
                        s.message ||
                        `${s.reminders_created || 0} nhắc học · ${s.bookings_expired || 0} lịch hết hạn · ${s.files_deleted || 0} tệp dọn${s.push?.accepted ? " · " + s.push.accepted + " yêu cầu push được nhận" : ""}${s.push?.failed ? " · " + s.push.failed + " yêu cầu push lỗi" : ""}${s.push?.error ? " · " + s.push.error : ""}${s.backup ? " · Đã sao lưu" : ""}`
                      );
                    } catch {
                      return "";
                    }
                  })()}
                </p>
              </div>
            </div>
          ))}
        </details>
      </div>
      {preview && (
        <Dialog
          title="Xem trước khôi phục toàn bộ"
          onClose={() => setPreview(null)}
        >
          <Notice error={error} />
          <p className="restore-warning">
            Khôi phục sẽ thay thế dữ liệu hiện tại bằng trạng thái lúc{" "}
            {stamp(preview.created_at)}. Các thay đổi sau thời điểm đó sẽ mất.
            Thao tác này chỉ dành cho chủ nền tảng.
          </p>
          <p className="muted">
            {preview.tables.reduce((n: number, t: any) => n + t.count, 0)} bản
            ghi · {preview.file_count} tệp học liệu.
          </p>
          <details className="restore-tables">
            <summary>Xem số bản ghi theo bảng</summary>
            {preview.tables.map((t: any) => (
              <p key={t.table}>
                {t.table}: {t.count}
              </p>
            ))}
          </details>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const confirmation = new FormData(e.currentTarget).get(
                "confirmation",
              );
              run(async () => {
                await api("backup-restore", {
                  preview_id: preview.preview_id,
                  confirmation,
                });
                setPreview(null);
                setMessage("Đã khôi phục dữ liệu.");
                await onChanged();
                window.location.hash = "home";
              });
            }}
          >
            <label>
              Nhập KHOI PHUC để xác nhận
              <input
                name="confirmation"
                required
                pattern="KHOI PHUC"
                autoComplete="off"
              />
            </label>
            <p className="form-help">
              Bản xem trước có hiệu lực 10 phút và chỉ sử dụng một lần.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setPreview(null)}
              >
                Hủy
              </button>
              <button className="btn danger" disabled={busy}>
                Khôi phục toàn bộ dữ liệu
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
