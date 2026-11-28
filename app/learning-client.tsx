"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  CalendarDays,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  X,
  Target,
  PenLine,
  Archive,
  Bell,
  BellOff,
  Settings,
  ArrowUpRight,
  MessageCircle,
  Send,
  Trash2,
  Flag,
  Users,
  BookOpen,
  LoaderCircle,
  Check,
  ArrowLeft,
} from "lucide-react";
import { Dialog } from "./dialog";
import { AttachmentBox } from "./social-client";
import { BrowserReminders, CalendarExport } from "./reminder-client";
import { featureApi, Pagination } from "./features-client";
import { zonedDay, localDateTime, localToUTC } from "../lib/planning";
const zones = [
  "Asia/Ho_Chi_Minh",
  "UTC",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];
const go = (route: string) => {
  window.location.hash = route;
};
function addDays(day: string, n: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function monday(day: string) {
  const d = new Date(day + "T12:00:00Z");
  return addDays(day, -((d.getUTCDay() + 6) % 7));
}
function stamp(value: string, timezone: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}
function afterChange() {
  window.dispatchEvent(new Event("mohoc-notifications"));
}
function Message({ error }: { error: string }) {
  return error ? (
    <div className="alert" role="alert">
      {error}
    </div>
  ) : null;
}
function LoginPrompt({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="blank">
      <div>
        <CalendarDays />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <a className="btn primary" href="#auth" target="_top">
        Đăng nhập để bắt đầu <ArrowUpRight size={16} />
      </a>
    </div>
  );
}
export function StudyPlanner({ user }: { user: any }) {
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh"),
    [day, setDay] = useState(zonedDay(new Date(), "Asia/Ho_Chi_Minh")),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [dialog, setDialog] = useState<any>(null),
    [goalFilter, setGoalFilter] = useState("ACTIVE"),
    [notice, setNotice] = useState("");
  const week = monday(day),
    days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const query = () => {
    const from = localToUTC(week + "T00:00", timezone),
      to = localToUTC(addDays(week, 7) + "T00:00", timezone);
    if (!from || !to)
      throw new Error("Không chuyển được múi giờ của tuần này.");
    return "planner?" + new URLSearchParams({ from, to });
  };
  const load = async () => {
    const next = await featureApi(query());
    setData(next);
    return next;
  };
  useEffect(() => {
    if (!user) return;
    let live = true;
    setError("");
    featureApi(query())
      .then((d) => {
        if (live) {
          setData(d);
          if (!data && d.preferences.timezone !== timezone)
            setTimezone(d.preferences.timezone);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [user?.id, week, timezone]);
  const act = async (fn: () => Promise<any>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      afterChange();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const open = (value: any) => {
    setError("");
    setDialog(value);
  };
  if (!user)
    return (
      <LoginPrompt
        title="Dành thời gian cho điều bạn muốn học"
        description="Đặt mục tiêu theo khóa học, lên lịch từng phiên và theo dõi kế hoạch riêng của bạn."
      />
    );
  if (!data)
    return (
      <>
        <Message error={error} />
        {!error && (
          <div className="loading">
            <LoaderCircle className="spin" /> Đang mở kế hoạch học…
          </div>
        )}
      </>
    );
  const active = data.goals.filter((g: any) => g.status === "ACTIVE"),
    visible = data.goals.filter(
      (g: any) => goalFilter === "ALL" || g.status === goalFilter,
    ),
    sessions = data.sessions;
  const status = (x: any, value: string) =>
    act(async () => {
      await featureApi("session-status", {
        id: x.id,
        version: x.version,
        status: value,
      });
      await load();
      setNotice(
        value === "DONE"
          ? "Đã đánh dấu phiên học hoàn thành."
          : "Đã hủy phiên học.",
      );
    });
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">BIẾN DỰ ĐỊNH THÀNH THÓI QUEN</div>
          <h1>Kế hoạch học của tôi</h1>
          <p>Mỗi phiên học nhỏ đều đưa bạn đến gần mục tiêu.</p>
        </div>
        <div className="button-row">
          <button
            className="btn secondary"
            onClick={() => open({ type: "preferences" })}
          >
            <Settings size={15} /> Cài đặt nhắc học
          </button>
          <button
            className="btn primary"
            disabled={!data.courses.length}
            onClick={() => open({ type: "goal" })}
          >
            <Plus size={16} /> Thêm mục tiêu
          </button>
        </div>
      </div>
      <Message error={dialog ? "" : error} />
      {notice && (
        <div className="learning-notice" role="status">
          <CheckCircle2 size={17} />
          {notice}
          <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
      <div className="planner-overview">
        <div>
          <span className="stat-icon mint">
            <Target size={20} />
          </span>
          <strong>{active.length}</strong>
          <p>Mục tiêu đang theo đuổi</p>
        </div>
        <div>
          <span className="stat-icon peach">
            <CalendarDays size={20} />
          </span>
          <strong>
            {sessions.filter((s: any) => s.status === "PLANNED").length}
          </strong>
          <p>Phiên dự kiến trong tuần</p>
        </div>
        <div>
          <span className="stat-icon lavender">
            <Clock size={20} />
          </span>
          <strong>
            {sessions
              .filter((s: any) => s.status === "DONE")
              .reduce((n: number, s: any) => n + s.duration_minutes, 0)}
            <small> phút</small>
          </strong>
          <p>Phiên đã đánh dấu hoàn thành</p>
        </div>
      </div>
      <section className="panel planner-calendar">
        <div className="panel-heading">
          <div>
            <h2>Lịch học trong tuần</h2>
            <p className="form-help">
              {week.split("-").reverse().join("/")} –{" "}
              {addDays(week, 6).split("-").reverse().join("/")} · {timezone}
            </p>
          </div>
          <div className="button-row">
            <CalendarExport query={query()} />
            <button
              className="icon-btn"
              aria-label="Tuần trước"
              onClick={() => setDay(addDays(day, -7))}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="text-btn"
              onClick={() => setDay(zonedDay(new Date(), timezone))}
            >
              Tuần này
            </button>
            <button
              className="icon-btn"
              aria-label="Tuần sau"
              onClick={() => setDay(addDays(day, 7))}
            >
              <ChevronRight size={18} />
            </button>
            <button
              className="btn primary"
              disabled={!active.some((g: any) => !g.course_hidden)}
              onClick={() => open({ type: "session", day })}
            >
              <Plus size={16} /> Lên lịch
            </button>
          </div>
        </div>
        <div className="calendar-week">
          {days.map((d) => (
            <button
              key={d}
              className={`calendar-day ${d === day ? "selected" : ""} ${d === zonedDay(new Date(), timezone) ? "today" : ""}`}
              onClick={() => setDay(d)}
            >
              <span>
                {new Date(d + "T12:00Z").toLocaleDateString("vi-VN", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
              </span>
              <strong>{Number(d.slice(-2))}</strong>
              <small>
                {
                  sessions.filter(
                    (s: any) =>
                      s.status !== "CANCELLED" &&
                      zonedDay(s.starts_at, timezone) === d,
                  ).length
                }{" "}
                phiên
              </small>
              <i />
            </button>
          ))}
        </div>
        <div className="day-agenda">
          <div className="section-heading">
            <h3>Ngày {day.split("-").reverse().join("/")}</h3>
            <span className="form-help">Giờ hiển thị theo {timezone}</span>
          </div>
          {sessions.filter((s: any) => zonedDay(s.starts_at, timezone) === day)
            .length ? (
            sessions
              .filter((s: any) => zonedDay(s.starts_at, timezone) === day)
              .map((x: any) => (
                <div
                  className={`agenda-row ${x.status.toLowerCase()}`}
                  key={x.id}
                >
                  <div className="agenda-time">
                    <strong>
                      {localDateTime(x.starts_at, timezone).slice(-5)}
                    </strong>
                    <small>{x.duration_minutes} phút</small>
                  </div>
                  <div className="agenda-main">
                    <h3>{x.title}</h3>
                    <p>{x.course_title}</p>
                    <small>
                      {x.status === "DONE"
                        ? "Đã hoàn thành"
                        : x.status === "CANCELLED"
                          ? "Đã hủy"
                          : new Date(x.starts_at).getTime() < Date.now()
                            ? "Đã đến giờ · Chưa đánh dấu"
                            : "Đã lên lịch"}
                      {x.course_hidden ? " · Khóa đang tạm ẩn" : ""}
                    </small>
                  </div>
                  <div className="agenda-actions">
                    {x.status === "PLANNED" && (
                      <>
                        <button
                          className="icon-btn"
                          disabled={busy || !!x.course_hidden}
                          aria-label={"Sửa phiên " + x.title}
                          onClick={() => open({ type: "session", value: x })}
                        >
                          <PenLine size={16} />
                        </button>
                        <button
                          className="icon-btn"
                          disabled={
                            busy || x.starts_at > new Date().toISOString()
                          }
                          aria-label={"Hoàn thành phiên " + x.title}
                          onClick={() => status(x, "DONE")}
                        >
                          <CheckCircle2 size={17} />
                        </button>
                        <button
                          className="icon-btn"
                          disabled={busy}
                          aria-label={"Hủy phiên " + x.title}
                          onClick={() => open({ type: "cancel", value: x })}
                        >
                          <X size={17} />
                        </button>
                      </>
                    )}
                    {!x.course_hidden && (
                      <button
                        className="text-btn"
                        onClick={() =>
                          go(
                            x.lesson_id
                              ? `learn/${x.course_id}/${x.lesson_id}`
                              : `course/${x.course_id}`,
                          )
                        }
                      >
                        Mở bài <ArrowUpRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))
          ) : (
            <div className="agenda-empty">
              <CalendarDays size={29} />
              <p>Chưa có phiên học trong ngày này.</p>
              <button
                className="text-btn"
                disabled={!active.some((g: any) => !g.course_hidden)}
                onClick={() => open({ type: "session", day })}
              >
                Thêm một khoảng thời gian cho việc học <Plus size={14} />
              </button>
            </div>
          )}
          <p className="form-help">
            Đánh dấu phiên học không tự đánh dấu hoàn thành bài học.
          </p>
        </div>
      </section>
      <BrowserReminders
        user={user}
        enabled={!!data.preferences.reminders_enabled}
      />
      <section className="section">
        <div className="section-heading">
          <h2>Mục tiêu theo khóa học</h2>
          <select
            className="small-select"
            aria-label="Lọc mục tiêu"
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
          >
            <option value="ACTIVE">Đang theo đuổi</option>
            <option value="COMPLETED">Đã hoàn thành</option>
            <option value="ARCHIVED">Đã lưu trữ</option>
            <option value="ALL">Tất cả</option>
          </select>
        </div>
        {!data.courses.length && (
          <div className="learning-notice">
            <BookOpen size={18} />
            <p>Tham gia một khóa học để bắt đầu tạo mục tiêu.</p>
            <button className="text-btn" onClick={() => go("explore")}>
              Khám phá khóa học <ArrowUpRight size={15} />
            </button>
          </div>
        )}
        {visible.length ? (
          <div className="goal-grid">
            {visible.map((g: any) => (
              <div className="learning-goal-card" key={g.id}>
                <span className="tag mint">{g.course_title}</span>
                <h3>{g.title}</h3>
                <p>
                  <CalendarDays size={14} /> Đích đến:{" "}
                  {g.target_date.split("-").reverse().join("/")}
                  {g.status === "ACTIVE" &&
                    g.target_date < zonedDay(new Date(), g.timezone) && (
                      <span className="overdue">Đã qua hạn</span>
                    )}
                </p>
                <p>
                  <Clock size={14} /> {g.weekly_minutes} phút / tuần
                </p>
                <small>
                  {g.timezone}
                  {g.course_hidden ? " · Khóa đang tạm ẩn" : ""}
                </small>
                <div className="goal-card-actions">
                  <button
                    className="text-btn"
                    onClick={() => open({ type: "goal", value: g })}
                  >
                    <PenLine size={14} /> Chỉnh sửa
                  </button>
                  {g.status === "ACTIVE" ? (
                    <>
                      <button
                        className="icon-btn"
                        aria-label={"Hoàn thành mục tiêu " + g.title}
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            await featureApi("goal-status", {
                              id: g.id,
                              version: g.version,
                              status: "COMPLETED",
                            });
                            await load();
                          })
                        }
                      >
                        <CheckCircle2 size={17} />
                      </button>
                      <button
                        className="icon-btn"
                        aria-label={"Lưu trữ mục tiêu " + g.title}
                        disabled={busy}
                        onClick={() => open({ type: "archive-goal", value: g })}
                      >
                        <Archive size={16} />
                      </button>
                    </>
                  ) : (
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          await featureApi("goal-status", {
                            id: g.id,
                            version: g.version,
                            status: "ACTIVE",
                          });
                          await load();
                        })
                      }
                    >
                      Tiếp tục mục tiêu
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="planner-empty">
            <Target size={28} />
            <h3>Một mục tiêu rõ, một bước bắt đầu</h3>
            <p>
              Chọn một khóa học, ngày đích và số phút bạn muốn dành mỗi tuần.
            </p>
            <button
              className="btn secondary"
              disabled={!data.courses.length}
              onClick={() => open({ type: "goal" })}
            >
              Tạo mục tiêu đầu tiên
            </button>
          </div>
        )}
      </section>
      {dialog && (
        <Dialog
          title={
            dialog.type === "goal"
              ? dialog.value
                ? "Điều chỉnh mục tiêu"
                : "Mục tiêu học mới"
              : dialog.type === "session"
                ? dialog.value
                  ? "Điều chỉnh lịch học"
                  : "Dành thời gian cho việc học"
                : dialog.type === "preferences"
                  ? "Nhịp học & thông báo"
                  : dialog.type === "cancel"
                    ? "Hủy phiên học"
                    : "Lưu trữ mục tiêu"
          }
          onClose={() => !busy && setDialog(null)}
        >
          <Message error={error} />
          {dialog.type === "goal" && (
            <GoalForm
              value={dialog.value}
              courses={data.courses}
              timezone={timezone}
              busy={busy}
              onCancel={() => setDialog(null)}
              onSave={(value: any) =>
                act(async () => {
                  await featureApi("goal-save", value);
                  await load();
                  setDialog(null);
                  setNotice("Đã lưu mục tiêu học tập.");
                })
              }
            />
          )}{" "}
          {dialog.type === "session" && (
            <SessionForm
              value={dialog.value}
              goals={active.filter((g: any) => !g.course_hidden)}
              timezone={timezone}
              day={dialog.day || day}
              busy={busy}
              onCancel={() => setDialog(null)}
              onSave={(value: any) =>
                act(async () => {
                  await featureApi("session-save", value);
                  await load();
                  setDialog(null);
                  setNotice("Đã lưu lịch học.");
                })
              }
            />
          )}{" "}
          {dialog.type === "preferences" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                act(async () => {
                  await featureApi("learning-preferences", {
                    timezone: f.get("timezone"),
                    reminders_enabled: f.get("reminders") === "on",
                    version: data.preferences.version,
                  });
                  setTimezone(String(f.get("timezone")));
                  await load();
                  setDialog(null);
                  setNotice("Đã cập nhật cài đặt nhắc học.");
                });
              }}
            >
              <label>
                Múi giờ xem lịch
                <select
                  name="timezone"
                  defaultValue={data.preferences.timezone}
                >
                  {Array.from(
                    new Set([...zones, data.preferences.timezone]),
                  ).map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </select>
              </label>
              <label className="check-setting">
                <input
                  type="checkbox"
                  name="reminders"
                  defaultChecked={!!data.preferences.reminders_enabled}
                />
                <span>Nhắc tôi trước phiên học trong ứng dụng</span>
              </label>
              <p className="form-help">
                Cài đặt này áp dụng cho nhắc học trong ứng dụng và thông báo
                đẩy. Để nhận khi đóng trang, bật thêm từng thiết bị ở mục “Nhắc
                học trên thiết bị”. Email chưa được cấu hình.
              </p>
              <div className="modal-actions">
                <button className="btn primary" disabled={busy}>
                  Lưu cài đặt
                </button>
              </div>
            </form>
          )}{" "}
          {dialog.type === "cancel" && (
            <>
              <p>
                Hủy phiên “{dialog.value.title}”? Thông báo nhắc phiên này sẽ
                dừng.
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setDialog(null)}
                >
                  Giữ lịch học
                </button>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await featureApi("session-status", {
                        id: dialog.value.id,
                        version: dialog.value.version,
                        status: "CANCELLED",
                      });
                      await load();
                      setDialog(null);
                      setNotice("Đã hủy phiên học.");
                    })
                  }
                >
                  Hủy phiên
                </button>
              </div>
            </>
          )}{" "}
          {dialog.type === "archive-goal" && (
            <>
              <p>
                Lưu trữ mục tiêu “{dialog.value.title}”? Lịch cũ được giữ, nhắc
                học gắn với mục tiêu này sẽ dừng.
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setDialog(null)}
                >
                  Tiếp tục theo đuổi
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await featureApi("goal-status", {
                        id: dialog.value.id,
                        version: dialog.value.version,
                        status: "ARCHIVED",
                      });
                      await load();
                      setDialog(null);
                    })
                  }
                >
                  Lưu trữ
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
function GoalForm({ value, courses, timezone, busy, onCancel, onSave }: any) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        onSave({
          id: value?.id,
          version: value?.version,
          title: f.get("title"),
          course_id: f.get("course_id"),
          target_date: f.get("target_date"),
          weekly_minutes: Number(f.get("weekly_minutes")),
          timezone: f.get("timezone"),
        });
      }}
    >
      <label>
        Tôi muốn đạt điều gì?
        <input
          name="title"
          required
          minLength={3}
          maxLength={150}
          defaultValue={value?.title || ""}
          placeholder="Ví dụ: Tự xây trang web giới thiệu bản thân"
        />
      </label>
      <label>
        Khóa học
        <select
          name="course_id"
          defaultValue={value?.course_id || courses[0]?.id}
          disabled={!!value}
        >
          {value && !courses.some((c: any) => c.id === value.course_id) && (
            <option value={value.course_id}>{value.course_title}</option>
          )}
          {courses.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {value && (
          <input type="hidden" name="course_id" value={value.course_id} />
        )}
      </label>
      <div className="form-row">
        <label>
          Ngày đích
          <input
            type="date"
            name="target_date"
            required
            defaultValue={
              value?.target_date || addDays(zonedDay(new Date(), timezone), 14)
            }
          />
        </label>
        <label>
          Số phút mỗi tuần
          <input
            type="number"
            name="weekly_minutes"
            min={15}
            max={10080}
            required
            defaultValue={value?.weekly_minutes || 120}
          />
        </label>
      </div>
      <label>
        Múi giờ mục tiêu
        <select name="timezone" defaultValue={value?.timezone || timezone}>
          {Array.from(
            new Set([...zones, timezone, value?.timezone].filter(Boolean)),
          ).map((z: any) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <p className="form-help">
        Ngày đích phải sau hôm nay theo múi giờ đã chọn. Mục tiêu đã qua hạn vẫn
        được giữ để bạn điều chỉnh.
      </p>
      <div className="modal-actions">
        <button type="button" className="btn secondary" onClick={onCancel}>
          Hủy
        </button>
        <button className="btn primary" disabled={busy}>
          Lưu mục tiêu
        </button>
      </div>
    </form>
  );
}
function SessionForm({
  value,
  goals,
  timezone,
  day,
  busy,
  onCancel,
  onSave,
}: any) {
  const [goal, setGoal] = useState(value?.goal_id || goals[0]?.id || ""),
    [zone, setZone] = useState(value?.timezone || timezone),
    [lessons, setLessons] = useState<any[]>([]),
    [lesson, setLesson] = useState(value?.lesson_id || ""),
    [error, setError] = useState("");
  const chosen = goals.find((g: any) => g.id === goal);
  useEffect(() => {
    if (!chosen) return;
    let live = true;
    featureApi("courses/" + chosen.course_id)
      .then((c) => {
        if (live) setLessons(c.lessons);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [chosen?.course_id]);
  const today = zonedDay(new Date(), zone),
    defaultDay = day > today ? day : addDays(today, 1);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          starts = localToUTC(String(f.get("local_time")), zone);
        if (!starts) {
          setError("Giờ không tồn tại ở múi giờ này. Hãy chọn một giờ khác.");
          return;
        }
        onSave({
          id: value?.id,
          version: value?.version,
          title: f.get("title"),
          goal_id: goal,
          lesson_id: lesson || null,
          starts_at: starts,
          timezone: zone,
          duration_minutes: Number(f.get("duration_minutes")),
          reminder_minutes: Number(f.get("reminder_minutes")),
        });
      }}
    >
      <Message error={error} />
      <label>
        Mục tiêu
        <select
          value={goal}
          onChange={(e) => {
            setGoal(e.target.value);
            setLesson("");
            setLessons([]);
          }}
          required
        >
          {goals.map((g: any) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tên phiên học
        <input
          name="title"
          required
          minLength={3}
          maxLength={150}
          defaultValue={value?.title || "Một chút thời gian để học"}
        />
      </label>
      <label>
        Bài học
        <select
          name="lesson_id"
          value={lesson}
          onChange={(e) => setLesson(e.target.value)}
        >
          <option value="">Ôn tập chung trong khóa</option>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Múi giờ phiên học
        <select value={zone} onChange={(e) => setZone(e.target.value)}>
          {Array.from(new Set([...zones, zone])).map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label>
          Ngày và giờ bắt đầu
          <input
            key={zone}
            name="local_time"
            type="datetime-local"
            required
            defaultValue={
              value
                ? localDateTime(value.starts_at, zone)
                : defaultDay + "T19:00"
            }
          />
        </label>
        <label>
          Thời lượng (phút)
          <input
            type="number"
            name="duration_minutes"
            min={15}
            max={240}
            required
            defaultValue={value?.duration_minutes || 30}
          />
        </label>
      </div>
      <label>
        Nhắc trước phiên
        <select
          name="reminder_minutes"
          defaultValue={value?.reminder_minutes ?? 15}
        >
          <option value="0">Khi phiên bắt đầu</option>
          {[5, 15, 30, 60, 120].map((n) => (
            <option key={n} value={n}>
              {n} phút
            </option>
          ))}
        </select>
      </label>
      <p className="form-help">
        Giờ được chuyển theo múi giờ đã chọn. Lịch trùng với phiên khác của bạn
        sẽ được yêu cầu điều chỉnh.
      </p>
      <div className="modal-actions">
        <button type="button" className="btn secondary" onClick={onCancel}>
          Hủy
        </button>
        <button className="btn primary" disabled={busy || !goal}>
          Lưu phiên học
        </button>
      </div>
    </form>
  );
}
export function NotificationBell({ user }: { user: any }) {
  const [data, setData] = useState<any>(null),
    [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const load = async () => {
    const d = await featureApi("notifications?page=" + page);
    setError("");
    setData(d);
    return d;
  };
  useEffect(() => {
    if (!user) return;
    let live = true;
    const update = () => {
      if (document.hidden) return;
      featureApi("notifications?page=" + page)
        .then((d) => {
          if (live) setData(d);
        })
        .catch((e) => {
          if (live) setError(e.message);
        });
    };
    update();
    const timer = setInterval(update, 60000);
    window.addEventListener("mohoc-notifications", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("mohoc-notifications", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [user?.id, page]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  if (!user) return null;
  return (
    <div className="notification-menu" ref={box}>
      <button
        className="notification-trigger icon-btn"
        aria-label={`Thông báo${data?.unread ? ", " + data.unread + " chưa đọc" : ""}`}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) load().catch((e) => setError(e.message));
        }}
      >
        <Bell size={19} />
        {!!data?.unread && (
          <span>{data.unread > 99 ? "99+" : data.unread}</span>
        )}
      </button>
      {open && (
        <div className="notifications-popover">
          <div className="panel-heading">
            <h3>Thông báo của bạn</h3>
            <button
              className="text-btn"
              disabled={busy || !data?.unread}
              onClick={async () => {
                setBusy(true);
                try {
                  await featureApi("notification-read", { all: true });
                  await load();
                } catch (e: any) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Đọc tất cả <Check size={14} />
            </button>
          </div>
          <Message error={error} />
          <div className="notification-items">
            {data?.rows.length ? (
              data.rows.map((n: any) => (
                <button
                  key={n.id}
                  className={`notification-item ${n.read_at ? "" : "unread"}`}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await featureApi("notification-read", { id: n.id });
                      await load();
                      setOpen(false);
                      go(n.link);
                    } catch (e: any) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <span>
                    {n.kind === "STUDY" ? (
                      <CalendarDays size={18} />
                    ) : (
                      <MessageCircle size={18} />
                    )}
                  </span>
                  <div>
                    <b>{n.title}</b>
                    <p>{n.body}</p>
                    <small>
                      {new Date(n.created_at).toLocaleString("vi-VN")}
                    </small>
                  </div>
                  {!n.read_at && <i />}
                </button>
              ))
            ) : (
              <div className="notification-empty">
                <BellOff size={25} />
                <p>Bạn đã xem hết thông báo.</p>
              </div>
            )}
          </div>
          {data && data.total > 20 && (
            <Pagination
              page={page}
              total={data.total}
              limit={20}
              onChange={setPage}
            />
          )}
          <button
            className="notification-settings text-btn"
            onClick={() => {
              setOpen(false);
              go("planner");
            }}
          >
            <Settings size={14} /> Quản lý nhắc học
          </button>
        </div>
      )}
    </div>
  );
}
export function CommunityWorkspace({
  user,
  courseId,
  postId,
}: {
  user: any;
  courseId?: string;
  postId?: string;
}) {
  const [groups, setGroups] = useState<any[]>([]),
    [data, setData] = useState<any>(null),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [dialog, setDialog] = useState<any>(null),
    [notice, setNotice] = useState("");
  const path = () =>
    `community/${courseId}${postId ? "/" + postId : ""}?page=${page}`;
  const load = async () => {
    const d = await featureApi(path());
    setData(d);
    return d;
  };
  useEffect(() => {
    if (!user) return;
    let live = true;
    featureApi("community")
      .then((d) => {
        if (live) setGroups(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [user?.id, courseId]);
  useEffect(() => {
    setPage(1);
  }, [courseId, postId]);
  useEffect(() => {
    if (!user || !courseId) {
      setData(null);
      return;
    }
    let live = true;
    setData(null);
    setError("");
    featureApi(path())
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [user?.id, courseId, postId, page]);
  const act = async (fn: () => Promise<any>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      afterChange();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const open = (d: any) => {
    setError("");
    setDialog({ ...d, client_id: crypto.randomUUID() });
  };
  if (!user)
    return (
      <LoginPrompt
        title="Học cùng nhau, tiến xa hơn"
        description="Tham gia nhóm thảo luận của khóa học để đặt câu hỏi và chia sẻ điều bạn vừa học."
      />
    );
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">MỘT CÂU HỎI MỞ THÊM MỘT GÓC NHÌN</div>
          <h1>Cộng đồng học tập</h1>
          <p>
            {data?.course.title || "Nhóm thảo luận riêng của từng khóa học."}
          </p>
        </div>
        {courseId && data && (
          <button
            className="btn primary"
            onClick={() => open({ type: "post" })}
          >
            <Plus size={16} /> Đăng bài mới
          </button>
        )}
      </div>
      <Message error={dialog ? "" : error} />
      {notice && (
        <div className="learning-notice" role="status">
          <CheckCircle2 size={17} />
          {notice}
          <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
      {!courseId ? (
        <>
          {groups.length ? (
            <div className="community-grid">
              {groups.map((g) => (
                <button
                  className="community-group"
                  key={g.id}
                  onClick={() => go("community/" + g.id)}
                >
                  <span className={`stat-icon ${g.color}`}>
                    <Users size={23} />
                  </span>
                  <h3>{g.title}</h3>
                  <p>{g.post_count} bài thảo luận</p>
                  <span className="text-btn">
                    Vào nhóm học <ArrowUpRight size={15} />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="planner-empty">
              <Users size={32} />
              <h3>Nhóm học bắt đầu từ một khóa học</h3>
              <p>
                Tham gia khóa học để đặt câu hỏi, trao đổi và giúp nhau hiểu bài hơn.
              </p>
              <button className="btn primary" onClick={() => go("explore")}>
                Khám phá khóa học
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="community-toolbar">
            <button
              className="back-link"
              onClick={() => go(postId ? "community/" + courseId : "community")}
            >
              <ArrowLeft size={15} />
              {postId ? "Về thảo luận của khóa" : "Tất cả nhóm học"}
            </button>
            <button
              className="text-btn"
              onClick={() => go("course/" + courseId)}
            >
              <BookOpen size={14} /> Mở khóa học
            </button>
          </div>
          {!data && !error ? (
            <div className="loading">
              <LoaderCircle className="spin" /> Đang mở cuộc thảo luận…
            </div>
          ) : data ? (
            postId ? (
              <>
                <article className="panel community-thread">
                  <div className="thread-header">
                    <div className="thread-author">
                      <span className="avatar">
                        {data.post.author_name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <b>{data.post.author_name}</b>
                        <small>
                          {new Date(data.post.created_at).toLocaleString(
                            "vi-VN",
                          )}
                          {data.post.version > 1 ? " · Đã chỉnh sửa" : ""}
                        </small>
                      </div>
                    </div>
                    <h2>{data.post.title}</h2>
                    <p className="thread-body">{data.post.body}</p>
                    <AttachmentBox
                      user={user}
                      postId={data.post.id}
                      canUpload={!!data.post.can_edit}
                    />
                    <div className="thread-actions">
                      {data.post.can_edit && (
                        <>
                          <button
                            className="text-btn"
                            onClick={() =>
                              open({ type: "post", value: data.post })
                            }
                          >
                            <PenLine size={14} /> Sửa bài
                          </button>
                          <button
                            className="text-btn danger-text"
                            onClick={() =>
                              open({
                                type: "delete",
                                target_type: "POST",
                                value: data.post,
                              })
                            }
                          >
                            <Trash2 size={14} /> Gỡ bài
                          </button>
                        </>
                      )}
                      <button
                        className="text-btn"
                        onClick={() =>
                          open({
                            type: "report",
                            target_type: "POST",
                            value: data.post,
                          })
                        }
                      >
                        <Flag size={14} /> Báo cáo
                      </button>
                    </div>
                  </div>
                  <div className="comments-heading">
                    <h3>{data.total} phản hồi</h3>
                    <button
                      className="text-btn"
                      onClick={() => open({ type: "comment" })}
                    >
                      <Plus size={15} /> Viết phản hồi
                    </button>
                  </div>
                  {data.comments.map((c: any) => (
                    <div
                      className={`comment-row ${c.deleted || c.hidden ? "removed" : ""}`}
                      key={c.id}
                    >
                      <span className="avatar">
                        {c.author_name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <div className="comment-author">
                          <b>{c.author_name}</b>
                          <small>
                            {new Date(c.created_at).toLocaleString("vi-VN")}
                          </small>
                        </div>
                        <p>
                          {c.deleted
                            ? "Bình luận đã được tác giả gỡ."
                            : c.hidden
                              ? "Bình luận đã được ẩn sau kiểm duyệt."
                              : c.body}
                        </p>
                        {!c.deleted && !c.hidden && (
                          <div className="thread-actions">
                            {!!c.can_edit && (
                              <>
                                <button
                                  className="text-btn"
                                  onClick={() =>
                                    open({ type: "comment", value: c })
                                  }
                                >
                                  <PenLine size={13} /> Sửa
                                </button>
                                <button
                                  className="text-btn"
                                  onClick={() =>
                                    open({
                                      type: "delete",
                                      target_type: "COMMENT",
                                      value: c,
                                    })
                                  }
                                >
                                  <Trash2 size={13} /> Gỡ
                                </button>
                              </>
                            )}
                            <button
                              className="text-btn"
                              onClick={() =>
                                open({
                                  type: "report",
                                  target_type: "COMMENT",
                                  value: c,
                                })
                              }
                            >
                              <Flag size={13} /> Báo cáo
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {!data.comments.length && (
                    <div className="agenda-empty">
                      <MessageCircle size={26} />
                      <p>Mở đầu cuộc trò chuyện bằng một phản hồi.</p>
                    </div>
                  )}
                  <Pagination
                    page={page}
                    total={data.total}
                    limit={20}
                    onChange={setPage}
                  />
                  <div className="reply-callout">
                    <p>Chia sẻ một góc nhìn, ví dụ hoặc câu hỏi tiếp nối.</p>
                    <button
                      className="btn primary"
                      onClick={() => open({ type: "comment" })}
                    >
                      <MessageCircle size={16} /> Viết phản hồi
                    </button>
                  </div>
                </article>
              </>
            ) : (
              <section className="panel">
                <div className="panel-heading">
                  <h2>Những điều cả nhóm đang trao đổi</h2>
                  <span>{data.total} bài viết</span>
                </div>
                {data.posts.length ? (
                  data.posts.map((p: any) => (
                    <button
                      className="community-post-row"
                      key={p.id}
                      onClick={() => go(`community/${courseId}/${p.id}`)}
                    >
                      <div className="post-row-main">
                        <span className="overline">
                          {p.author_name} ·{" "}
                          {new Date(p.created_at).toLocaleDateString("vi-VN")}
                        </span>
                        <h3>{p.title}</h3>
                        <p>{p.excerpt}</p>
                      </div>
                      <span className="comment-count">
                        <MessageCircle size={16} />
                        {p.comment_count}
                      </span>
                      <ArrowUpRight size={18} />
                    </button>
                  ))
                ) : (
                  <div className="agenda-empty">
                    <MessageCircle size={30} />
                    <p>
                      Chưa có bài viết. Câu hỏi của bạn có thể là điều người
                      khác cũng đang băn khoăn.
                    </p>
                    <button
                      className="btn secondary"
                      onClick={() => open({ type: "post" })}
                    >
                      Mở cuộc thảo luận đầu tiên
                    </button>
                  </div>
                )}
                <Pagination
                  page={page}
                  total={data.total}
                  limit={20}
                  onChange={setPage}
                />
                <p className="community-guideline">
                  Trao đổi bằng văn bản, tôn trọng người khác và tránh chia sẻ
                  thông tin riêng tư. Tối đa 5 bài viết hoặc bình luận mỗi phút.
                </p>
              </section>
            )
          ) : null}
        </>
      )}
      {dialog && (
        <Dialog
          title={
            dialog.type === "post"
              ? dialog.value
                ? "Điều chỉnh bài viết"
                : "Mở một cuộc thảo luận"
              : dialog.type === "comment"
                ? dialog.value
                  ? "Điều chỉnh phản hồi"
                  : "Chia sẻ góc nhìn của bạn"
                : dialog.type === "delete"
                  ? "Gỡ nội dung của bạn"
                  : "Báo cáo nội dung"
          }
          onClose={() => !busy && setDialog(null)}
        >
          <Message error={error} />
          {["post", "comment"].includes(dialog.type) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                act(async () => {
                  const result = await featureApi(
                    dialog.type === "post" ? "post-save" : "comment-save",
                    {
                      id: dialog.value?.id,
                      version: dialog.value?.version,
                      client_id: dialog.client_id,
                      course_id: courseId,
                      post_id: postId,
                      title: f.get("title"),
                      body: f.get("body"),
                    },
                  );
                  const type = dialog.type;
                  setDialog(null);
                  setNotice(
                    type === "post" ? "Đã lưu bài viết." : "Đã lưu phản hồi.",
                  );
                  if (type === "post") {
                    if (postId === result.id) await load();
                    else go(`community/${courseId}/${result.id}`);
                  } else {
                    const next = await load();
                    if (!dialog.value)
                      setPage(Math.max(1, Math.ceil(next.total / 20)));
                  }
                });
              }}
            >
              {dialog.type === "post" && (
                <label>
                  Tiêu đề
                  <input
                    name="title"
                    required
                    minLength={3}
                    maxLength={150}
                    defaultValue={dialog.value?.title || ""}
                    placeholder="Bạn đang muốn cùng nhóm khám phá điều gì?"
                  />
                </label>
              )}
              <label>
                Nội dung
                <textarea
                  className="discussion-textarea"
                  name="body"
                  required
                  maxLength={dialog.type === "post" ? 5000 : 2000}
                  defaultValue={dialog.value?.body || ""}
                  placeholder="Viết câu hỏi hoặc chia sẻ một ví dụ cụ thể…"
                />
              </label>
              <p className="form-help">
                Văn bản thuần · Tối đa{" "}
                {dialog.type === "post" ? "5.000" : "2.000"} ký tự.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setDialog(null)}
                >
                  Hủy
                </button>
                <button className="btn primary" disabled={busy}>
                  <Send size={15} />{" "}
                  {dialog.value ? "Lưu thay đổi" : "Chia sẻ với nhóm"}
                </button>
              </div>
            </form>
          )}
          {dialog.type === "delete" && (
            <>
              <p>
                Nội dung sẽ được gỡ khỏi cuộc thảo luận. Dấu vết phục vụ kiểm
                duyệt được giữ lại.
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setDialog(null)}
                >
                  Giữ lại
                </button>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await featureApi("discussion-delete", {
                        id: dialog.value.id,
                        version: dialog.value.version,
                        target_type: dialog.target_type,
                      });
                      const isPost = dialog.target_type === "POST";
                      setDialog(null);
                      setNotice("Đã gỡ nội dung của bạn.");
                      if (isPost) go("community/" + courseId);
                      else await load();
                    })
                  }
                >
                  Gỡ nội dung
                </button>
              </div>
            </>
          )}
          {dialog.type === "report" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                act(async () => {
                  await featureApi("discussion-report", {
                    target_type: dialog.target_type,
                    target_id: dialog.value.id,
                    reason: f.get("reason"),
                  });
                  setDialog(null);
                  setNotice("Đã gửi báo cáo để quản trị viên xem xét.");
                });
              }}
            >
              <p className="muted">
                Cho biết vấn đề để quản trị viên xem xét trong đúng ngữ cảnh.
              </p>
              <label>
                Lý do báo cáo
                <textarea
                  name="reason"
                  required
                  minLength={5}
                  maxLength={1000}
                />
              </label>
              <div className="modal-actions">
                <button className="btn primary" disabled={busy}>
                  Gửi báo cáo <Flag size={14} />
                </button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
export function CommunityModeration() {
  const [status, setStatus] = useState("OPEN"),
    [page, setPage] = useState(1),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [dialog, setDialog] = useState<any>(null),
    [busy, setBusy] = useState(false);
  const load = async () => {
    const d = await featureApi(
      "discussion-reports?" +
        new URLSearchParams({ status, page: String(page) }),
    );
    setData(d);
    return d;
  };
  useEffect(() => {
    let live = true;
    setError("");
    featureApi(
      "discussion-reports?" +
        new URLSearchParams({ status, page: String(page) }),
    )
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [status, page]);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>Báo cáo nội dung cộng đồng</h2>
        <select
          className="small-select"
          value={status}
          aria-label="Lọc trạng thái báo cáo"
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="OPEN">Chờ xử lý</option>
          <option value="KEEP">Đã giữ lại</option>
          <option value="HIDE">Đã ẩn</option>
        </select>
      </div>
      <div className="feature-body">
        <Message error={dialog ? "" : error} />
        {data?.rows.map((r: any) => (
          <article className="moderation-report" key={r.id}>
            <div className="section-heading">
              <h3>
                {r.target_type === "POST" ? "Bài viết" : "Bình luận"} ·{" "}
                {r.course_title}
              </h3>
              <span className="status-tag">
                {r.status === "OPEN"
                  ? "Chờ xử lý"
                  : r.status === "KEEP"
                    ? "Giữ lại"
                    : "Đã ẩn"}
              </span>
            </div>
            <p>
              <b>Lý do báo cáo:</b> {r.reason}
            </p>
            <small>
              Người báo cáo: {r.reporter_name} ·{" "}
              {new Date(r.created_at).toLocaleString("vi-VN")}
            </small>
            <details>
              <summary>Xem nội dung được báo cáo</summary>
              <p>{r.target?.body || "Không còn tìm thấy nội dung."}</p>
              <small>
                Tác giả: {r.target?.author_name}
                {r.target?.deleted ? " · Tác giả đã gỡ" : ""}
                {r.target?.hidden ? " · Đang ẩn" : ""}
              </small>
            </details>
            {r.resolution_reason && (
              <p className="resolution-note">
                Kết quả xử lý: {r.resolution_reason}
              </p>
            )}
            {r.status === "OPEN" && (
              <div className="button-row">
                <button
                  className="btn secondary"
                  onClick={() => {
                    setError("");
                    setDialog({ report: r, action: "KEEP" });
                  }}
                >
                  <CheckCircle2 size={15} /> Giữ nội dung
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    setError("");
                    setDialog({ report: r, action: "HIDE" });
                  }}
                >
                  <Flag size={15} /> Ẩn nội dung
                </button>
              </div>
            )}
          </article>
        ))}
        {data && !data.rows.length && (
          <p className="muted">Chưa có báo cáo ở trạng thái này.</p>
        )}
        {data && (
          <Pagination
            page={page}
            total={data.total}
            limit={20}
            onChange={setPage}
          />
        )}
      </div>
      {dialog && (
        <Dialog
          title={
            dialog.action === "HIDE"
              ? "Ẩn nội dung sau báo cáo"
              : "Giữ nội dung sau báo cáo"
          }
          onClose={() => !busy && setDialog(null)}
        >
          <Message error={error} />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                await featureApi("discussion-resolve", {
                  id: dialog.report.id,
                  version: dialog.report.version,
                  action: dialog.action,
                  reason: f.get("reason"),
                });
                await load();
                setDialog(null);
                afterChange();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Lý do xử lý
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <p className="form-help">
              Quyết định được ghi vào nhật ký. Nội dung bị ẩn sẽ không còn hiển
              thị trong nhóm.
            </p>
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Lưu quyết định
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
