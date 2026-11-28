"use client";
import { useState, useEffect, useRef } from "react";
import {
  Award,
  Download,
  Share2,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { featureApi as api } from "./features-client";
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
export function CertificatesPage({
  user,
  courses,
}: {
  user: any;
  courses: any[];
}) {
  const [data, setData] = useState<any>(null),
    [share, setShare] = useState<any>(null);
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("certificates"));
  useEffect(() => {
    if (user) load().catch((e) => setError(e.message));
  }, [user?.id]);
  if (!user)
    return (
      <div className="blank">
        <Award />
        <h3>Chứng nhận dành cho hành trình của bạn</h3>
        <a className="btn primary" href="#auth">
          Đăng nhập
        </a>
      </div>
    );
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">GHI NHẬN TỪNG BƯỚC TIẾN</div>
          <h1>Chứng nhận hoàn thành</h1>
          <p>
            Hoàn thành mọi bài bắt buộc và đạt ít nhất 70/100 ở một quiz của
            khóa.
          </p>
        </div>
      </div>
      <section className="panel advanced-pad">
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <form
          className="certificate-form"
          onSubmit={(e) => {
            e.preventDefault();
            const courseId = new FormData(e.currentTarget).get("course_id");
            run(async () => {
              await api("certificate-issue", { course_id: courseId });
              await load();
            });
          }}
        >
          <label>
            Khóa học bạn đã tham gia
            <select name="course_id" required>
              <option value="">Chọn khóa học</option>
              {courses
                .filter((c) => c.enrolled && !c.hidden)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </label>
          <button className="btn primary" disabled={busy}>
            Kiểm tra & cấp chứng nhận
          </button>
        </form>
        <p className="form-help">
          Chứng nhận do Cloud study platform cấp; không phải văn bằng hoặc
          chứng chỉ nghề nghiệp được công nhận.
        </p>
      </section>
      <div className="certificate-grid section">
        {data?.certificates.map((c: any) => (
          <article className="certificate-card" key={c.id}>
            <Award size={34} />
            <span className="eyebrow">
              Cloud study platform · HOÀN THÀNH KHÓA HỌC
            </span>
            <h2>{c.course_title}</h2>
            <h3>{c.learner_name}</h3>
            <p>
              {new Date(c.issued_at).toLocaleDateString("vi-VN")} · Điểm quiz{" "}
              {c.score}/100
            </p>
            {c.revoked_at && (
              <p className="alert">Đã thu hồi: {c.revocation_reason}</p>
            )}
            <div className="button-row">
              <a
                className="btn secondary"
                href={"/api/certificates/" + c.id}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={14} /> Mở bản in / lưu PDF
              </a>
              <button className="text-btn" onClick={() => setShare(c)}>
                <Share2 size={14} />
                {c.shared ? "Quản lý chia sẻ" : "Chia sẻ"}
              </button>
            </div>
            {c.shared === 1 && (
              <a className="text-btn certificate-link" href={"#verify/" + c.id}>
                Trang xác thực công khai <ArrowUpRight size={14} />
              </a>
            )}
          </article>
        ))}
      </div>
      {data && !data.certificates.length && (
        <div className="planner-empty">
          <Award size={30} />
          <h3>Chứng nhận đầu tiên đang chờ bạn</h3>
          <p>Hoàn tất bài học và quiz rồi kiểm tra điều kiện cấp chứng nhận.</p>
        </div>
      )}
      {share && (
        <Dialog title="Chia sẻ chứng nhận" onClose={() => setShare(null)}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <p className="muted">
            Khi bật chia sẻ, bất kỳ ai có liên kết đều xem được tên của bạn, tên
            khóa, điểm quiz, ngày cấp và trạng thái thu hồi.
          </p>
          <p className="form-help">Bạn có thể tắt chia sẻ bất cứ lúc nào.</p>
          <div className="modal-actions">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("certificate-share", {
                    id: share.id,
                    version: share.version,
                    shared: !share.shared,
                  });
                  setShare(null);
                  await load();
                })
              }
            >
              {share.shared ? "Tắt chia sẻ công khai" : "Bật chia sẻ công khai"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function CertificateVerify({ id }: { id: string }) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    setError("");
    api("certificate-verify/" + id)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">ĐỐI CHIẾU TỪ NỀN TẢNG</div>
          <h1>Xác thực chứng nhận</h1>
        </div>
      </div>
      {error ? (
        <div className="alert" role="alert">
          {error}
        </div>
      ) : data ? (
        <article className="certificate-card">
          <ShieldCheck size={36} />
          <h2>
            {data.revoked_at
              ? "Chứng nhận đã bị thu hồi"
              : "Chứng nhận hoàn thành hợp lệ"}
          </h2>
          <h3>{data.learner_name}</h3>
          <p>{data.course_title}</p>
          <p>
            Điểm quiz: {data.score}/100 · {data.required_count} bài bắt buộc
          </p>
          <p>
            Ngày cấp: {new Date(data.issued_at).toLocaleDateString("vi-VN")}
          </p>
          <small>Mã: {data.id}</small>
          <p className="form-help">
            Chứng nhận hoàn thành do Cloud study platform cấp.
          </p>
        </article>
      ) : (
        <p className="muted">Đang kiểm tra…</p>
      )}
    </>
  );
}
export function CertificateAdmin() {
  const [data, setData] = useState<any>(null),
    [selected, setSelected] = useState<any>(null);
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("certificate-admin"));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <h2>
          <Award size={18} /> Quản lý chứng nhận
        </h2>
      </div>
      <div className="advanced-pad">
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {data?.certificates.map((c: any) => (
          <div className="advanced-row" key={c.id}>
            <div className="advanced-main">
              <h3>
                {c.learner_name} · {c.course_title}
              </h3>
              <p>
                {c.revoked_at ? "Đã thu hồi" : "Đang có hiệu lực"} ·{" "}
                {new Date(c.issued_at).toLocaleDateString("vi-VN")}
              </p>
            </div>
            {!c.revoked_at && (
              <button className="text-btn" onClick={() => setSelected(c)}>
                Thu hồi
              </button>
            )}
          </div>
        ))}
        {data && !data.certificates.length && (
          <p className="muted">Chưa có chứng nhận được cấp.</p>
        )}
      </div>
      {selected && (
        <Dialog title="Thu hồi chứng nhận" onClose={() => setSelected(null)}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason");
              run(async () => {
                await api("certificate-revoke", {
                  id: selected.id,
                  version: selected.version,
                  reason,
                });
                setSelected(null);
                await load();
              });
            }}
          >
            <label>
              Lý do thu hồi
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <div className="modal-actions">
              <button className="btn danger" disabled={busy}>
                Thu hồi chứng nhận
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
