"use client";
import { uploadFile } from "./direct-upload";
import { AuthPage, PasswordSettings } from "./auth-client";
import { EmailVerificationStatus } from "./email-client";
import {
  CertificatesPage,
  CertificateVerify,
} from "./commerce-client";
import {
  CourseEnrollment,
  CoursePrice,
  CourseReviewPanel,
  MarketLog,
  courseStatus,
  formatVnd,
} from "./marketplace-client";
import { MessagesPage } from "./social-client";
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  BookOpen,
  LayoutDashboard,
  Compass,
  GraduationCap,
  NotebookPen,
  ArrowUpRight,
  ArrowRight,
  Search,
  ChevronRight,
  ChevronLeft,
  Check,
  CheckCircle2,
  Clock,
  Play,
  Target,
  Plus,
  X,
  Menu,
  SlidersHorizontal,
  PenLine,
  LogOut,
  FileText,
  Download,
  Upload,
  Trash2,
  Settings,
  BarChart3,
  Layers,
  Code2,
  Palette,
  ChartNoAxesCombined,
  Cloud,
  Lightbulb,
  Presentation,
  LoaderCircle,
  ExternalLink,
  Archive,
  Save,
  ArrowLeft,
  CalendarDays,
  MessageCircle,
  Users,
  Award,
  Wallet,
  ClipboardList,
} from "lucide-react";
import {
  DraftTools,
  FileBin,
  CourseReport,
  QuestionBank,
  BankPicker,
  VideoLesson,
  Pagination,
} from "./features-client";
import { LabWorkspace } from "./lab-client";
import { Result, QuizEditor } from "./quiz-client";
import {
  MentorHub,
  CourseQuizzes,
  MaterialSearch,
} from "./advanced-client";
import {
  StudyPlanner,
  CommunityWorkspace,
  NotificationBell,
} from "./learning-client";
import type { QuizAttempt } from "./dashboard-charts";
import { studyWeek } from "@/lib/study-activity";

const StudyRhythmChart = lazy(() =>
  import("./dashboard-charts").then((m) => ({ default: m.StudyRhythmChart })),
);
const QuizScoresChart = lazy(() =>
  import("./dashboard-charts").then((m) => ({ default: m.QuizScoresChart })),
);
const CourseProgressCard = lazy(() =>
  import("./dashboard-charts").then((m) => ({ default: m.CourseProgressCard })),
);
const chartLoading = (
  <div className="study-chart-empty" role="status">
    Đang tải biểu đồ…
  </div>
);
type Course = any;
type State = {
  categories?: any[];
  user: any;
  courses: Course[];
  notes: any[];
  history: QuizAttempt[];
  activity: any[];
};
const publicCourses = [
  [
    "web-can-ban",
    "Bắt đầu với lập trình web",
    "Tự tay xây trang web đầu tiên. Làm quen HTML, CSS và cách một website hoạt động.",
    "Công nghệ",
    "mint",
    45,
  ],
  [
    "tu-duy-thiet-ke",
    "Tư duy thiết kế cho người mới",
    "Nhìn vấn đề từ góc nhìn người dùng và biến ý tưởng thành giải pháp.",
    "Thiết kế",
    "peach",
    36,
  ],
  [
    "du-lieu-excel",
    "Làm chủ dữ liệu với bảng tính",
    "Sắp xếp dữ liệu, dùng công thức và kể chuyện bằng biểu đồ.",
    "Kỹ năng",
    "lavender",
    36,
  ],
  [
    "cloud-nhap-mon",
    "Cloud từ những khái niệm đầu tiên",
    "Hiểu máy chủ, cơ sở dữ liệu và lưu trữ tệp.",
    "Công nghệ",
    "blue",
    36,
  ],
  [
    "hoc-hieu-qua",
    "Học ít hơn, nhớ lâu hơn",
    "Xây thói quen học bền vững với truy hồi và ôn tập giãn cách.",
    "Kỹ năng",
    "yellow",
    36,
  ],
  [
    "thuyet-trinh",
    "Kể câu chuyện bằng slide",
    "Biến ý tưởng phức tạp thành bài trình bày rõ ràng.",
    "Thiết kế",
    "rose",
    36,
  ],
].map(([id, title, description, category, color, minutes]) => ({
  id,
  title,
  description,
  category,
  color,
  minutes,
  level: "Nhập môn",
  status: "PUBLISHED",
  lesson_count: 3,
  completed: 0,
  enrolled: false,
  students: 0,
  instructor: "Cloud study platform",
}));
const empty: State = {
  user: null,
  courses: publicCourses,
  notes: [],
  history: [],
  activity: [],
};
const cats = ["Tất cả", "Công nghệ", "Thiết kế", "Kỹ năng"];
const pct = (c: any) =>
  Math.min(
    100,
    Math.round(
      (c.completed / Math.max(1, c.required_count ?? c.lesson_count)) * 100,
    ),
  );
const date = (d: string) =>
  new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
const nav = (v: string) => {
  window.location.hash = v;
};
async function api(path: string, body?: any, signal?: AbortSignal) {
  const r = await fetch("/api/" + path, {
    signal,
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined
        ? {}
        : { "Content-Type": "application/json", "X-Mo-Hoc": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j: any = await r.json();
  if (!r.ok) {
    const e: any = new Error(j.error || "Không thể kết nối.");
    e.status = r.status;
    throw e;
  }
  return j;
}
function Icon({ color, size = 22 }: { color: string; size?: number }) {
  const C =
    color === "mint"
      ? Code2
      : color === "peach"
        ? Palette
        : color === "lavender"
          ? ChartNoAxesCombined
          : color === "blue"
            ? Cloud
            : color === "yellow"
              ? Lightbulb
              : Presentation;
  return <C size={size} />;
}
function Art({
  color = "mint",
  large = false,
}: {
  color?: string;
  large?: boolean;
}) {
  return (
    <div
      className={`course-art ${color} ${large ? "large" : ""}`}
      aria-hidden="true"
    >
      <span className="art-grid" />
      {color === "mint" ? (
        <div className="code-art">
          <div className="code-dots">
            <i />
            <i />
            <i />
          </div>
          <div className="code-body">
            <span>&lt;hello world&gt;</span>
            <b />
            <em />
            <b />
            <span>&lt;/your future&gt;</span>
          </div>
          <div className="code-cursor">
            <Code2 size={31} />
          </div>
        </div>
      ) : color === "peach" ? (
        <div className="design-art">
          <div className="design-circle" />
          <div className="design-square" />
          <div className="design-star">✳</div>
          <i />
          <b />
        </div>
      ) : color === "lavender" ? (
        <div className="chart-art">
          <div className="chart-head">
            <span />
            <i />
          </div>
          <div className="chart-bars">
            <b />
            <b />
            <b />
            <b />
            <b />
          </div>
          <div className="chart-bubble">
            <ArrowUpRight size={25} />
          </div>
        </div>
      ) : color === "blue" ? (
        <div className="cloud-art">
          <Cloud size={100} strokeWidth={1.5} />
          <span />
          <i />
          <b />
        </div>
      ) : color === "yellow" ? (
        <div className="idea-art">
          <Lightbulb size={100} strokeWidth={1.4} />
          <span>+1</span>
        </div>
      ) : (
        <div className="slide-art">
          <Presentation size={98} strokeWidth={1.3} />
          <span>“</span>
        </div>
      )}
      <span className="art-label">
        {color === "mint"
          ? "CREATE."
          : color === "peach"
            ? "IMAGINE."
            : color === "lavender"
              ? "DISCOVER."
              : color === "blue"
                ? "CONNECT."
                : color === "yellow"
                  ? "GROW."
                  : "SHARE."}
      </span>
    </div>
  );
}
function Progress({ value }: { value: number }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <i style={{ width: value + "%" }} />
    </div>
  );
}
function CourseCard({ c, mine = false }: { c: any; mine?: boolean }) {
  return (
    <a className="course-card" href={`#course/${c.id}`}>
      <Art color={c.color} />
      <div className="course-info">
        <div className="card-meta">
          <span className={`tag ${c.color}`}>{c.category}</span>
          <span>{c.level}</span>
        </div>
        <h3>{c.title}</h3>
        <p>{c.description}</p>
        {mine ? (
          <div className="card-bottom progress-bottom">
            <span>
              {c.completed}/{c.required_count ?? c.lesson_count} bài bắt buộc
            </span>
            <strong>{pct(c)}%</strong>
            <Progress value={pct(c)} />
          </div>
        ) : (
          <div className="card-bottom">
            <span>
              <BookOpen size={14} />
              {c.lesson_count} bài học
            </span>
            <span>
              <Clock size={14} />
              {c.minutes} phút
            </span>
            <span className="course-price-label">
              {c.price_vnd > 0 ? formatVnd(c.price_vnd) : "Miễn phí"}
            </span>
            <ArrowUpRight size={17} />
          </div>
        )}
      </div>
    </a>
  );
}
function Modal({
  title,
  children,
  onClose,
  wide,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prior = document.activeElement as HTMLElement;
    ref.current
      ?.querySelector<HTMLElement>("button,input,textarea,select")
      ?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const items = ref.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]",
        );
        const visible = Array.from(items ?? []).filter(
          (item) => item.getClientRects().length,
        );
        if (!visible.length) return;
        const first = visible[0],
          last = visible[visible.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
      prior?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (!wide && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={wide ? "modal authoring-modal" : "modal"}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-title">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LessonFields({ lesson, draft }: { lesson?: Course; draft: boolean }) {
  const [type, setType] = useState(lesson?.type || "TEXT");
  const video = type === "VIDEO_LINK";
  return (
    <div className="authoring-columns">
      <fieldset className="authoring-details">
        <legend>Thông tin bài học</legend>
        <label>
          Tiêu đề
          <input name="title" defaultValue={lesson?.title} required minLength={3} maxLength={150} />
        </label>
        <label>
          Loại bài
          <select name="type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="TEXT">Bài đọc</option>
            <option value="VIDEO_LINK">Bài video</option>
          </select>
        </label>
        <label hidden={!video}>
          Liên kết video HTTPS
          <input
            type="url"
            name="video_url"
            defaultValue={lesson?.video_url || ""}
            placeholder="https://www.youtube.com/watch?v=…"
            maxLength={2048}
            pattern="https://.+"
            required={video}
            disabled={!video}
          />
        </label>
        <label>
          Thời lượng (phút)
          <input type="number" name="minutes" min={1} max={180} defaultValue={lesson?.minutes ?? 10} required />
        </label>
        <label>
          Điều kiện hoàn thành
          <select name="required" defaultValue={String(lesson?.required ?? 1)} disabled={!draft}>
            <option value="1">Bắt buộc</option>
            <option value="0">Tự chọn</option>
          </select>
        </label>
      </fieldset>
      <div className="authoring-content">
        <label>
          {video ? "Nội dung bổ sung (không bắt buộc)" : "Nội dung bài học"}
          <textarea
            name="content"
            defaultValue={lesson?.content}
            required={!video}
            minLength={video ? undefined : 20}
            maxLength={100000}
            aria-describedby="lesson-content-help"
            placeholder={"Tiêu đề phần\nNội dung giải thích…\n\nPhần tiếp theo\nVí dụ và bài tập…"}
          />
        </label>
        <p className="form-help" id="lesson-content-help">
          {video ? "" : "Viết ít nhất 20 ký tự. "}Dùng dòng đầu làm tiêu đề và chừa một dòng trống giữa các phần.
        </p>
      </div>
    </div>
  );
}
function Blank({
  icon = <BookOpen />,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="blank">
      <div>{icon}</div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}
export default function App() {
  const [state, setState] = useState<State>(empty),
    [loading, setLoading] = useState(true),
    [redirecting, setRedirecting] = useState(false),
    [accountSection, setAccountSection] = useState<"profile" | "security">(
      "profile",
    ),
    [route, setRoute] = useState("home"),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("Tất cả"),
    [level, setLevel] = useState("Tất cả cấp độ"),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [modal, setModal] = useState<any>(null),
    [current, setCurrent] = useState<any>(null),
    [courseLoading, setCourseLoading] = useState(false),
    [attempt, setAttempt] = useState<any>(null),
    [answers, setAnswers] = useState<Record<string, number>>({}),
    [note, setNote] = useState(""),
    [catalogPage, setCatalogPage] = useState(1),
    [catalog, setCatalog] = useState<any>(null),
    [catalogBusy, setCatalogBusy] = useState(true),
    [catalogError, setCatalogError] = useState(""),
    [catalogRevision, setCatalogRevision] = useState(0);
  const mobileNavigation = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const [page, id, lessonId] = route.split("/");
  const u = state.user;
  const enrolled = state.courses.filter((c) => c.enrolled);
  const active = enrolled.filter((c) => pct(c) < 100 && !c.hidden);
  const completed = state.activity.length;
  const totalMinutes = state.activity.reduce((n, x) => n + x.minutes, 0);
  const refresh = async () => {
    try {
      const s = await api("state");
      if (s.user?.role === "ADMIN") {
        setRedirecting(true);
        window.location.replace("/admin");
      } else {
        setState(s);
      }
      return s;
    } catch (e: any) {
      if (e.status === 401) {
        const c = await api("catalog?limit=100");
        const anon = { ...empty, courses: c.courses, categories: c.categories };
        setState(anon);
        return anon;
      }
      throw e;
    }
  };
  useEffect(() => {
    const fn = () => {
      const hash = window.location.hash.slice(1);
      if (hash.split("/")[0] === "payments") {
        window.history.replaceState(null, "", "#wallet");
        setRoute("wallet");
      } else setRoute(hash || "home");
      mobileNavigation.current?.close();
      setError("");
      setAttempt(null);
      setModal(null);
      window.scrollTo({ top: 0 });
    };
    const changeRoute = () => {
      fn();
      main.current?.focus({ preventScroll: true });
    };
    fn();
    window.addEventListener("hashchange", changeRoute);
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    const narrow = window.matchMedia("(max-width: 640px)");
    const handleResize = () => {
      if (!narrow.matches) mobileNavigation.current?.close();
    };
    narrow.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("hashchange", changeRoute);
      narrow.removeEventListener("change", handleResize);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (
      loading ||
      redirecting ||
      !["course", "learn", "edit"].includes(page) ||
      !id
    ) return;
    let alive = true;
    setCurrent(null);
    setCourseLoading(true);
    api("courses/" + id)
      .then((c) => {
        if (alive) setCurrent(c);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setCourseLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [page, id, u?.id, loading, redirecting]);
  const lesson =
    page === "learn" && current?.id === id
      ? (current.lessons.find((item: any) => item.id === lessonId) ??
        current.lessons[0])
      : undefined;
  const visitedLesson = current?.enrolled ? lesson?.id : undefined;
  useEffect(() => {
    setNote(lesson?.note || "");
  }, [lesson?.id, lesson?.note]);
  const mutate = async (fn: () => Promise<void>) => {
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
  const loadCurrent = async () => {
    const c = await api("courses/" + id);
    setCurrent(c);
    return c;
  };
  useEffect(() => {
    if (page !== "explore") return;
    const request = new AbortController();
    setCatalogBusy(true);
    setCatalogError("");
    const params = new URLSearchParams({
      page: String(catalogPage),
      limit: "12",
      q: search.trim(),
      category: filter === "Tất cả" ? "" : filter,
      level: level === "Tất cả cấp độ" ? "" : level,
    });
    const timer = setTimeout(() => {
      api("catalog?" + params, undefined, request.signal)
        .then((result) => {
          if (!request.signal.aborted) setCatalog(result);
        })
        .catch((error) => {
          if (!request.signal.aborted) setCatalogError(error.message);
        })
        .finally(() => {
          if (!request.signal.aborted) setCatalogBusy(false);
        });
    }, 180);
    return () => {
      request.abort();
      clearTimeout(timer);
    };
  }, [page, catalogPage, search, filter, level, catalogRevision]);
  useEffect(() => {
    if (!visitedLesson) return;
    const request = new AbortController();
    api("lesson-visit", { lesson_id: visitedLesson }, request.signal).catch(
      (error) => {
        if (!request.signal.aborted) setError(error.message);
      },
    );
    return () => request.abort();
  }, [visitedLesson]);
  const updateSearch = (value: string) => {
    setSearch(value);
    setCatalogPage(1);
  };
  const categoryNames = state.categories?.length
    ? state.categories.map((c: any) => c.name)
    : cats.slice(1);
  const activeCategoryNames = state.categories?.length
    ? state.categories.filter((c: any) => c.active).map((c: any) => c.name)
    : cats.slice(1);
  const startQuiz = () =>
    mutate(async () => {
      const quiz = await api("quiz-start", { course_id: id });
      setAttempt(quiz);
      setAnswers(quiz.answers);
      setModal({ type: "quiz" });
    });
  const saveSubmission = () =>
    mutate(async () => {
      const a = await api("quiz-submit", {
        attempt_id: attempt.id,
        version: attempt.version,
      });
      setAttempt(a);
      setModal({ type: "quiz" });
      await refresh();
    });
  const signIn = (
    <a className="btn primary" href="#auth" target="_top">
      Đăng nhập để bắt đầu <ArrowRight size={17} />
    </a>
  );
  const publishedCourses = state.courses.filter(
    (course) =>
      course.status === "PUBLISHED" &&
      !course.hidden &&
      !course.sale_pending_review,
  );
  const filtered =
    page === "explore" ? catalog?.courses || [] : publishedCourses;
  const { days, weekCount } =
    page === "home" ? studyWeek(state.activity) : { days: [], weekCount: 0 };
  const firstName = u?.name?.includes("@")
    ? u.name.split("@")[0]
    : u?.name?.split(" ").slice(-1)[0] || "bạn";
  const heading: any = {
    home: "Trang học tập",
    explore: "Khám phá khóa học",
    my: "Khóa học của tôi",
    notes: "Ghi chú học tập",
    results: "Kết quả luyện tập",
    teach: "Khóa học do tôi tạo",
    course: "Chi tiết khóa học",
    learn: "Không gian học",
    edit: "Biên soạn khóa học",
    report: "Báo cáo khóa học",
    planner: "Kế hoạch học cá nhân",
    community: "Cộng đồng học tập",
    mentors: "Kết nối mentor",
    messages: "Tin nhắn riêng",
    certificates: "Chứng nhận hoàn thành",
    wallet: "Ví VND mô phỏng",
    activity: "Nhật ký hoạt động",
    verify: "Xác thực chứng nhận",
    auth: "Đăng nhập / đăng ký",
  };
  const menu = [
    [
      ["home", "Trang học tập", LayoutDashboard],
      ["my", "Khóa học của tôi", GraduationCap],
      ["explore", "Khám phá khóa học", Compass],
    ],
    [
      ["planner", "Kế hoạch học", CalendarDays],
      ["notes", "Ghi chú", NotebookPen],
      ["results", "Kết quả luyện tập", BarChart3],
      ["certificates", "Chứng nhận", Award],
    ],
    [
      ["community", "Cộng đồng", MessageCircle],
      ["mentors", "Mentor", Users],
      ["messages", "Tin nhắn", MessageCircle],
      ["wallet", "Ví VND", Wallet],
      ["activity", "Nhật ký hoạt động", ClipboardList],
    ],
  ] as const;
  const openLesson = (c: any) =>
    nav(
      `learn/${c.id}/${c.last_lesson_id || c.lessons.find((l: any) => !l.completed)?.id || c.lessons[0]?.id}`,
    );
  const closeNavigation = () => mobileNavigation.current?.close();
  const activeNavigation = page === "teach" || page === "edit" ? "my" : page;
  const openProfile = () => {
    closeNavigation();
    setAccountSection("profile");
    setModal({ type: "profile" });
  };
  const sidebarContent = (
    <>
      <a className="brand" href="#home" onClick={closeNavigation}>
        <span className="brand-mark">
          <BookOpen size={25} />
        </span>
        <b>Cloud study platform</b>
      </a>
      <nav aria-label="Điều hướng học tập">
        {menu.map((group) => (
          <div className="learner-nav-group" key={group[0][0]}>
            {group.map(([key, label, Icon]) => (
              <a
                key={key}
                href={`#${key}`}
                onClick={closeNavigation}
                aria-current={activeNavigation === key ? "page" : undefined}
                className={`nav-item ${activeNavigation === key ? "selected" : ""}`}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
                {key === "my" && enrolled.length > 0 && (
                  <small>{enrolled.length}</small>
                )}
              </a>
            ))}
          </div>
        ))}
      </nav>
      {u && (
        <div className="sidebar-bottom">
          <button className="profile" type="button" onClick={openProfile}>
            <span className="avatar" aria-hidden="true">
              {firstName.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <b>{u.name.includes("@") ? firstName : u.name}</b>
              <small>Tài khoản</small>
            </span>
            <Settings size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
  if (loading || redirecting) {
    return (
      <main className="entry-loading">
        <p className="loading" role="status">
          <LoaderCircle className="spin" aria-hidden="true" />
          {redirecting ? "Đang mở khu quản trị…" : "Đang tải…"}
        </p>
      </main>
    );
  }
  return (
    <div className={u ? "app-shell" : "app-shell guest-shell"}>
      <button
    className="skip-content"
    type="button"
    onClick={() => main.current?.focus()}
  >
    Đến nội dung chính
  </button>
      {u && (
        <>
          <aside className="sidebar desktop-sidebar">{sidebarContent}</aside>
          <dialog
            className="sidebar mobile-sidebar"
            id="mobile-navigation"
            aria-label="Điều hướng"
            ref={mobileNavigation}
            onClose={() => setMobile(false)}
            onClick={(e) => {
              if (e.target !== e.currentTarget) return;
              const bounds = e.currentTarget.getBoundingClientRect();
              if (e.clientX < bounds.left || e.clientX > bounds.right) {
                closeNavigation();
              }
            }}
          >
            <button
              className="icon-btn mobile-sidebar-close"
              type="button"
              onClick={closeNavigation}
              aria-label="Đóng điều hướng"
            >
              <X size={20} />
            </button>
            {sidebarContent}
          </dialog>
        </>
      )}
      <div className="main-shell">
        <header className="topbar">
          {u && (
            <button
              className="icon-btn mobile-menu"
              type="button"
              onClick={() => {
                mobileNavigation.current?.showModal();
                setMobile(true);
              }}
              aria-label="Mở điều hướng"
              aria-controls="mobile-navigation"
              aria-expanded={mobile}
            >
              <Menu />
            </button>
          )}
          {u ? (
            <div className="breadcrumb">
              Học tập <ChevronRight size={14} aria-hidden="true" />
              <b>{heading[page] || "Trang học tập"}</b>
            </div>
          ) : (
            <a className="guest-brand" href="#home">
              <BookOpen size={23} aria-hidden="true" /> Cloud Study Platform
            </a>
          )}
          <form
            className="top-search"
            onSubmit={(e) => {
              e.preventDefault();
              nav("explore");
            }}
          >
            <input
              aria-label="Tìm khóa học"
              placeholder="Tìm khóa học"
              enterKeyHint="search"
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
            />
            <button
              className="icon-btn top-search-submit"
              type="submit"
              aria-label="Tìm kiếm"
            >
              <Search size={18} aria-hidden="true" />
            </button>
          </form>
          <NotificationBell user={u} />
          {u ? (
            <button
              className="btn secondary account-button"
              type="button"
              onClick={openProfile}
            >
              <Settings size={17} aria-hidden="true" /> Tài khoản
            </button>
          ) : (
            page !== "auth" && (
              <a className="btn secondary" href="#auth">
                Đăng nhập
              </a>
            )
          )}
        </header>
        <main ref={main} tabIndex={-1}>
          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Đóng thông báo">
                <X size={17} />
              </button>
            </div>
          )}
          {page === "home" && !u && (
            <>
              <section className="entry-hero">
                <h1>Học một kỹ năng mới</h1>
                <p>
                  Chọn khóa học, thực hành với bài kiểm tra và hỏi trợ lý AI về
                  tài liệu khi cần.
                </p>
                <a className="btn primary" href="#explore">
                  Khám phá khóa học <ArrowRight size={18} aria-hidden="true" />
                </a>
              </section>
              {publishedCourses.length > 0 && (
                <section className="section">
                  <div className="section-heading">
                    <h2>Khóa học</h2>
                    <a className="text-btn" href="#explore">
                      Xem tất cả <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  </div>
                  <div className="course-grid home-courses">
                    {publishedCourses.slice(0, 3).map((c) => (
                      <CourseCard key={c.id} c={c} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
          {page === "home" && u && (
            <>
              <div className="page-title-row">
                <h1>Trang học tập</h1>
              </div>
              <div className="dashboard-grid">
                <div className="dashboard-main">
                  <section className="entry-hero learner-entry">
                    {active[0] ? (
                      <>
                        <h2>{active[0].title}</h2>
                        <p>
                          {active[0].completed}/
                          {active[0].required_count ?? active[0].lesson_count}{" "}
                          bài bắt buộc đã hoàn thành
                        </p>
                        <div className="entry-progress">
                          <Progress value={pct(active[0])} />
                        </div>
                        <a
                          className="btn primary"
                          href={`#learn/${active[0].id}${active[0].last_lesson_id ? "/" + active[0].last_lesson_id : ""}`}
                        >
                          Tiếp tục học{" "}
                          <ArrowRight size={18} aria-hidden="true" />
                        </a>
                      </>
                    ) : (
                      <>
                        <h2>Tìm khóa học tiếp theo</h2>
                        <p>Xem nội dung trước khi tham gia khóa học.</p>
                        <a className="btn primary" href="#explore">
                          Khám phá khóa học{" "}
                          <ArrowRight size={18} aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </section>
                  <div className="stats-grid">
                    <div className="stat">
                      <span className="stat-icon mint">
                        <BookOpen />
                      </span>
                      <div>
                        <strong>
                          {active.length.toString().padStart(2, "0")}
                        </strong>
                        <p>Khóa đang học</p>
                      </div>
                    </div>
                    <div className="stat">
                      <span className="stat-icon peach">
                        <CheckCircle2 />
                      </span>
                      <div>
                        <strong>{completed.toString().padStart(2, "0")}</strong>
                        <p>Bài đã hoàn thành</p>
                      </div>
                    </div>
                    <div className="stat">
                      <span className="stat-icon lavender">
                        <Clock />
                      </span>
                      <div>
                        <strong>
                          {totalMinutes}
                          <small> phút</small>
                        </strong>
                        <p>Thời lượng bài đã học</p>
                      </div>
                    </div>
                  </div>
                  <section className="section">
                    <div className="section-heading">
                      <h2>Khóa học để khám phá</h2>
                      <button
                        className="text-btn"
                        onClick={() => nav("explore")}
                      >
                        Khám phá thêm <ArrowRight size={16} />
                      </button>
                    </div>
                    <div className="course-grid home-courses">
                      {publishedCourses.slice(0, 3).map((c) => (
                        <CourseCard key={c.id} c={c} />
                      ))}
                    </div>
                  </section>
                </div>
                <aside className="dashboard-aside">
                  <section className="goal-card">
                    <div className="section-heading">
                      <h3>Mục tiêu tuần này</h3>
                      <button
                        className="text-btn"
                        type="button"
                        onClick={openProfile}
                      >
                        <PenLine size={16} aria-hidden="true" /> Sửa mục tiêu
                      </button>
                    </div>
                    <div
                      className="goal-ring"
                      style={
                        {
                          "--value":
                            Math.min(100, (weekCount / (u?.goal || 5)) * 100) +
                            "%",
                        } as any
                      }
                    >
                      <div>
                        <Target size={23} />
                        <strong>
                          {weekCount}
                          <small> / {u?.goal || 5}</small>
                        </strong>
                        <span>bài học hoàn thành</span>
                      </div>
                    </div>
                    <p>
                      {weekCount >= (u?.goal || 5)
                        ? "Bạn đã đạt mục tiêu tuần này!"
                        : `Còn ${u.goal - weekCount} bài để đạt mục tiêu.`}
                    </p>
                    <div className="week-days">
                      {days.map((d, i) => (
                        <div key={i}>
                          <span>{d.label}</span>
                          <i
                            className={
                              d.count ? "done" : i === 6 ? "today" : ""
                            }
                          >
                            {d.count ? <Check size={13} /> : i === 6 ? "•" : ""}
                          </i>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="activity-card">
                    <div className="section-heading">
                      <h3>Nhịp học 7 ngày</h3>
                      <BarChart3 size={17} />
                    </div>
                    {u && days.some((day) => day.count > 0) ? (
                      <Suspense fallback={chartLoading}>
                        <StudyRhythmChart days={days} />
                      </Suspense>
                    ) : (
                      <div className="study-chart-empty">
                        Chưa có bài học hoàn thành trong 7 ngày qua.
                      </div>
                    )}
                  </section>
                </aside>
              </div>
            </>
          )}
              {page === "explore" && (
                <>
                  <div className="page-title-row">
                    <div>
                      <div className="eyebrow">TÒ MÒ LÀ ĐIỂM KHỞI ĐẦU</div>
                      <h1>Bạn muốn khám phá điều gì?</h1>
                      <p>
                        Những khóa học ngắn, thiết thực. Bắt đầu theo nhịp của bạn.
                      </p>
                    </div>
                  </div>
                  <div className="catalog-tools">
                    <div className="filter-tabs">
                      {["Tất cả", ...categoryNames].map((c) => (
                        <button
                          key={c}
                          className={filter === c ? "active" : ""}
                          type="button"
                          aria-pressed={filter === c}
                          onClick={() => {
                            setFilter(c);
                            setCatalogPage(1);
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <label className="select-filter">
                      <SlidersHorizontal size={16} />
                      <select
                        value={level}
                        onChange={(e) => {
                          setLevel(e.target.value);
                          setCatalogPage(1);
                        }}
                        aria-label="Cấp độ"
                      >
                        <option>Tất cả cấp độ</option>
                        <option>Nhập môn</option>
                        <option>Cơ bản</option>
                        <option>Trung cấp</option>
                      </select>
                    </label>
                  </div>
                  <div className="catalog-search">
                    <Search size={20} />
                    <input
                      placeholder="Tìm theo tên hoặc nội dung khóa học…"
                      value={search}
                      onChange={(e) => updateSearch(e.target.value)}
                      aria-label="Tìm trong thư viện"
                    />
                    {search && (
                      <button
                        className="icon-btn"
                        onClick={() => updateSearch("")}
                        aria-label="Xóa tìm kiếm"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                  <p className="result-count" role="status">
                    {catalogBusy
                      ? "Đang tìm khóa học…"
                      : !catalogError && catalog
                        ? `${catalog.total} khóa học`
                        : null}
                  </p>
                  {catalogError ? (
                    <Blank
                      title="Chưa tải được khóa học"
                      body={catalogError}
                      action={
                        <button
                          className="btn secondary"
                          type="button"
                          onClick={() => setCatalogRevision((value) => value + 1)}
                        >
                          Thử lại
                        </button>
                      }
                    />
                  ) : catalogBusy ? null : filtered.length ? (
                    <>
                      <div className="course-grid catalog-grid">
                        {filtered.map((c: any) => (
                          <CourseCard key={c.id} c={c} />
                        ))}
                      </div>
                      <Pagination
                        page={catalogPage}
                        total={catalog.total}
                        limit={12}
                        onChange={setCatalogPage}
                      />
                    </>
                  ) : (
                    <Blank
                      icon={<Search />}
                      title="Không tìm thấy khóa học"
                      body="Thử một từ khóa khác hoặc xóa bộ lọc."
                      action={
                        <button
                          className="btn secondary"
                          type="button"
                          onClick={() => {
                            updateSearch("");
                            setFilter("Tất cả");
                            setLevel("Tất cả cấp độ");
                          }}
                        >
                          Xóa bộ lọc
                        </button>
                      }
                    />
                  )}
                </>
              )}
              {page === "my" && (
                <>
                  <div className="page-title-row">
                    <div>
                      <div className="eyebrow">
                        MỖI BÀI HỌC LÀ MỘT BƯỚC TIẾN
                      </div>
                      <h1>Khóa học của tôi</h1>
                      <p>
                        {enrolled.length} khóa học đã tham gia ·{" "}
                        {enrolled.filter((c) => pct(c) === 100).length} khóa
                        hoàn thành
                      </p>
                    </div>
                    {u && (
                      <button
                        className="btn secondary"
                        onClick={() => nav("teach")}
                      >
                        <PenLine size={17} aria-hidden="true" /> Quản lý khóa học đã tạo
                      </button>
                    )}
                  </div>
                  {enrolled.length ? (
                    <div className="course-grid catalog-grid">
                      {enrolled.map((c) => (
                        <CourseCard key={c.id} c={c} mine />
                      ))}
                    </div>
                  ) : (
                    <Blank
                      title="Hành trình của bạn đang chờ"
                      body="Tham gia một khóa học để bắt đầu. Tiến độ được lưu sau mỗi bài bạn hoàn thành."
                      action={
                        u ? (
                          <button
                            className="btn primary"
                            onClick={() => nav("explore")}
                          >
                            Tìm khóa học đầu tiên <ArrowRight size={17} />
                          </button>
                        ) : (
                          signIn
                        )
                      }
                    />
                  )}
                </>
              )}
              {page === "notes" && (
                <>
                  <div className="page-title-row">
                    <div>
                      <div className="eyebrow">GIỮ LẠI NHỮNG ĐIỀU HỮU ÍCH</div>
                      <h1>Ghi chú học tập</h1>
                      <p>Những ý tưởng và điều bạn muốn nhớ, ở cùng một nơi.</p>
                    </div>
                  </div>
                  {state.notes.length ? (
                    <div className="notes-grid">
                      {state.notes.map((n) => (
                        <button
                          key={n.lesson_id}
                          className="note-card"
                          onClick={() =>
                            nav(`learn/${n.course_id}/${n.lesson_id}`)
                          }
                        >
                          <div>
                            <NotebookPen size={20} />
                            <small>{date(n.updated_at)}</small>
                          </div>
                          <span className="overline">{n.course_title}</span>
                          <h3>{n.title}</h3>
                          <p>{n.body}</p>
                          <span className="text-btn">
                            Mở bài học <ArrowUpRight size={16} />
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <Blank
                      icon={<NotebookPen />}
                      title="Một nơi cho những ý tưởng của bạn"
                      body="Mở một bài học và ghi lại điều bạn muốn nhớ. Ghi chú được lưu riêng cho tài khoản của bạn."
                      action={
                        <button
                          className="btn primary"
                          onClick={() => nav("my")}
                        >
                          Đến khóa học của tôi
                        </button>
                      }
                    />
                  )}
                </>
              )}
              {page === "results" && (
                <>
                  <div className="page-title-row">
                    <div>
                      <div className="eyebrow">HIỂU MÌNH ĐÃ ĐI ĐƯỢC BAO XA</div>
                      <h1>Kết quả luyện tập</h1>
                      <p>Xem lại từng lượt quiz và những điều cần ôn thêm.</p>
                    </div>
                  </div>
                  {state.history.length ? (
                    <>
                      <Suspense fallback={chartLoading}>
                        <QuizScoresChart
                          history={state.history}
                          courses={state.courses}
                        />
                      </Suspense>
                      <div className="panel table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Khóa học</th>
                              <th>Ngày làm</th>
                              <th>Kết quả</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {state.history.map((a) => (
                              <tr key={a.id}>
                                <td>
                                  <b>{a.title}</b>
                                </td>
                                <td>{date(a.submitted_at)}</td>
                                <td>
                                  <span
                                    className={`score-pill ${a.score >= 70 ? "good" : ""}`}
                                  >
                                    {a.score}/100
                                  </span>
                                </td>
                                <td>
                                  <button
                                    className="text-btn"
                                    onClick={() =>
                                      mutate(async () => {
                                        const a1 = await api(
                                          (a.kind === "named"
                                            ? "named-attempt/"
                                            : "attempts/") + a.id,
                                        );
                                        setAttempt(a1);
                                        setModal({ type: "result" });
                                      })
                                    }
                                  >
                                    Xem đáp án <ArrowUpRight size={15} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <Blank
                      icon={<BarChart3 />}
                      title="Luyện tập để hiểu sâu hơn"
                      body="Hoàn thành quiz trong một khóa học. Điểm và lời giải sẽ xuất hiện tại đây."
                      action={
                        <button
                          className="btn primary"
                          onClick={() => nav("my")}
                        >
                          Đến khóa học của tôi
                        </button>
                      }
                    />
                  )}
                </>
              )}
              {["course", "learn", "edit"].includes(page) &&
                (courseLoading ? (
                  <div className="loading" role="status">
                    <LoaderCircle className="spin" aria-hidden="true" /> Đang mở khóa học…
                  </div>
                ) : current ? (
                  <>
                    {page === "course" && (
                      <>
                        <button
                          className="back-link"
                          onClick={() =>
                            nav(current.can_manage && !current.enrolled ? "teach" : "explore")
                          }
                        >
                          <ArrowLeft size={16} />{" "}
                          {current.can_manage && !current.enrolled
                            ? "Về khóa học do tôi tạo"
                            : "Quay lại thư viện"}
                        </button>
                        <div className="course-detail-hero">
                          <div>
                            <div className="card-meta">
                              <span className={`tag ${current.color}`}>
                                {current.category}
                              </span>
                              <span>{current.level}</span>
                              {(current.status !== "PUBLISHED" ||
                                current.hidden ||
                                current.sale_pending_review) && (
                                <span className="tag neutral">
                                  {courseStatus(current)}
                                </span>
                              )}
                            </div>
                            <h1>{current.title}</h1>
                            <p>{current.description}</p>
                            <div className="detail-facts">
                              <span>
                                <BookOpen size={17} />
                                {current.lessons.length} bài học
                              </span>
                              <span>
                                <Clock size={17} />
                                {current.lessons.reduce(
                                  (n: number, l: any) => n + l.minutes,
                                  0,
                                )}{" "}
                                phút
                              </span>
                              <span>
                                <CheckCircle2 size={17} />
                                Quiz luyện tập
                              </span>
                              <span>
                                <Wallet size={17} />
                                {current.price_vnd > 0
                                  ? formatVnd(current.price_vnd) + " mô phỏng"
                                  : "Miễn phí"}
                              </span>
                            </div>
                            <div className="button-row">
                              {current.enrolled ? (
                                <button
                                  className="btn primary"
                                  disabled={
                                    !current.lessons.length || !!current.hidden
                                  }
                                  onClick={() => openLesson(current)}
                                >
                                  Tiếp tục học <Play size={16} />
                                </button>
                              ) : (
                                <CourseEnrollment
                                  key={current.id}
                                  course={current}
                                  user={u}
                                  onEnrolled={async (paid) => {
                                    await refresh();
                                    const c = await loadCurrent();
                                    setToast(
                                      paid
                                        ? "Đã mua khóa học. Bạn có thể bắt đầu học."
                                        : "Bạn đã tham gia khóa học.",
                                    );
                                    if (c.lessons.length) openLesson(c);
                                  }}
                                />
                              )}
                              {current.can_edit && (
                                <button
                                  className="btn secondary"
                                  onClick={() => nav("edit/" + current.id)}
                                >
                                  <PenLine size={16} /> Biên soạn
                                </button>
                              )}
                              {current.can_manage &&
                                !current.enrolled &&
                                current.lessons.length > 0 && (
                                  <button
                                    className="btn secondary"
                                    onClick={() => openLesson(current)}
                                  >
                                    <BookOpen size={16} /> Xem bài học
                                  </button>
                                )}
                              {current.can_manage &&
                                !current.can_edit &&
                                current.status === "PUBLISHED" && (
                                  <button
                                    className="btn secondary"
                                    onClick={() =>
                                      setModal({ type: "archive" })
                                    }
                                  >
                                    <Archive size={16} /> Lưu trữ
                                  </button>
                                )}
                            </div>
                            {(current.enrolled || current.owner_id === u?.id) &&
                              ["PUBLISHED", "ARCHIVED"].includes(
                                current.status,
                              ) &&
                              !current.hidden && (
                                <p className="course-community-link">
                                  <button
                                    className="text-btn"
                                    onClick={() =>
                                      nav("community/" + current.id)
                                    }
                                  >
                                    <MessageCircle size={16} /> Thảo luận cùng
                                    nhóm học <ArrowUpRight size={14} />
                                  </button>
                                </p>
                              )}
                            {current.hidden === 1 && (
                              <p className="muted">
                                Khóa học đang tạm ẩn bởi quản trị viên.
                              </p>
                            )}
                          </div>
                          <Art color={current.color} large />
                        </div>
                        <CourseReviewPanel
                          key={current.id}
                          course={current}
                          user={u}
                          onChanged={async (message) => {
                            await loadCurrent();
                            await refresh();
                            setToast(message);
                          }}
                        />
                        <div className="detail-grid">
                          <section className="panel">
                            <div className="panel-heading">
                              <h2>Nội dung khóa học</h2>
                              <span>{current.lessons.length} bài học</span>
                            </div>
                            {!current.enrolled && !current.can_manage && (
                              <p className="locked-lessons">
                                Tham gia khóa học để mở các bài bên dưới.
                              </p>
                            )}
                            {current.lessons.map((l: any, i: number) => {
                              const content = (
                                <>
                                  <span
                                    className={`lesson-number ${l.completed ? "done" : ""}`}
                                    aria-hidden="true"
                                  >
                                    {l.completed ? (
                                      <Check size={18} />
                                    ) : (
                                      String(i + 1).padStart(2, "0")
                                    )}
                                  </span>
                                  <div>
                                    <b>{l.title}</b>
                                    <small>
                                      {l.type === "VIDEO_LINK"
                                        ? "Video"
                                        : "Bài đọc"}{" "}
                                      · {l.minutes} phút ·{" "}
                                      {l.required ? "Bắt buộc" : "Tự chọn"}
                                    </small>
                                  </div>
                                </>
                              );
                              return current.enrolled || current.can_manage ? (
                                <a
                                  className="lesson-row"
                                  key={l.id}
                                  href={`#learn/${current.id}/${l.id}`}
                                >
                                  {content}
                                  <ChevronRight size={18} aria-hidden="true" />
                                </a>
                              ) : (
                                <div className="lesson-row" key={l.id}>
                                  {content}
                                </div>
                              );
                            })}
                            {current.quiz_count > 0 && (
                              <div className="quiz-row">
                                <span className="lesson-number">
                                  <Target size={20} aria-hidden="true" />
                                </span>
                                <div>
                                  <b>Bài kiểm tra cuối khóa</b>
                                  <small>
                                    {current.quiz_count} câu hỏi · Xem lời giải sau
                                    khi nộp
                                  </small>
                                </div>
                                {current.enrolled && (
                                  <button
                                    className="btn secondary"
                                    type="button"
                                    disabled={busy}
                                    onClick={startQuiz}
                                  >
                                    Làm bài kiểm tra
                                  </button>
                                )}
                              </div>
                            )}
                          </section>
                          <aside className="course-detail-aside">
                            {current.enrolled && (
                              <Suspense fallback={chartLoading}>
                                <CourseProgressCard lessons={current.lessons} />
                              </Suspense>
                            )}
                            <section className="panel detail-tip">
                              <Lightbulb size={27} />
                              <h3>Học một chút, nhớ một chút</h3>
                              <p>
                                Đọc bài, ghi lại ý chính bằng lời của bạn, rồi
                                thử quiz để biết mình đã hiểu đến đâu.
                              </p>
                              <hr />
                              <p>
                                <Check size={16} /> Học theo thời gian của bạn
                              </p>
                              <p>
                                <Check size={16} /> Lưu tiến độ và ghi chú riêng
                              </p>
                              <p>
                                <Check size={16} /> Làm lại quiz để luyện tập
                              </p>
                            </section>
                          </aside>
                        </div>
                        {u && (
                          <CourseQuizzes course={current} onChanged={refresh} />
                        )}
                      </>
                    )}
                    {page === "learn" &&
                      (() => {
                        const l = lesson;
                        if (!l)
                          return (
                            <Blank
                              title="Chưa có bài học"
                              body="Người tạo khóa học đang chuẩn bị nội dung."
                            />
                          );
                        if (typeof l.content !== "string")
                          return (
                            <Blank
                              title="Tham gia để bắt đầu"
                              body="Tham gia khóa học để đọc bài và lưu tiến độ."
                              action={
                                <button
                                  className="btn primary"
                                  onClick={() => nav("course/" + id)}
                                >
                                  Xem khóa học
                                </button>
                              }
                            />
                          );
                        const position = current.lessons.findIndex(
                          (item: any) => item.id === l.id,
                        );
                        const previous = current.lessons[position - 1];
                        const next = current.lessons[position + 1];
                        return (
                          <>
                            <button
                              className="back-link"
                              onClick={() => nav("course/" + id)}
                            >
                              <ArrowLeft size={16} />
                              {current.title}
                            </button>
                            <div className="lesson-tools">
                              <label className="lesson-picker">
                                Chuyển bài học
                                <select
                                  value={l.id}
                                  onChange={(event) =>
                                    nav(`learn/${id}/${event.target.value}`)
                                  }
                                >
                                  {current.lessons.map((item: any) => (
                                    <option key={item.id} value={item.id}>
                                      {item.position}. {item.title}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <button
                                className="btn secondary"
                                type="button"
                                onClick={() => {
                                  document
                                    .getElementById("lesson-tutor-heading")
                                    ?.focus();
                                }}
                              >
                                <MessageCircle size={17} aria-hidden="true" /> Hỏi
                                về bài học
                              </button>
                            </div>
                            <div className="learning-layout">
                              <article className="lesson-paper">
                                <div className="eyebrow">
                                  BÀI {l.position} / {current.lessons.length}{" "}
                                  <span>•</span> {l.minutes} PHÚT ĐỌC
                                </div>
                                <h1>{l.title}</h1>
                                <div className="lesson-divider" />
                                {l.type === "VIDEO_LINK" && l.video_url && (
                                  <VideoLesson key={l.id} url={l.video_url} />
                                )}
                                <p className="mandatory-note">
                                  {l.required
                                    ? "Bài bắt buộc — được tính vào tiến độ khóa học."
                                    : "Bài tự chọn — bổ sung kiến thức, không tính vào điều kiện hoàn thành."}
                                </p>
                                {l.content
                                  .split("\n\n")
                                  .map((p: string, i: number) => {
                                    const lines = p.split("\n");
                                    return (
                                      <section className="reading-section" key={i}>
                                        {lines.length > 1 ? (
                                          <>
                                            <h2>{lines[0]}</h2>
                                            {lines
                                              .slice(1)
                                              .map((line: string, n: number) => (
                                                <p key={n}>{line}</p>
                                              ))}
                                          </>
                                        ) : (
                                          <p>{p}</p>
                                        )}
                                      </section>
                                    );
                                  })}
                                {l.materials.length > 0 && (
                                  <div className="materials">
                                    <h3>Tài liệu đi kèm</h3>
                                    {l.materials.map((f: any) => (
                                      <a
                                        key={f.id}
                                        href={"/api/files/" + f.id}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        <FileText size={18} />
                                        <span>
                                          {f.name}
                                          <small>
                                            {Math.round(f.size / 1024)} KB
                                          </small>
                                        </span>
                                        <Download size={18} />
                                      </a>
                                    ))}
                                  </div>
                                )}
                                <div className="lesson-complete">
                                  <div>
                                    <CheckCircle2 size={23} aria-hidden="true" />
                                    <b>
                                      {l.completed
                                        ? "Đã hoàn thành"
                                        : "Tiến độ bài học"}
                                    </b>
                                  </div>
                                  {current.enrolled && !l.completed && (
                                    <button
                                      className="btn primary"
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        mutate(async () => {
                                          await api("complete", {
                                            lesson_id: l.id,
                                          });
                                          await refresh();
                                          await loadCurrent();
                                          setToast("Đã lưu tiến độ học tập.");
                                        })
                                      }
                                    >
                                      Đánh dấu đã học{" "}
                                      <Check size={16} aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                                {(previous || next) && (
                                  <nav
                                    className="lesson-pagination"
                                    aria-label="Chuyển bài học"
                                  >
                                    {previous && (
                                      <a
                                        className="btn secondary"
                                        href={`#learn/${id}/${previous.id}`}
                                      >
                                        <ArrowLeft size={16} aria-hidden="true" />{" "}
                                        Bài trước
                                      </a>
                                    )}
                                    {next && (
                                      <a
                                        className="btn secondary"
                                        href={`#learn/${id}/${next.id}`}
                                      >
                                        Bài tiếp theo{" "}
                                        <ArrowRight size={16} aria-hidden="true" />
                                      </a>
                                    )}
                                  </nav>
                                )}
                                <section className="notes-editor">
                                  <h3>
                                    <NotebookPen size={19} /> Ghi chú của bạn
                                  </h3>
                                  <textarea
                                    aria-label="Nội dung ghi chú"
                                    placeholder="Điều quan trọng nhất bạn vừa học được là gì?"
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    maxLength={5000}
                                  />
                                  <div>
                                    <span>Chỉ bạn có thể xem ghi chú này.</span>
                                    <button
                                      className="btn secondary"
                                      disabled={busy}
                                      onClick={() =>
                                        mutate(async () => {
                                          await api("notes", {
                                            lesson_id: l.id,
                                            body: note,
                                          });
                                          await refresh();
                                          await loadCurrent();
                                          setToast("Đã lưu ghi chú.");
                                        })
                                      }
                                    >
                                      <Save size={15} /> Lưu ghi chú
                                    </button>
                                  </div>
                                </section>
                              </article>
                              <aside className="lesson-sidebar panel">
                                <div className="panel-heading">
                                  <h3>Hành trình khóa học</h3>
                                </div>
                                <div className="lesson-progress">
                                  <Progress
                                    value={Math.round(
                                      (current.lessons.filter(
                                        (x: any) => x.required && x.completed,
                                      ).length /
                                        Math.max(
                                          1,
                                          current.lessons.filter(
                                            (x: any) => x.required,
                                          ).length,
                                        )) *
                                        100,
                                    )}
                                  />
                                  <small>
                                    {
                                      current.lessons.filter(
                                        (x: any) => x.required && x.completed,
                                      ).length
                                    }
                                    /
                                    {
                                      current.lessons.filter((x: any) => x.required)
                                        .length
                                    }{" "}
                                    bài bắt buộc hoàn thành
                                  </small>
                                </div>
                                {current.lessons.map((x: any) => (
                                  <button
                                    key={x.id}
                                    className={`toc-row ${x.id === l.id ? "active" : ""}`}
                                    aria-current={
                                      x.id === l.id ? "page" : undefined
                                    }
                                    onClick={() => nav(`learn/${id}/${x.id}`)}
                                  >
                                    <span>
                                      {x.completed ? (
                                        <CheckCircle2 size={18} />
                                      ) : (
                                        <span className="toc-dot">
                                          {x.position}
                                        </span>
                                      )}
                                    </span>
                                    <b>{x.title}</b>
                                  </button>
                                ))}
                                {current.enrolled && current.quiz_count > 0 && (
                                  <div className="quiz-invite">
                                    <h3>Bài kiểm tra cuối khóa</h3>
                                    <p>{current.quiz_count} câu hỏi</p>
                                    <button
                                      className="btn primary"
                                      type="button"
                                      disabled={busy}
                                      onClick={startQuiz}
                                    >
                                      Làm bài kiểm tra{" "}
                                      <ArrowRight size={16} aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </aside>
                            </div>
                            <CourseQuizzes course={current} onChanged={refresh} />
                            <MaterialSearch course={current} />
                            <LabWorkspace course={current} />
                          </>
                        );
                      })()}
                    {page === "edit" && !current.can_edit && (
                      <Blank
                        title="Khóa học đang ở chế độ xem"
                        body={
                          current.status === "PENDING_REVIEW"
                            ? "Bạn có thể xem nội dung hoặc rút yêu cầu duyệt từ trang khóa học."
                            : "Quản trị viên có thể chỉnh sửa bản đã duyệt."
                        }
                        action={
                          <button
                            className="btn primary"
                            onClick={() => nav("course/" + id)}
                          >
                            Xem khóa học
                          </button>
                        }
                      />
                    )}
                    {page === "edit" && current.can_edit && (
                      <>
                        <div className="page-title-row">
                          <div>
                            <div className="eyebrow">BIÊN SOẠN KHÓA HỌC</div>
                            <h1>{current.title}</h1>
                            <p>
                              {current.status === "DRAFT"
                                ? "Bản nháp · Thêm bài bắt buộc, quiz và đặt giá trước khi gửi duyệt."
                                : "Đã xuất bản · Có thể sửa nội dung, giữ nguyên cấu trúc bài học."}
                            </p>
                          </div>
                          <div className="button-row">
                            <button
                              className="btn secondary"
                              onClick={() =>
                                setModal({ type: "course", value: current })
                              }
                            >
                              <PenLine size={16} /> Thông tin
                            </button>
                            {current.status === "DRAFT" && (
                              <button
                                className="btn primary"
                                disabled={busy}
                                onClick={() =>
                                  mutate(async () => {
                                    await api("course-status", {
                                      course_id: id,
                                      status: "PENDING_REVIEW",
                                      version: current.version,
                                    });
                                    await refresh();
                                    setToast("Đã gửi khóa học cho quản trị viên duyệt.");
                                    nav("course/" + id);
                                  })
                                }
                              >
                                Gửi duyệt{" "}
                                <ArrowUpRight size={16} />
                              </button>
                            )}
                            {current.status === "PUBLISHED" && (
                              <button
                                className="btn secondary"
                                onClick={() => setModal({ type: "archive" })}
                              >
                                <Archive size={16} /> Lưu trữ
                              </button>
                            )}
                          </div>
                        </div>
                        <CourseReviewPanel
                          key={current.id}
                          course={current}
                          user={u}
                          onChanged={async (message) => {
                            await loadCurrent();
                            await refresh();
                            setToast(message);
                          }}
                        />
                        <div className="editor-grid">
                          <section className="panel">
                            <div className="panel-heading">
                              <h2>Bài học ({current.lessons.length})</h2>
                              {current.status === "DRAFT" && current.lessons.length > 0 && (
                                <button
                                  className="btn secondary"
                                  onClick={() => setModal({ type: "lesson" })}
                                >
                                  <Plus size={17} /> Thêm bài học
                                </button>
                              )}
                            </div>
                            {current.lessons.length ? (
                              current.lessons.map((l: any) => (
                                <div className="editor-lesson" key={l.id}>
                                  <div className="lesson-row">
                                    <span className="lesson-number">
                                      {l.position}
                                    </span>
                                    <div>
                                      <b>{l.title}</b>
                                      <small>
                                        {l.minutes} phút · {l.materials.length}{" "}
                                        tài liệu
                                      </small>
                                    </div>
                                    <button
                                      className="icon-btn"
                                      aria-label={"Sửa " + l.title}
                                      onClick={() =>
                                        setModal({ type: "lesson", value: l })
                                      }
                                    >
                                      <PenLine size={17} />
                                    </button>
                                  </div>
                                  <div className="editor-files">
                                    {l.materials.map((f: any) => (
                                      <div key={f.id}>
                                        <a
                                          href={"/api/files/" + f.id}
                                          target="_blank"
                                          rel="noreferrer"
                                        >
                                          <FileText size={15} />
                                          {f.name}
                                        </a>
                                        <button
                                          className="icon-btn"
                                          aria-label={"Gỡ " + f.name}
                                          onClick={() =>
                                            setModal({
                                              type: "removefile",
                                              value: f,
                                            })
                                          }
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    ))}
                                    <label
                                      className={`upload-btn ${busy ? "disabled" : ""}`}
                                    >
                                      <Upload size={15} /> Thêm PDF / ảnh
                                      <input
                                        type="file"
                                        accept=".pdf,.png,.jpg,.jpeg"
                                        disabled={busy}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (!f) return;
                                          mutate(async () => {
                                            const form = new FormData();
                                            form.set("lesson_id", l.id);
                                            form.set("file", f);
                                            const r = await uploadFile(
                                              "/api/upload",
                                              {
                                                method: "POST",
                                                headers: { "X-Mo-Hoc": "1" },
                                                body: form,
                                              },
                                            );
                                            const j: any = await r.json();
                                            if (!r.ok) throw new Error(j.error);
                                            await loadCurrent();
                                            setToast("Đã tải học liệu lên.");
                                          });
                                          e.target.value = "";
                                        }}
                                      />
                                    </label>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <Blank
                                title="Thêm bài học đầu tiên"
                                body="Bài học cần tiêu đề, nội dung và thời lượng đọc."
                                action={
                                  <button
                                    className="btn primary"
                                    onClick={() => setModal({ type: "lesson" })}
                                  >
                                    <Plus size={17} /> Thêm bài học
                                  </button>
                                }
                              />
                            )}
                          </section>
                          <aside className="panel quiz-editor-card">
                            <Target size={30} />
                            <h2>Quiz cuối khóa</h2>
                            <p>
                              {current.quiz_count} câu hỏi. Lượt làm bài đã tạo
                              luôn giữ nguyên phiên bản đề của nó.
                            </p>
                            <button
                              className="btn secondary"
                              onClick={() =>
                                setModal({
                                  type: "quiz-edit",
                                  questions: current.quiz || [],
                                })
                              }
                            >
                              <PenLine size={16} /> Biên soạn câu hỏi
                            </button>
                            <hr />
                            <h3>Trước khi xuất bản</h3>
                            <p>
                              <CheckCircle2 size={16} /> Tối thiểu một bài học
                            </p>
                            <p>
                              <CheckCircle2 size={16} /> Ít nhất một câu quiz
                              hợp lệ
                            </p>
                            <p>
                              <CheckCircle2 size={16} /> Nội dung đã được kiểm
                              tra
                            </p>
                          </aside>
                        </div>
                        <CoursePrice
                          course={current}
                          onChanged={async () => {
                            await loadCurrent();
                            await refresh();
                          }}
                        />
                        <DraftTools
                          course={current}
                          onChanged={async () => {
                            await loadCurrent();
                            await refresh();
                          }}
                          onDeleted={() => {
                            refresh();
                            nav("teach");
                          }}
                        />
                        <QuestionBank
                          course={current}
                          onChanged={loadCurrent}
                        />
                        <CourseQuizzes
                          course={current}
                          onChanged={async () => {
                            await loadCurrent();
                            await refresh();
                          }}
                        />
                        <LabWorkspace course={current} />
                        <FileBin
                          courseId={current.id}
                          onChanged={loadCurrent}
                        />
                      </>
                    )}
                  </>
                ) : !error ? (
                  <Blank
                    title="Không thể mở khóa học"
                    body="Vui lòng thử lại từ thư viện."
                  />
                ) : !u ? (
                  <div className="signin-prompt">{signIn}</div>
                ) : null)}
              {page === "teach" &&
                (u ? (
                  <>
                    <div className="page-title-row">
                      <div>
                        <div className="eyebrow">CHIA SẺ ĐIỀU BẠN BIẾT</div>
                        <h1>Khóa học do tôi tạo</h1>
                        <p>
                          Tạo khóa học miễn phí hoặc trả phí và theo dõi trạng
                          thái duyệt.
                        </p>
                      </div>
                      <button
                        className="btn primary"
                        onClick={() => setModal({ type: "course" })}
                      >
                        <Plus size={17} /> Tạo khóa học
                      </button>
                    </div>
                    <div className="panel table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Khóa học</th>
                            <th>Trạng thái</th>
                            <th>Giá</th>
                            <th>Bài học</th>
                            <th>Người tham gia</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {state.courses
                            .filter((c) => c.owner_id === u.id)
                            .map((c) => (
                              <tr key={c.id}>
                                <td>
                                  <div className="table-course">
                                    <span
                                      className={`small-course-icon ${c.color}`}
                                    >
                                      <Icon color={c.color} />
                                    </span>
                                    <div>
                                      <b>{c.title}</b>
                                      <small>{c.category}</small>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`status-tag ${c.status === "PUBLISHED" && !c.sale_pending_review && !c.hidden ? "live" : ""}`}
                                  >
                                    {courseStatus(c)}
                                  </span>
                                </td>
                                <td>
                                  {c.price_vnd > 0
                                    ? formatVnd(c.price_vnd)
                                    : "Miễn phí"}
                                </td>
                                <td>{c.lesson_count}</td>
                                <td>
                                  <button
                                    className="text-btn"
                                    onClick={() => nav("report/" + c.id)}
                                  >
                                    {c.students} học viên ↗
                                  </button>
                                </td>
                                <td>
                                  <button
                                    className="text-btn"
                                    onClick={() =>
                                      nav(
                                        (c.can_edit ? "edit/" : "course/") +
                                          c.id,
                                      )
                                    }
                                  >
                                    {c.can_edit ? (
                                      <>
                                        Biên soạn <PenLine size={15} />
                                      </>
                                    ) : (
                                      <>
                                        Xem khóa <ArrowUpRight size={15} />
                                      </>
                                    )}
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <Blank
                    title="Tạo khóa học của bạn"
                    body="Đăng nhập để biên soạn khóa học và gửi duyệt."
                    action={signIn}
                  />
                ))}
              {page === "report" && <CourseReport courseId={id} />}
              {page === "auth" && (
                <AuthPage
                  key={id === "verify" || id === "reset" ? id : "auth"}
                  onDone={async () => {
                    const session = await refresh();
                    if (session.user?.role !== "ADMIN") nav("home");
                  }}
                />
              )}
              {page === "messages" && (
                <MessagesPage
                  user={u}
                  courses={state.courses}
                  conversationId={id}
                  onChanged={refresh}
                />
              )}
              {page === "certificates" && (
                <CertificatesPage user={u} courses={state.courses} />
              )}
              {(page === "wallet" || page === "activity") && (
                <MarketLog
                  key={page + ":" + (u?.id || "guest")}
                  mode={page}
                  user={u}
                />
              )}
              {page === "verify" && <CertificateVerify id={id} />}
              {page === "mentors" && (
                <MentorHub key={u?.id || "guest"} user={u} />
              )}
              {page === "planner" && (
                <StudyPlanner key={u?.id || "guest"} user={u} />
              )}
              {page === "community" && (
                <CommunityWorkspace
                  key={u?.id || "guest"}
                  user={u}
                  courseId={id}
                  postId={lessonId}
                />
              )}
              {!heading[page] && (
                <Blank
                  title="Không tìm thấy trang"
                  body="Kiểm tra lại đường dẫn hoặc quay về trang tổng quan."
                  action={
                    <a className="btn primary" href="#home">
                      Về tổng quan
                    </a>
                  }
                />
              )}
          <footer className="footer">
            <span>
              <BookOpen size={14} /> Cloud study platform
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {toast}
        </div>
      )}
      {modal && (
        <Modal
          title={
            modal.type === "profile"
              ? "Tài khoản"
              : modal.type === "course"
                ? modal.value
                  ? "Thông tin khóa học"
                  : "Tạo khóa học mới"
                : modal.type === "lesson"
                  ? modal.value
                    ? "Chỉnh sửa bài học"
                    : "Thêm bài học"
                  : modal.type === "quiz-edit"
                    ? "Biên soạn quiz"
                    : modal.type === "quiz"
                      ? "Thử sức với quiz"
                      : modal.type === "result"
                        ? "Kết quả luyện tập"
                        : modal.type === "submit-quiz"
                          ? "Xác nhận nộp bài"
                          : modal.type === "archive"
                            ? "Lưu trữ khóa học"
                            : modal.type === "removefile"
                              ? "Gỡ tài liệu"
                              : "Lưu hành trình của bạn"
          }
          onClose={() => setModal(null)}
          wide={["course", "lesson", "quiz-edit"].includes(modal.type)}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {modal.type === "signin" && (
            <>
              <p className="muted">
                Đăng nhập để tham gia khóa học, lưu tiến độ và đặt mục tiêu học của riêng
                bạn.
              </p>
              <div className="modal-actions">{signIn}</div>
            </>
          )}
          {modal.type === "profile" && (
            <div
              className="account-sections"
              role="group"
              aria-label="Cài đặt tài khoản"
            >
              <button
                className="btn secondary"
                type="button"
                aria-pressed={accountSection === "profile"}
                onClick={() => setAccountSection("profile")}
              >
                Hồ sơ và mục tiêu
              </button>
              <button
                className="btn secondary"
                type="button"
                aria-pressed={accountSection === "security"}
                onClick={() => setAccountSection("security")}
              >
                Bảo mật
              </button>
            </div>
          )}
          {modal.type === "profile" && (
            <form
              hidden={accountSection !== "profile"}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                mutate(async () => {
                  await api("profile", {
                    name: f.get("name"),
                    bio: f.get("bio"),
                    goal: Number(f.get("goal")),
                  });
                  await refresh();
                  setModal(null);
                  setToast("Đã cập nhật hồ sơ và mục tiêu.");
                });
              }}
            >
              <label>
                Tên hiển thị
                <input
                  name="name"
                  defaultValue={u.name}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Giới thiệu bản thân
                <textarea
                  name="bio"
                  defaultValue={u.bio || ""}
                  maxLength={500}
                  placeholder="Bạn đang học gì và muốn đạt được điều gì?"
                />
              </label>
              <label>
                Mục tiêu bài học mỗi tuần
                <input
                  type="number"
                  min={1}
                  max={30}
                  name="goal"
                  defaultValue={u.goal}
                  required
                />
              </label>
              <p className="form-help">
                Chọn một nhịp học vừa sức, từ 1 đến 30 bài mỗi tuần.
              </p>
              <div className="modal-actions">
                <button className="btn primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          )}
          {modal.type === "profile" && accountSection === "security" && (
            <>
              <EmailVerificationStatus user={u} />
              <PasswordSettings
                user={u}
                onChanged={async () => {
                  setModal(null);
                  await refresh();
                  nav("auth");
                }}
              />
            </>
          )}
          {modal.type === "profile" && (
            <div className="account-signout">
              <button
                type="button"
                className="btn secondary"
                onClick={() =>
                  mutate(async () => {
                    await api("auth-logout", {});
                    setModal(null);
                    await refresh();
                    nav("home");
                  })
                }
              >
                <LogOut size={16} /> Đăng xuất
              </button>
            </div>
          )}
          {modal.type === "course" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                mutate(async () => {
                  const c = await api("course-save", {
                    ...f,
                    id: modal.value?.id,
                    version: modal.value?.version,
                  });
                  await refresh();
                  if (id === c.id) await loadCurrent();
                  setModal(null);
                  nav("edit/" + c.id);
                  setToast("Đã lưu thông tin khóa học.");
                });
              }}
            >
              <div className="authoring-columns">
                <fieldset className="authoring-details">
                  <legend>Thông tin chung</legend>
                  <label>
                    Tên khóa học
                    <input
                      name="title"
                      defaultValue={modal.value?.title}
                      required
                      minLength={3}
                      maxLength={150}
                      placeholder="Ví dụ: Python cho người mới bắt đầu"
                    />
                  </label>
                  <label>
                    Danh mục
                    <select
                      name="category"
                      defaultValue={modal.value?.category || "Công nghệ"}
                    >
                      {Array.from(
                        new Set([
                          ...activeCategoryNames,
                          ...(modal.value?.category
                            ? [modal.value.category]
                            : []),
                        ]),
                      ).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cấp độ
                    <select
                      name="level"
                      defaultValue={modal.value?.level || "Nhập môn"}
                    >
                      <option>Nhập môn</option>
                      <option>Cơ bản</option>
                      <option>Trung cấp</option>
                    </select>
                  </label>
                </fieldset>
                <div className="authoring-content">
                  <label>
                    Mô tả
                    <textarea
                      name="description"
                      defaultValue={modal.value?.description}
                      required
                      minLength={10}
                      maxLength={2000}
                      placeholder="Người học sẽ làm được điều gì sau khóa học?"
                    />
                  </label>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setModal(null)}
                >
                  Hủy
                </button>
                <button className="btn primary" disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu khóa học"}
                </button>
              </div>
            </form>
          )}
          {modal.type === "lesson" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                mutate(async () => {
                  await api("lesson-save", {
                    ...f,
                    minutes: Number(f.minutes),
                    course_id: id,
                    id: modal.value?.id,
                    version: modal.value?.version,
                    required: String(f.required ?? modal.value?.required ?? 1) === "1",
                  });
                  await loadCurrent();
                  await refresh();
                  setModal(null);
                  setToast("Đã lưu bài học.");
                });
              }}
            >
              <LessonFields lesson={modal.value} draft={current.status === "DRAFT"} />
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setModal(null)}
                >
                  Hủy
                </button>
                <button className="btn primary" disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu bài học"}
                </button>
              </div>
            </form>
          )}
          {modal.type === "quiz-edit" && (
            <QuizEditor
              courseId={id}
              lessons={current.lessons}
              initial={modal.questions}
              busy={busy}
              onSave={(questions) =>
                mutate(async () => {
                  await api("quiz-save", {
                    course_id: id,
                    questions,
                    version: current.version,
                  });
                  await loadCurrent();
                  setModal(null);
                  setToast("Đã lưu quiz.");
                })
              }
            />
          )}
          {modal.type === "quiz" &&
            attempt &&
            (attempt.status === "SUBMITTED" ? (
              <Result
                a={attempt}
                onLesson={(v: string) => {
                  setModal(null);
                  nav(v);
                }}
              />
            ) : (
              <>
                <p className="muted">
                  Chọn một đáp án cho mỗi câu. Bạn có thể luyện tập lại sau khi
                  xem lời giải.
                </p>
                <p className="sr-only" role="status">
                  {busy ? "Đang lưu bài làm…" : `Đã trả lời ${Object.keys(answers).length} trên ${attempt.questions.length} câu.`}
                </p>
                {attempt.questions.map((q: any, i: number) => (
                  <fieldset className="question" key={q.id}>
                    <legend>
                      <span>Câu {i + 1}</span>
                      {q.prompt}
                    </legend>
                    {q.options.map((o: string, n: number) => (
                      <label
                        className={`answer-option ${answers[q.id] === n ? "chosen" : ""}`}
                        key={n}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === n}
                          disabled={busy}
                          onChange={() =>
                            mutate(async () => {
                              const next = { ...answers, [q.id]: n };
                              const saved = await api("quiz-answers", {
                                attempt_id: attempt.id,
                                answers: next,
                                version: attempt.version,
                              });
                              setAnswers(saved.answers);
                              setAttempt(saved);
                            })
                          }
                        />
                        <span>{String.fromCharCode(65 + n)}</span>
                        {o}
                      </label>
                    ))}
                    {answers[q.id] !== undefined && (
                      <button
                        className="clear-choice"
                        disabled={busy}
                        onClick={() =>
                          mutate(async () => {
                            const next = { ...answers };
                            delete next[q.id];
                            const saved = await api("quiz-answers", {
                              attempt_id: attempt.id,
                              answers: next,
                              version: attempt.version,
                            });
                            setAnswers(saved.answers);
                            setAttempt(saved);
                          })
                        }
                      >
                        Bỏ chọn câu này
                      </button>
                    )}
                  </fieldset>
                ))}
                <div className="modal-actions">
                  <span className="muted">
                    {busy
                      ? "Đang lưu bài làm…"
                      : `Đã trả lời ${Object.keys(answers).length}/${attempt.questions.length} câu`}
                  </span>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      Object.keys(answers).length < attempt.questions.length
                        ? setModal({ type: "submit-quiz" })
                        : saveSubmission()
                    }
                  >
                    Nộp bài <Check size={17} />
                  </button>
                </div>
              </>
            ))}
          {modal.type === "result" && attempt && (
            <Result
              a={attempt}
              onLesson={(v: string) => {
                setModal(null);
                nav(v);
              }}
            />
          )}
          {modal.type === "submit-quiz" && (
            <>
              <p>
                Còn {attempt.questions.length - Object.keys(answers).length} câu
                chưa chọn đáp án. Những câu này được tính 0 điểm. Bạn vẫn muốn
                nộp?
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setModal({ type: "quiz" })}
                >
                  Quay lại làm bài
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={saveSubmission}
                >
                  Nộp bài
                </button>
              </div>
            </>
          )}
          {modal.type === "archive" && (
            <>
              <p>
                Khóa sẽ ngừng nhận học viên mới. Người đã tham gia vẫn có thể học
                tiếp và xem lịch sử.
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setModal(null)}
                >
                  Hủy
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    mutate(async () => {
                      await api("course-status", {
                        course_id: id,
                        status: "ARCHIVED",
                        version: current.version,
                      });
                      await loadCurrent();
                      await refresh();
                      setModal(null);
                      setToast("Đã lưu trữ khóa học.");
                    })
                  }
                >
                  Xác nhận lưu trữ
                </button>
              </div>
            </>
          )}
          {modal.type === "removefile" && (
            <>
              <p>
                Gỡ “{modal.value.name}” khỏi bài học? Người học sẽ không tải
                được tệp này sau khi gỡ. Bạn có thể khôi phục trong 7 ngày tại
                mục Tài liệu đã gỡ.
              </p>
              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={() => setModal(null)}
                >
                  Hủy
                </button>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() =>
                    mutate(async () => {
                      await api("file-delete", {
                        id: modal.value.id,
                        version: modal.value.version,
                      });
                      await loadCurrent();
                      setModal(null);
                      setToast("Đã gỡ tài liệu.");
                    })
                  }
                >
                  Gỡ tài liệu
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
