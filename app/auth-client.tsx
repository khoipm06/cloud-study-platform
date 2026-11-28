"use client";
import { useState, useEffect, useRef } from "react";
import {
  KeyRound,
  UserPlus,
  LogIn,
  ShieldCheck,
  Download,
  CheckCircle2,
} from "lucide-react";
import { featureApi as api } from "./features-client";
import { Dialog } from "./dialog";
import { EmailAccountActions } from "./email-client";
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
export function AuthPage({ onDone }: { onDone: () => Promise<any> }) {
  const [config, setConfig] = useState<any>(null);
  useEffect(() => {
    api("auth-config")
      .then(setConfig)
      .catch(() => {});
  }, []);
  const [mode, setMode] = useState("login"),
    [codes, setCodes] = useState<string[]>([]),
    [saved, setSaved] = useState(false),
    [message, setMessage] = useState("");
  const { busy, error, run } = useTask();
  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">MỘT TÀI KHOẢN, MỘT HÀNH TRÌNH</div>
          <h1>
            {mode === "register"
              ? "Tạo tài khoản"
              : mode === "recover"
                ? "Khôi phục tài khoản"
                : "Chào mừng bạn trở lại"}
          </h1>
          <p>Đăng nhập bằng email và mật khẩu để lưu hành trình học của bạn.</p>
        </div>
      </div>
      <section className="panel auth-panel">
        <div className="auth-tabs">
          <button
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setMessage("");
            }}
          >
            <LogIn size={16} /> Đăng nhập
          </button>
          <button
            className={mode === "register" ? "active" : ""}
            onClick={() => {
              setMode("register");
              setMessage("");
            }}
          >
            <UserPlus size={16} /> Đăng ký
          </button>
        </div>
        <div className="advanced-pad">
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {message && (
            <p className="learning-notice" role="status">
              {message}
            </p>
          )}
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (mode !== "login" && f.password !== f.confirm_password) {
                setMessage("Hai mật khẩu cần giống nhau.");
                return;
              }
              run(async () => {
                if (mode === "login") {
                  await api("auth-login", f);
                  await onDone();
                }
                if (mode === "register") {
                  const r = await api("auth-register", f);
                  setCodes(r.recovery_codes);
                  setSaved(false);
                }
                if (mode === "recover") {
                  const r = await api("auth-recover", f);
                  setMessage(r.message);
                  setMode("login");
                }
              });
            }}
          >
            {mode === "register" && (
              <label>
                Tên hiển thị
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </label>
            )}
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
              />
            </label>
            {mode === "recover" && (
              <label>
                Mã khôi phục dự phòng
                <input
                  name="recovery_code"
                  autoComplete="off"
                  required
                  placeholder="xxxxxxxx-xxxxxxxx-xxxxxxxx-xxxxxxxx"
                />
              </label>
            )}
            <label>
              {mode === "recover" ? "Mật khẩu mới" : "Mật khẩu"}
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={mode === "login" ? 1 : 15}
                maxLength={128}
              />
            </label>
            {mode !== "login" && (
              <>
                <label>
                  Nhập lại mật khẩu
                  <input
                    name="confirm_password"
                    type="password"
                    autoComplete="new-password"
                    minLength={15}
                    maxLength={128}
                    required
                  />
                </label>
                <p className="form-help">
                  Dùng cụm từ dài từ 15 đến 128 ký tự. Không chia sẻ mật khẩu
                  hoặc mã dự phòng.
                </p>
              </>
            )}
            {mode === "register" && (
              <p className="learning-notice">
                {config?.email_delivery
                  ? "Email xác minh sẽ được gửi nếu dịch vụ sẵn sàng."
                  : "Nền tảng chưa cấu hình gửi email."}{" "}
                Tài khoản mới cần quản trị duyệt trước khi đăng nhập. Việc duyệt
                không thay thế xác minh email.
              </p>
            )}
            {mode === "recover" && (
              <p className="form-help">
                Dùng một mã dự phòng đã lưu lúc đăng ký. Mỗi mã dùng một lần.
                Nếu mất cả mật khẩu và mã dự phòng, cần liên hệ quản trị để xác
                minh danh tính; quản trị không xem được mật khẩu của bạn.
              </p>
            )}
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                {busy
                  ? "Đang xử lý…"
                  : mode === "register"
                    ? "Tạo tài khoản"
                    : mode === "recover"
                      ? "Đặt lại mật khẩu"
                      : "Đăng nhập"}
              </button>
            </div>
          </form>
          <EmailAccountActions />
          <div className="auth-help">
            <button
              className="text-btn"
              onClick={() => {
                setMode(mode === "recover" ? "login" : "recover");
                setMessage("");
              }}
            >
              <KeyRound size={14} />
              {mode === "recover"
                ? "Về đăng nhập"
                : "Quên mật khẩu / mã dự phòng"}
            </button>
            <a
              className="text-btn"
              href="/signin-with-chatgpt?return_to=/"
              target="_top"
            >
              <ShieldCheck size={14} /> Đăng nhập bằng ChatGPT
            </a>
          </div>
        </div>
      </section>
      {codes.length > 0 && (
        <Dialog
          title="Lưu mã khôi phục của bạn"
          onClose={() => {
            if (saved) {
              setCodes([]);
              setMode("login");
              setMessage("Tài khoản đang chờ quản trị duyệt.");
            }
          }}
        >
          <p className="muted">
            Các mã chỉ hiển thị tại đây một lần. Lưu ở nơi riêng tư; mỗi mã cho
            phép đặt lại mật khẩu một lần.
          </p>
          <div className="recovery-codes">
            {codes.map((c) => (
              <code key={c}>{c}</code>
            ))}
          </div>
          <button
            className="btn secondary"
            onClick={() => {
              const blob = new Blob(
                  [
                    "Cloud study platform — mã khôi phục (mỗi mã dùng một lần)\n\n" +
                      codes.join("\n"),
                  ],
                  { type: "text/plain;charset=utf-8" },
                ),
                url = URL.createObjectURL(blob),
                a = document.createElement("a");
              a.href = url;
              a.download = "cloud-study-recovery-codes.txt";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download size={15} /> Tải mã dự phòng
          </button>
          <label className="check-setting">
            <input
              type="checkbox"
              checked={saved}
              onChange={(e) => setSaved(e.target.checked)}
            />{" "}
            Tôi đã lưu các mã ở nơi riêng tư
          </label>
          <div className="modal-actions">
            <button
              className="btn primary"
              disabled={!saved}
              onClick={() => {
                setCodes([]);
                setMode("login");
                setMessage("Tài khoản đang chờ quản trị duyệt.");
              }}
            >
              Đã lưu mã
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function PasswordSettings({
  user,
  onChanged,
}: {
  user: any;
  onChanged: () => Promise<any>;
}) {
  const [open, setOpen] = useState(false),
    [remaining, setRemaining] = useState<number | null>(null),
    [enabled, setEnabled] = useState(false),
    [recovery, setRecovery] = useState<string[]>([]);
  const { busy, error, run } = useTask();
  useEffect(() => {
    api("account-security")
      .then((r) => {
        setRemaining(r.recovery_remaining);
        setEnabled(r.password_enabled);
      })
      .catch(() => setRemaining(null));
  }, [user.id]);
  if (user.auth_provider !== "PASSWORD")
    return (
      <section className="security-settings">
        <h3>
          <KeyRound size={16} /> Mật khẩu riêng cho tài khoản hiện có
        </h3>
        <p className="form-help">
          Thêm mật khẩu để đăng nhập bằng email, giữ nguyên dữ liệu và quyền
          hiện có. Bạn vẫn có thể dùng ChatGPT.
        </p>
        {enabled && !recovery.length ? (
          <p className="learning-notice">
            Tài khoản đã có mật khẩu riêng. Đăng nhập bằng email để quản lý mật
            khẩu.
          </p>
        ) : !recovery.length ? (
          <>
            <button className="text-btn" onClick={() => setOpen(!open)}>
              Thêm mật khẩu riêng
            </button>
            {open && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = Object.fromEntries(new FormData(e.currentTarget));
                  run(async () => {
                    if (f.password !== f.confirm_password)
                      throw new Error("Hai mật khẩu cần giống nhau.");
                    const r = await api("password-enable", {
                      password: f.password,
                    });
                    setRecovery(r.recovery_codes);
                    setEnabled(true);
                  });
                }}
              >
                {error && (
                  <div className="alert" role="alert">
                    {error}
                  </div>
                )}
                <label>
                  Mật khẩu mới
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={15}
                    maxLength={128}
                  />
                </label>
                <label>
                  Nhập lại mật khẩu
                  <input
                    name="confirm_password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={15}
                    maxLength={128}
                  />
                </label>
                <div className="modal-actions">
                  <button className="btn primary" disabled={busy}>
                    Thêm mật khẩu & tạo mã khôi phục
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <>
            <p className="learning-notice">
              Đã thêm mật khẩu. Lưu ngay 5 mã dưới đây; chỉ hiển thị một lần,
              mỗi mã dùng một lần.
            </p>
            <div className="recovery-codes">
              {recovery.map((c) => (
                <code key={c}>{c}</code>
              ))}
            </div>
            <button
              className="btn secondary"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob(
                    [
                      "Cloud study platform — mã khôi phục\n\n" +
                        recovery.join("\n"),
                    ],
                    { type: "text/plain;charset=utf-8" },
                  ),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = "cloud-study-recovery-codes.txt";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Tải mã khôi phục
            </button>
            <div className="modal-actions">
              <button className="btn primary" onClick={() => setRecovery([])}>
                Tôi đã lưu các mã
              </button>
            </div>
          </>
        )}
      </section>
    );
  return (
    <section className="security-settings">
      <h3>
        <KeyRound size={16} /> Bảo mật tài khoản riêng
      </h3>
      <p className="form-help">
        Còn {remaining ?? "…"} mã khôi phục chưa sử dụng. Đổi mật khẩu sẽ kết
        thúc mọi phiên đăng nhập.
      </p>
      <button className="text-btn" onClick={() => setOpen(!open)}>
        {open ? "Ẩn" : "Đổi mật khẩu"}
      </button>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              if (f.password !== f.confirm_password)
                throw new Error("Hai mật khẩu mới cần giống nhau.");
              await api("password-change", f);
              await onChanged();
            });
          }}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <label>
            Mật khẩu hiện tại
            <input
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <label>
            Mật khẩu mới
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={15}
              maxLength={128}
            />
          </label>
          <label>
            Nhập lại mật khẩu mới
            <input
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={15}
              maxLength={128}
            />
          </label>
          <div className="modal-actions">
            <button className="btn primary" disabled={busy}>
              Đổi mật khẩu & đăng nhập lại
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
export function LocalAccountReview() {
  const [data, setData] = useState<any>(null),
    [editing, setEditing] = useState<any>(null);
  const { busy, error, run, setError } = useTask();
  const load = async () => setData(await api("auth-accounts"));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <section className="panel section">
      <div className="panel-heading">
        <div>
          <h2>
            <ShieldCheck size={18} /> Duyệt tài khoản riêng
          </h2>
          <p className="form-help">
            Duyệt thành viên độc lập với xác minh email bằng liên kết. Hiển thị
            tối đa 100 tài khoản gần nhất.
          </p>
        </div>
      </div>
      <div className="advanced-pad">
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {data && !data.accounts.length && (
          <p className="muted">Chưa có tài khoản riêng đăng ký.</p>
        )}
        {data?.accounts.map((a: any) => (
          <div className="advanced-row" key={a.user_id}>
            <div className="advanced-main">
              <h3>{a.name}</h3>
              <p>
                {a.email} ·{" "}
                {a.verified_at ? "Email đã xác minh" : "Email chưa xác minh"} ·{" "}
                {a.status === "PENDING"
                  ? "Chờ duyệt"
                  : a.status === "ACTIVE"
                    ? "Đã duyệt"
                    : "Vô hiệu hóa"}
              </p>
            </div>
            <button
              className="text-btn"
              disabled={busy}
              onClick={() => setEditing(a)}
            >
              {a.status === "ACTIVE" ? "Vô hiệu hóa" : "Duyệt tài khoản"}
            </button>
          </div>
        ))}
      </div>
      {editing && (
        <Dialog
          title={
            editing.status === "ACTIVE"
              ? "Vô hiệu hóa tài khoản"
              : "Duyệt tài khoản"
          }
          onClose={() => setEditing(null)}
        >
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
                await api("auth-approve", {
                  user_id: editing.user_id,
                  version: editing.version,
                  status: editing.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
                  reason,
                });
                setEditing(null);
                await load();
              });
            }}
          >
            <p className="muted">
              {editing.name} · {editing.email}
            </p>
            <label>
              Lý do
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <p className="form-help">
              Các phiên đăng nhập hiện có sẽ kết thúc sau thay đổi.
            </p>
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Xác nhận
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
