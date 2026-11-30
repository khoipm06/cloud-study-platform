"use client";

import { useCallback, useEffect, useState } from "react";
import { AccountManager, OperationsPanel } from "../advanced-client";
import { AuthPage, LocalAccountReview, PasswordSettings } from "../auth-client";
import {
  CategoryManager,
  AuditHistory,
  Maintenance,
  featureApi as api,
} from "../features-client";
import { CommunityModeration } from "../learning-client";
import { CertificateAdmin } from "../commerce-client";
import { FileReview } from "../social-client";
import { ReviewQueue } from "../marketplace-client";
import { Dialog } from "../dialog";
import { TopupReview } from "../account-options";

type Stats = { users: number; enrollments: number; quizzes: number };
type Course = { id: string; title: string; hidden: number; version: number };
type AdminData = {
  user: { id: string; auth_provider: string };
  stats: Stats;
  courses: Course[];
};

export function AdminPortal({ initial }: { initial?: AdminData }) {
  const [data, setData] = useState<AdminData | null>(initial ?? null);
  const [course, setCourse] = useState<Course>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!initial);
  const returnToSignIn = () => {
    if (initial) window.location.replace("/#auth");
    else setData(null);
  };
  const refresh = useCallback(async () => {
    setData(await api("admin"));
  }, []);
  useEffect(() => {
    if (initial) return;
    refresh()
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [initial, refresh]);
  if (loading)
    return (
      <main>
        <p role="status">Đang tải…</p>
      </main>
    );
  if (!data)
    return (
      <main>
        <AuthPage admin onDone={refresh} />
      </main>
    );

  const { courses, stats, user } = data;
  return (
    <main id="admin-content">
      <header className="page-title-row admin-header">
        <div>
          <h1>Quản trị hệ thống</h1>
          <p>Cloud Study Platform</p>
        </div>
        <button
          className="btn secondary"
          type="button"
          onClick={async () => {
            try {
              await api("auth-logout", {});
              returnToSignIn();
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "Chưa thể đăng xuất.",
              );
            }
          }}
        >
          Đăng xuất
        </button>
      </header>
      {error && !course && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <nav className="admin-navigation" aria-label="Điều hướng quản trị">
        <a className="btn secondary" href="#admin-courses">
          Khóa học
        </a>
        <a className="btn secondary" href="#admin-accounts">
          Tài khoản và ví
        </a>
        <a className="btn secondary" href="#admin-community">
          Cộng đồng
        </a>
        <a className="btn secondary" href="#admin-operations">
          Vận hành
        </a>
      </nav>
      <dl className="admin-stats">
        {[
          [stats.users, "Tài khoản"],
          [stats.enrollments, "Lượt tham gia"],
          [stats.quizzes, "Bài kiểm tra đã nộp"],
        ].map(([value, label]) => (
          <div className="panel" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <section
        className="admin-group"
        id="admin-courses"
        aria-labelledby="admin-courses-title"
      >
        <h2 id="admin-courses-title">Khóa học</h2>
        <ReviewQueue reviewerId={user.id} />
        <section className="panel section">
          <div className="panel-heading">
            <h3>Hiển thị khóa học</h3>
          </div>
          <ul className="market-log">
            {courses.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.title}</strong>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setError("");
                    setCourse(entry);
                  }}
                >
                  {entry.hidden ? "Hiện khóa học" : "Ẩn khóa học"}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <CategoryManager onChanged={refresh} />
        <FileReview />
        <CertificateAdmin />
      </section>
      <section
        className="admin-group"
        id="admin-accounts"
        aria-labelledby="admin-accounts-title"
      >
        <h2 id="admin-accounts-title">Tài khoản và ví</h2>
        <LocalAccountReview />
        <AccountManager onChanged={refresh} />
        <TopupReview />
      </section>
      <section
        className="admin-group"
        id="admin-community"
        aria-labelledby="admin-community-title"
      >
        <h2 id="admin-community-title">Cộng đồng</h2>
        <CommunityModeration />
      </section>
      <section
        className="admin-group"
        id="admin-operations"
        aria-labelledby="admin-operations-title"
      >
        <h2 id="admin-operations-title">Vận hành</h2>
        <OperationsPanel onChanged={refresh} />
        <Maintenance />
        <AuditHistory />
        <PasswordSettings
          user={user}
          onChanged={async () => returnToSignIn()}
        />
      </section>
      {course && (
        <Dialog
          title={course.hidden ? "Hiện khóa học" : "Ẩn khóa học"}
          onClose={() => {
            if (!busy) {
              setError("");
              setCourse(undefined);
            }
          }}
        >
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <form
            className="form-stack"
            aria-busy={busy}
            onSubmit={async (event) => {
              event.preventDefault();
              const reason = new FormData(event.currentTarget).get("reason");
              setBusy(true);
              setError("");
              try {
                await api("moderate", {
                  course_id: course.id,
                  hidden: !course.hidden,
                  version: course.version,
                  reason,
                });
                setCourse(undefined);
                await refresh();
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : "Chưa thể lưu thay đổi.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>{course.title}</p>
            <label>
              Lý do
              <textarea name="reason" required minLength={5} maxLength={500} />
            </label>
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? "Đang lưu…" : "Xác nhận"}
            </button>
          </form>
        </Dialog>
      )}
    </main>
  );
}
