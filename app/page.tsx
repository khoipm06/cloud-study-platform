"use client";
import { uploadFile } from "./direct-upload";
import { AuthPage, PasswordSettings, LocalAccountReview } from "./auth-client";
import { EmailVerificationStatus } from "./email-client";
import {
  CertificatesPage,
  CertificateVerify,
  CertificateAdmin,
} from "./commerce-client";
import {
  CourseEnrollment,
  CoursePrice,
  CourseReviewPanel,
  MarketLog,
  ReviewQueue,
  courseStatus,
  formatVnd,
} from "./marketplace-client";
import { MessagesPage, FileReview } from "./social-client";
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
  Flame,
  Plus,
  X,
  Menu,
  SlidersHorizontal,
  PenLine,
  ShieldCheck,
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
  Eye,
  EyeOff,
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
  CategoryManager,
  DraftTools,
  FileBin,
  CourseReport,
  QuestionBank,
  BankPicker,
  VideoLesson,
  Pagination,
  AuditHistory,
  Maintenance,
} from "./features-client";
import { LabWorkspace } from "./lab-client";
import { Result, QuizEditor } from "./quiz-client";
import {
  AccountManager,
  MentorHub,
  CourseQuizzes,
  OperationsPanel,
  MaterialSearch,
} from "./advanced-client";
import {
  StudyPlanner,
  CommunityWorkspace,
  NotificationBell,
  CommunityModeration,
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
async function api(path: string, body?: any) {
  const r = await fetch("/api/" + path, {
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
    <button className="course-card" onClick={() => nav(`course/${c.id}`)}>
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
    </button>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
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
          "button:not(:disabled),input,textarea,select,a[href]",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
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
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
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
    [admin, setAdmin] = useState<any>(null),
    [note, setNote] = useState(""),
    [catalogPage, setCatalogPage] = useState(1),
    [catalog, setCatalog] = useState<any>(null),
    [catalogBusy, setCatalogBusy] = useState(false);
  const [page, id, lessonId] = route.split("/");
  const u = state.user;
  const enrolled = state.courses.filter((c) => c.enrolled);
  const active = enrolled.filter((c) => pct(c) < 100 && !c.hidden);
  const completed = state.activity.length;
  const totalMinutes = state.activity.reduce((n, x) => n + x.minutes, 0);
  const refresh = async () => {
    try {
      const s = await api("state");
      setState(s);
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
      setMobile(false);
      setError("");
      setAttempt(null);
      setModal(null);
      window.scrollTo({ top: 0 });
    };
    fn();
    window.addEventListener("hashchange", fn);
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!["course", "learn", "edit"].includes(page) || !id) return;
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
  }, [page, id, u?.id]);
  useEffect(() => {
    if (page === "admin" && u?.role === "ADMIN")
      api("admin")
        .then(setAdmin)
        .catch((e) => setError(e.message));
  }, [page, u?.id]);
  useEffect(() => {
    if (current && page === "learn")
      setNote(
        (
          current.lessons.find((l: any) => l.id === lessonId) ||
          current.lessons[0]
        )?.note || "",
      );
  }, [current, lessonId, page]);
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
    setCatalogPage(1);
  }, [search, filter, level]);
  useEffect(() => {
    if (page !== "explore") return;
    let live = true;
    setCatalogBusy(true);
    const params = new URLSearchParams({
      page: String(catalogPage),
      limit: "12",
      q: search,
      category: filter === "Tất cả" ? "" : filter,
      level: level === "Tất cả cấp độ" ? "" : level,
    });
    api("catalog?" + params)
      .then((c) => {
        if (live) setCatalog(c);
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setCatalogBusy(false);
      });
    return () => {
      live = false;
    };
  }, [page, catalogPage, search, filter, level]);
  useEffect(() => {
    if (page === "learn" && current?.enrolled && lessonId)
      api("lesson-visit", { lesson_id: lessonId }).catch((e) =>
        setError(e.message),
      );
  }, [page, lessonId, current?.id, current?.enrolled]);
  const categoryNames = state.categories?.length
    ? state.categories.map((c: any) => c.name)
    : cats.slice(1);
  const activeCategoryNames = state.categories?.length
    ? state.categories.filter((c: any) => c.active).map((c: any) => c.name)
    : cats.slice(1);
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
  const filtered =
    page === "explore"
      ? catalog?.courses || []
      : state.courses.filter(
          (c) =>
            c.status === "PUBLISHED" && !c.hidden && !c.sale_pending_review,
        );
  const { days, weekCount } =
    page === "home" ? studyWeek(state.activity) : { days: [], weekCount: 0 };
  const firstName = u?.name?.includes("@")
    ? u.name.split("@")[0]
    : u?.name?.split(" ").slice(-1)[0] || "bạn";
  const heading: any = {
    home: "Tổng quan",
    explore: "Khám phá khóa học",
    my: "Khóa học của tôi",
    notes: "Ghi chú học tập",
    results: "Kết quả luyện tập",
    teach: "Khóa học do tôi tạo",
    admin: "Quản trị hệ thống",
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
    ["home", "Tổng quan", LayoutDashboard],
    ["explore", "Khám phá", Compass],
    ["my", "Khóa học của tôi", GraduationCap],
    ["planner", "Kế hoạch học", CalendarDays],
    ["community", "Cộng đồng", MessageCircle],
    ["mentors", "Kết nối mentor", Users],
    ["messages", "Tin nhắn riêng", MessageCircle],
    ["certificates", "Chứng nhận", Award],
    ["wallet", "Ví VND", Wallet],
    ["activity", "Nhật ký hoạt động", ClipboardList],
    ["notes", "Ghi chú học tập", NotebookPen],
    ["results", "Kết quả luyện tập", BarChart3],
  ] as const;
  const openLesson = (c: any) =>
    nav(
      `learn/${c.id}/${c.last_lesson_id || c.lessons.find((l: any) => !l.completed)?.id || c.lessons[0]?.id}`,
    );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <button className="brand" onClick={() => nav("home")}>
          <span className="brand-mark">
            <BookOpen size={25} />
          </span>
          <b>Cloud study platform</b>
        </button>
        <div className="workspace-label">KHÔNG GIAN CỦA BẠN</div>
        <nav>
          {menu.map(([key, label, C]) => (
            <button
              key={key}
              onClick={() => nav(key)}
              className={`nav-item ${page === key ? "selected" : ""}`}
            >
              <C size={19} />
              <span>{label}</span>
              {key === "my" && enrolled.length > 0 && (
                <small>{enrolled.length}</small>
              )}
            </button>
          ))}
        </nav>
        {u && (
          <>
            <div className="workspace-label management-label">QUẢN LÝ</div>
            <button
              className={`nav-item ${page === "teach" || page === "edit" ? "selected" : ""}`}
              onClick={() => nav("teach")}
            >
              <PenLine size={19} />
              <span>Khóa học do tôi tạo</span>
            </button>
            {u.role === "ADMIN" && (
              <button
                className={`nav-item ${page === "admin" ? "selected" : ""}`}
                onClick={() => nav("admin")}
              >
                <ShieldCheck size={19} />
                <span>Quản trị viên</span>
              </button>
            )}
          </>
        )}
        <div className="sidebar-bottom">
          <div className="little-note">
            <span>✳</span>
            <p>
              Điều lớn lao bắt đầu
              <br />
              từ một bài học nhỏ.
            </p>
          </div>
          {u ? (
            <button
              className="profile"
              onClick={() => setModal({ type: "profile" })}
            >
              <span className="avatar">
                {firstName.slice(0, 1).toUpperCase()}
              </span>
              <span>
                <b>{u.name.includes("@") ? firstName : u.name}</b>
                <small>
                  {u.role === "ADMIN" ? "Quản trị viên" : "Người dùng"}
                </small>
              </span>
              <Settings size={17} />
            </button>
          ) : (
            <a className="profile" href="#auth" target="_top">
              <span className="avatar">
                <GraduationCap size={20} />
              </span>
              <span>
                <b>Chào người học mới</b>
                <small>Đăng nhập để lưu tiến độ</small>
              </span>
              <ArrowRight size={17} />
            </a>
          )}
        </div>
      </aside>
      {mobile && (
        <div className="sidebar-overlay" onClick={() => setMobile(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setMobile(!mobile)}
            aria-label="Mở điều hướng"
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Không gian học tập <ChevronRight size={14} />
            <b>{heading[page] || "Tổng quan"}</b>
          </div>
          <form
            className="top-search"
            onSubmit={(e) => {
              e.preventDefault();
              nav("explore");
            }}
          >
            <Search size={17} />
            <input
              aria-label="Tìm khóa học"
              placeholder="Bạn muốn học gì hôm nay?"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>↵</kbd>
          </form>
          <NotificationBell user={u} />
          <button
            className="top-avatar"
            aria-label="Hồ sơ cá nhân"
            onClick={() => (u ? setModal({ type: "profile" }) : nav("auth"))}
          >
            {u ? (
              firstName.slice(0, 1).toUpperCase()
            ) : (
              <GraduationCap size={20} />
            )}
          </button>
        </header>
        <main>
          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Đóng thông báo">
                <X size={17} />
              </button>
            </div>
          )}
          {loading ? (
            <div className="loading">
              <LoaderCircle className="spin" /> Đang chuẩn bị không gian học
              tập…
            </div>
          ) : (
            <>
              {page === "home" && (
                <>
                  <div className="page-title-row">
                    <div>
                      <div className="eyebrow">MỘT NGÀY MỚI, MỘT ĐIỀU MỚI</div>
                      <h1>
                        Chào {firstName} <span className="wave">✳</span>
                      </h1>
                      <p>
                        Cùng dành một chút thời gian cho phiên bản tốt hơn của
                        bạn.
                      </p>
                    </div>
                    <span className="date-pill">
                      {new Date().toLocaleDateString("vi-VN", {
                        weekday: "long",
                        day: "numeric",
                        month: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="dashboard-grid">
                    <div className="dashboard-main">
                      <section className="hero">
                        <div className="hero-copy">
                          <span className="pill">
                            <span /> HỌC THEO CÁCH CỦA BẠN
                          </span>
                          <h2>
                            Mỗi ngày một chút,
                            <br />
                            tiến xa hơn <em>một chút.</em>
                          </h2>
                          <p>
                            Một kỹ năng mới. Một góc nhìn khác.
                            <br />
                            Hành trình của bạn bắt đầu từ đây.
                          </p>
                          <button
                            className="btn primary"
                            onClick={() => nav("explore")}
                          >
                            Khám phá khóa học <ArrowUpRight size={18} />
                          </button>
                        </div>
                        <div className="hero-art" aria-hidden="true">
                          <div className="orbit one" />
                          <div className="orbit two" />
                          <span className="hero-spark">✳</span>
                          <span className="floating-star">✦</span>
                          <div className="book book-a">
                            <span>
                              stay
                              <br />
                              curious.
                            </span>
                            <i />
                          </div>
                          <div className="book book-b">
                            <span>
                              learn
                              <br />
                              something
                              <br />
                              new.
                            </span>
                            <i />
                          </div>
                          <div className="tiny-badge">
                            <Lightbulb size={23} />
                          </div>
                        </div>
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
                          <ArrowUpRight size={17} />
                        </div>
                        <div className="stat">
                          <span className="stat-icon peach">
                            <CheckCircle2 />
                          </span>
                          <div>
                            <strong>
                              {completed.toString().padStart(2, "0")}
                            </strong>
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
                          <h2>
                            {active.length
                              ? "Tiếp tục hành trình"
                              : "Bắt đầu hành trình"}
                          </h2>
                          <button
                            className="text-btn"
                            onClick={() =>
                              nav(active.length ? "my" : "explore")
                            }
                          >
                            Xem tất cả <ArrowRight size={16} />
                          </button>
                        </div>
                        {active.length ? (
                          <div className="continue-card">
                            <div className={`continue-icon ${active[0].color}`}>
                              <Icon color={active[0].color} size={35} />
                            </div>
                            <div className="continue-body">
                              <span className="overline">
                                BÀI HỌC TIẾP THEO ĐANG CHỜ BẠN
                              </span>
                              <h3>{active[0].title}</h3>
                              <div className="continue-progress">
                                <Progress value={pct(active[0])} />
                                <span>
                                  {active[0].completed}/
                                  {active[0].required_count ??
                                    active[0].lesson_count}{" "}
                                  bài
                                </span>
                              </div>
                            </div>
                            <button
                              className="round-play"
                              aria-label="Tiếp tục học"
                              onClick={() => nav(`course/${active[0].id}`)}
                            >
                              <Play size={19} fill="currentColor" />
                            </button>
                          </div>
                        ) : (
                          <div className="continue-card">
                            <div className="continue-icon mint">
                              <Compass size={34} />
                            </div>
                            <div className="continue-body">
                              <span className="overline">
                                BƯỚC ĐẦU TIÊN, THẬT ĐƠN GIẢN
                              </span>
                              <h3>Chọn điều khiến bạn tò mò</h3>
                              <p>
                                Chọn khóa học phù hợp và bắt đầu bài học đầu
                                tiên.
                              </p>
                            </div>
                            <button
                              className="round-play"
                              aria-label="Tìm khóa học đầu tiên"
                              onClick={() => nav("explore")}
                            >
                              <ArrowRight size={20} />
                            </button>
                          </div>
                        )}
                      </section>
                      <section className="section">
                        <div className="section-heading">
                          <h2>Một điều mới dành cho bạn</h2>
                          <button
                            className="text-btn"
                            onClick={() => nav("explore")}
                          >
                            Khám phá thêm <ArrowRight size={16} />
                          </button>
                        </div>
                        <div className="course-grid home-courses">
                          {state.courses
                            .filter(
                              (c) =>
                                c.status === "PUBLISHED" &&
                                !c.hidden &&
                                !c.sale_pending_review,
                            )
                            .slice(0, 3)
                            .map((c) => (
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
                            className="icon-btn"
                            aria-label="Sửa mục tiêu tuần"
                            onClick={() =>
                              u
                                ? setModal({ type: "profile" })
                                : setModal({ type: "signin" })
                            }
                          >
                            <PenLine size={16} />
                          </button>
                        </div>
                        <div
                          className="goal-ring"
                          style={
                            {
                              "--value":
                                Math.min(
                                  100,
                                  (weekCount / (u?.goal || 5)) * 100,
                                ) + "%",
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
                            : "Từng bước nhỏ đều đáng ghi nhận."}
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
                                {d.count ? (
                                  <Check size={13} />
                                ) : i === 6 ? (
                                  "•"
                                ) : (
                                  ""
                                )}
                              </i>
                            </div>
                          ))}
                        </div>
                        <div className="goal-foot">
                          <Flame size={16} /> Duy trì nhịp học của riêng bạn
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
                            {u
                              ? "Chưa có bài học hoàn thành trong 7 ngày qua."
                              : "Đăng nhập để xem nhịp học của bạn."}
                          </div>
                        )}
                      </section>
                      <section className="quote-card">
                        <span>“</span>
                        <blockquote>
                          Học không phải để biết tất cả, mà để mở thêm những
                          cánh cửa.
                        </blockquote>
                        <p>MỘT CHÚT CẢM HỨNG MỖI NGÀY</p>
                        <span className="quote-flower">✳</span>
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
                        Những khóa học ngắn, thiết thực. Bắt đầu theo nhịp của
                        bạn.
                      </p>
                    </div>
                    <span className="pill neutral">
                      {catalog?.total ??
                        state.courses.filter(
                          (c) =>
                            c.status === "PUBLISHED" &&
                            !c.hidden &&
                            !c.sale_pending_review,
                        ).length}{" "}
                      khóa học
                    </span>
                  </div>
                  <div className="catalog-tools">
                    <div className="filter-tabs">
                      {["Tất cả", ...categoryNames].map((c) => (
                        <button
                          key={c}
                          className={filter === c ? "active" : ""}
                          onClick={() => setFilter(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <label className="select-filter">
                      <SlidersHorizontal size={16} />
                      <select
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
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
                      onChange={(e) => setSearch(e.target.value)}
                      aria-label="Tìm trong thư viện"
                    />
                    {search && (
                      <button
                        className="icon-btn"
                        onClick={() => setSearch("")}
                        aria-label="Xóa tìm kiếm"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                  <p className="result-count">
                    {catalog?.total ?? 0} khóa học dành cho bạn
                    {catalogBusy ? " · Đang tìm…" : ""}
                  </p>
                  {filtered.length ? (
                    <div
                      className={`course-grid catalog-grid ${catalogBusy ? "catalog-loading" : ""}`}
                    >
                      {filtered.map((c: any) => (
                        <CourseCard key={c.id} c={c} />
                      ))}
                    </div>
                  ) : (
                    <Blank
                      icon={<Search />}
                      title="Chưa tìm thấy khóa học"
                      body="Thử một từ khóa khác hoặc chọn Tất cả danh mục."
                      action={
                        <button
                          className="btn secondary"
                          onClick={() => {
                            setSearch("");
                            setFilter("Tất cả");
                            setLevel("Tất cả cấp độ");
                          }}
                        >
                          Xóa bộ lọc
                        </button>
                      }
                    />
                  )}
                  <Pagination
                    page={catalogPage}
                    total={catalog?.total || 0}
                    limit={12}
                    onChange={setCatalogPage}
                  />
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
                        {enrolled.length} khóa đã ghi danh ·{" "}
                        {enrolled.filter((c) => pct(c) === 100).length} khóa
                        hoàn thành
                      </p>
                    </div>
                    <button
                      className="btn secondary"
                      onClick={() => nav("explore")}
                    >
                      <Plus size={17} /> Khám phá khóa mới
                    </button>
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
                      body="Ghi danh một khóa học để bắt đầu. Tiến độ sẽ được lưu khi bạn hoàn thành từng bài."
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
                  <div className="loading">
                    <LoaderCircle className="spin" /> Đang mở khóa học…
                  </div>
                ) : current ? (
                  <>
                    {page === "course" && (
                      <>
                        <button
                          className="back-link"
                          onClick={() =>
                            nav(
                              u?.role === "ADMIN" &&
                                (current.status === "PENDING_REVIEW" ||
                                  current.sale_pending_review)
                                ? "admin"
                                : current.can_manage && !current.enrolled
                                  ? "teach"
                                  : "explore",
                            )
                          }
                        >
                          <ArrowLeft size={16} />{" "}
                          {u?.role === "ADMIN" &&
                          (current.status === "PENDING_REVIEW" ||
                            current.sale_pending_review)
                            ? "Về hàng chờ duyệt"
                            : current.can_manage && !current.enrolled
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
                                        ? "Đã mua và ghi danh khóa học."
                                        : "Đã ghi danh. Chúc bạn học vui!",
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
                            {current.lessons.map((l: any, i: number) => (
                              <button
                                className="lesson-row"
                                key={l.id}
                                onClick={() =>
                                  current.enrolled || current.can_manage
                                    ? nav(`learn/${current.id}/${l.id}`)
                                    : setToast(
                                        "Ghi danh khóa học để mở bài này.",
                                      )
                                }
                              >
                                <span
                                  className={`lesson-number ${l.completed ? "done" : ""}`}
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
                                <ChevronRight size={18} />
                              </button>
                            ))}
                            <div className="quiz-row">
                              <span className="lesson-number">
                                <Target size={20} />
                              </span>
                              <div>
                                <b>Ôn lại điều bạn đã học</b>
                                <small>
                                  {current.quiz_count} câu hỏi · Có lời giải sau
                                  khi nộp
                                </small>
                              </div>
                            </div>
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
                        const l =
                          current.lessons.find((x: any) => x.id === lessonId) ||
                          current.lessons[0];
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
                              title="Ghi danh để bắt đầu"
                              body="Bạn cần ghi danh trước khi đọc nội dung và lưu tiến độ."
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
                        return (
                          <>
                            <button
                              className="back-link"
                              onClick={() => nav("course/" + id)}
                            >
                              <ArrowLeft size={16} />
                              {current.title}
                            </button>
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
                                      <section
                                        className="reading-section"
                                        key={i}
                                      >
                                        {lines.length > 1 ? (
                                          <>
                                            <h2>{lines[0]}</h2>
                                            {lines
                                              .slice(1)
                                              .map(
                                                (line: string, n: number) => (
                                                  <p key={n}>{line}</p>
                                                ),
                                              )}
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
                                    <CheckCircle2 size={23} />
                                    <div>
                                      <b>
                                        {l.completed
                                          ? "Bạn đã hoàn thành bài này"
                                          : "Sẵn sàng cho bước tiếp theo?"}
                                      </b>
                                      <p>
                                        Đánh dấu khi bạn đã đọc và hiểu nội
                                        dung.
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    className="btn primary"
                                    disabled={busy || !current.enrolled}
                                    onClick={() =>
                                      mutate(async () => {
                                        await api("complete", {
                                          lesson_id: l.id,
                                        });
                                        await refresh();
                                        const c = await loadCurrent();
                                        setToast("Đã lưu tiến độ học tập.");
                                        const next = c.lessons.find(
                                          (x: any) =>
                                            x.position > l.position &&
                                            !x.completed,
                                        );
                                        if (next) nav(`learn/${id}/${next.id}`);
                                      })
                                    }
                                  >
                                    {l.completed
                                      ? "Đã hoàn thành"
                                      : "Hoàn thành bài"}{" "}
                                    <Check size={16} />
                                  </button>
                                </div>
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
                                      current.lessons.filter(
                                        (x: any) => x.required,
                                      ).length
                                    }{" "}
                                    bài bắt buộc hoàn thành
                                  </small>
                                </div>
                                {current.lessons.map((x: any) => (
                                  <button
                                    key={x.id}
                                    className={`toc-row ${x.id === l.id ? "active" : ""}`}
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
                                <div className="quiz-invite">
                                  <Target size={26} />
                                  <h3>Thử sức một chút?</h3>
                                  <p>
                                    {current.quiz_count} câu hỏi để củng cố kiến
                                    thức.
                                  </p>
                                  <button
                                    className="btn primary"
                                    disabled={
                                      busy ||
                                      !current.enrolled ||
                                      !current.quiz_count
                                    }
                                    onClick={() =>
                                      mutate(async () => {
                                        const a = await api("quiz-start", {
                                          course_id: id,
                                        });
                                        setAttempt(a);
                                        setAnswers(a.answers);
                                        setModal({ type: "quiz" });
                                      })
                                    }
                                  >
                                    Làm quiz <ArrowRight size={16} />
                                  </button>
                                </div>
                              </aside>
                            </div>
                            <CourseQuizzes
                              course={current}
                              onChanged={refresh}
                            />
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
                                    const publish =
                                      u?.role === "ADMIN" &&
                                      current.owner_id === u.id;
                                    await api("course-status", {
                                      course_id: id,
                                      status: publish
                                        ? "PUBLISHED"
                                        : "PENDING_REVIEW",
                                      version: current.version,
                                    });
                                    await refresh();
                                    setToast(
                                      publish
                                        ? "Khóa học đã được duyệt và xuất bản."
                                        : "Đã gửi khóa học cho quản trị viên duyệt.",
                                    );
                                    nav("course/" + id);
                                  })
                                }
                              >
                                {u?.role === "ADMIN" &&
                                current.owner_id === u.id
                                  ? "Duyệt và xuất bản"
                                  : "Gửi duyệt"}{" "}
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
                        <CoursePrice
                          course={current}
                          onChanged={async () => {
                            await loadCurrent();
                            await refresh();
                          }}
                        />
                        <div className="editor-grid">
                          <section className="panel">
                            <div className="panel-heading">
                              <h2>Bài học ({current.lessons.length})</h2>
                              {current.status === "DRAFT" && (
                                <button
                                  className="text-btn"
                                  onClick={() => setModal({ type: "lesson" })}
                                >
                                  <Plus size={17} /> Thêm bài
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
                            <th>Ghi danh</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {state.courses
                            .filter(
                              (c) => c.owner_id === u.id || u.role === "ADMIN",
                            )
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
                  onDone={async () => {
                    await refresh();
                    nav("home");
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
              {page === "admin" &&
                (u?.role === "ADMIN" ? (
                  <>
                    <div className="page-title-row">
                      <div>
                        <div className="eyebrow">VẬN HÀNH KHÔNG GIAN HỌC</div>
                        <h1>Quản trị hệ thống</h1>
                        <p>
                          Quản lý tài khoản, nội dung và xem lịch sử thao tác.
                        </p>
                      </div>
                    </div>
                    <div className="admin-stats">
                      {[
                        [admin?.stats?.users || 0, "Người dùng"],
                        [admin?.stats?.enrollments || 0, "Lượt ghi danh"],
                        [admin?.stats?.quizzes || 0, "Quiz đã nộp"],
                      ].map(([n, t]) => (
                        <div className="panel" key={t}>
                          <strong>{n}</strong>
                          <span>{t}</span>
                        </div>
                      ))}
                    </div>
                    <ReviewQueue />
                    <AccountManager onChanged={refresh} />
                    <LocalAccountReview />
                    <section className="panel table-scroll section">
                      <div className="panel-heading">
                        <h2>Hiển thị khóa học</h2>
                      </div>
                      <table>
                        <thead>
                          <tr>
                            <th>Khóa học</th>
                            <th>Hiển thị</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {state.courses.map((c) => (
                            <tr key={c.id}>
                              <td>
                                <b>{c.title}</b>
                              </td>
                              <td>{c.hidden ? "Đang ẩn" : "Bình thường"}</td>
                              <td>
                                <button
                                  className="text-btn"
                                  disabled={busy}
                                  onClick={() =>
                                    setModal({ type: "moderate", value: c })
                                  }
                                >
                                  {c.hidden ? (
                                    <Eye size={16} />
                                  ) : (
                                    <EyeOff size={16} />
                                  )}{" "}
                                  {c.hidden ? "Hiện khóa" : "Ẩn khóa"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </section>
                    <CategoryManager onChanged={refresh} />
                    <AuditHistory key={admin?.audit?.[0]?.id || "empty"} />
                    <Maintenance />
                    <CommunityModeration />
                    <OperationsPanel onChanged={refresh} />
                    <CertificateAdmin />
                    <FileReview />
                  </>
                ) : (
                  <Blank
                    title="Không có quyền truy cập"
                    body="Khu vực này chỉ dành cho quản trị viên."
                  />
                ))}
            </>
          )}
          <footer className="footer">
            <span>
              <BookOpen size={14} /> Cloud study platform
            </span>
            <span>Đồ án nền tảng học tập · MVP 1.7.1</span>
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
              ? "Hồ sơ & mục tiêu"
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
                        : modal.type === "moderate"
                          ? "Kiểm duyệt khóa học"
                          : modal.type === "submit-quiz"
                            ? "Xác nhận nộp bài"
                            : modal.type === "archive"
                              ? "Lưu trữ khóa học"
                              : modal.type === "removefile"
                                ? "Gỡ tài liệu"
                                : modal.type === "member"
                                  ? "Quản lý tài khoản"
                                  : "Lưu hành trình của bạn"
          }
          onClose={() => setModal(null)}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {modal.type === "signin" && (
            <>
              <p className="muted">
                Đăng nhập để ghi danh, lưu tiến độ và đặt mục tiêu học của riêng
                bạn.
              </p>
              <div className="modal-actions">{signIn}</div>
            </>
          )}
          {modal.type === "profile" && (
            <form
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
                {u.auth_provider === "PASSWORD" ? (
                  <button
                    type="button"
                    className="text-btn muted"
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
                ) : (
                  <a
                    className="text-btn muted"
                    href="/signout-with-chatgpt?return_to=/"
                    target="_top"
                  >
                    <LogOut size={16} /> Đăng xuất
                  </a>
                )}
                <button className="btn primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          )}
          {modal.type === "profile" && (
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
              <div className="form-row">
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
                  Lưu khóa học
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
                    required: f.required === "1",
                  });
                  await loadCurrent();
                  await refresh();
                  setModal(null);
                  setToast("Đã lưu bài học.");
                });
              }}
            >
              <label>
                Tiêu đề
                <input
                  name="title"
                  defaultValue={modal.value?.title}
                  required
                  minLength={3}
                  maxLength={150}
                />
              </label>
              <label>
                Thời lượng đọc (phút)
                <input
                  type="number"
                  name="minutes"
                  min={1}
                  max={180}
                  defaultValue={modal.value?.minutes || 10}
                  required
                />
              </label>
              <div className="form-row">
                <label>
                  Loại bài
                  <select
                    name="type"
                    defaultValue={modal.value?.type || "TEXT"}
                  >
                    <option value="TEXT">Bài đọc</option>
                    <option value="VIDEO_LINK">Video liên kết</option>
                  </select>
                </label>
                <label>
                  Điều kiện hoàn thành
                  <select
                    name="required"
                    defaultValue={String(modal.value?.required ?? 1)}
                  >
                    <option value="1">Bắt buộc</option>
                    <option value="0">Tự chọn</option>
                  </select>
                </label>
              </div>
              <label>
                URL video HTTPS (nếu là bài video)
                <input
                  type="url"
                  name="video_url"
                  defaultValue={modal.value?.video_url || ""}
                  placeholder="https://www.youtube.com/watch?v=…"
                  maxLength={2048}
                />
              </label>
              <label>
                Nội dung bài học
                <textarea
                  className="tall-textarea"
                  name="content"
                  defaultValue={modal.value?.content}
                  maxLength={100000}
                  placeholder={
                    "Tiêu đề phần\nNội dung giải thích…\n\nPhần tiếp theo\nVí dụ và bài tập…"
                  }
                />
              </label>
              <p className="form-help">
                Ngăn các phần bằng một dòng trống. Dòng đầu của mỗi phần là tiêu
                đề.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setModal(null)}
                >
                  Hủy
                </button>
                <button className="btn primary" disabled={busy}>
                  Lưu bài học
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
                    Đã chọn {Object.keys(answers).length}/
                    {attempt.questions.length}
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
          {modal.type === "moderate" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                mutate(async () => {
                  await api("moderate", {
                    course_id: modal.value.id,
                    hidden: !modal.value.hidden,
                    version: modal.value.version,
                    reason: f.get("reason"),
                  });
                  await refresh();
                  setAdmin(await api("admin"));
                  setModal(null);
                  setToast("Đã cập nhật hiển thị khóa học.");
                });
              }}
            >
              <p>
                {modal.value.hidden ? "Hiện lại" : "Ẩn"} khóa “
                {modal.value.title}”.
              </p>
              <label>
                Lý do kiểm duyệt
                <textarea
                  name="reason"
                  required
                  minLength={5}
                  maxLength={1000}
                />
              </label>
              <div className="modal-actions">
                <button className="btn primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          )}
          {modal.type === "archive" && (
            <>
              <p>
                Khóa sẽ dừng nhận ghi danh mới. Người đã ghi danh vẫn có thể học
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
          {modal.type === "member" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                mutate(async () => {
                  await api("member-update", {
                    id: modal.value.id,
                    role: f.get("role"),
                    blocked: f.get("blocked") === "1",
                    reason: f.get("reason"),
                  });
                  setAdmin(await api("admin"));
                  setModal(null);
                  setToast("Đã cập nhật tài khoản.");
                });
              }}
            >
              <p>{modal.value.name}</p>
              <label>
                Vai trò
                <select name="role" defaultValue={modal.value.role}>
                  <option value="LEARNER">Người dùng</option>
                </select>
              </label>
              <label>
                Trạng thái
                <select
                  name="blocked"
                  defaultValue={String(modal.value.blocked)}
                >
                  <option value="0">Hoạt động</option>
                  <option value="1">Tạm khóa</option>
                </select>
              </label>
              <label>
                Lý do thay đổi
                <textarea
                  name="reason"
                  minLength={5}
                  maxLength={1000}
                  required
                />
              </label>
              <div className="modal-actions">
                <button className="btn primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
