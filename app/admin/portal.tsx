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
      <header className="page-title-row">
        <h1>Quản trị Cloud Study Platform</h1>
        <button
          className="btn secondary"
          type="button"
          onClick={async () => {
            try {
              await api("auth-logout", {});
              if (initial) window.location.replace("/#auth");
              else setData(null);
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
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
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
      <TopupReview />
      <LocalAccountReview />
      <ReviewQueue />
      <AccountManager onChanged={refresh} />
      <section className="panel section">
        <h2>Hiển thị khóa học</h2>
        <ul>
          {courses.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.title}</strong>{" "}
              <button
                className="btn secondary"
                type="button"
                onClick={() => setCourse(entry)}
              >
                {entry.hidden ? "Hiện khóa học" : "Ẩn khóa học"}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <CategoryManager onChanged={refresh} />
      <CommunityModeration />
      <FileReview />
      <CertificateAdmin />
      <OperationsPanel onChanged={refresh} />
      <Maintenance />
      <AuditHistory />
      {user && <PasswordSettings user={user} onChanged={refresh} />}
      {course && (
        <Dialog
          title={course.hidden ? "Hiện khóa học" : "Ẩn khóa học"}
          onClose={() => {
            if (!busy) setCourse(undefined);
          }}
        >
          <form
            className="form-stack"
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
              Xác nhận
            </button>
          </form>
        </Dialog>
      )}
    </main>
  );
}
