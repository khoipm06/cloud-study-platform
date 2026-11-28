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

function supportsPasskeys() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    !!window.PublicKeyCredential
  );
}

async function promptPasskey(kind: "get" | "create", options: any) {
  if (!supportsPasskeys())
    throw new Error("Trình duyệt này chưa hỗ trợ passkey.");
  if (
    (kind === "get" && !PublicKeyCredential.parseRequestOptionsFromJSON) ||
    (kind === "create" && !PublicKeyCredential.parseCreationOptionsFromJSON) ||
    !PublicKeyCredential.prototype.toJSON
  )
    await import("webauthn-polyfills");
  try {
    const credential =
      kind === "get"
        ? await navigator.credentials.get({
            publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
          })
        : await navigator.credentials.create({
            publicKey:
              PublicKeyCredential.parseCreationOptionsFromJSON(options),
          });
    if (!(credential instanceof PublicKeyCredential))
      throw new Error("Không nhận được passkey.");
    return credential.toJSON();
  } catch (error) {
    if (
      error instanceof DOMException &&
      ["NotAllowedError", "AbortError"].includes(error.name)
    )
      throw new Error("Bạn đã hủy hoặc yêu cầu passkey đã hết thời gian.");
    if (error instanceof DOMException && error.name === "InvalidStateError")
      throw new Error("Thiết bị này đã có passkey cho tài khoản.");
    throw error;
  }
}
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
  const [passkeySupported, setPasskeySupported] = useState(false);
  useEffect(() => {
    setPasskeySupported(supportsPasskeys());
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
            {mode === "login" && config?.passkeys && passkeySupported && (
              <button
                type="button"
                className="text-btn"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const { id, options } = await api("passkey-start", {});
                    const credential = await promptPasskey("get", options);
                    await api("passkey-finish", { id, credential });
                    await onDone();
                  })
                }
              >
                <ShieldCheck size={14} /> Đăng nhập bằng passkey
              </button>
            )}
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
    [credentials, setCredentials] = useState<
      { id: string; created_at: string }[] | null
    >(null),
    [passkeyAction, setPasskeyAction] = useState<string | null>(null);
  const { busy, error, run } = useTask();
  const loadPasskeys = async () => setCredentials(await api("passkey-list"));
  useEffect(() => {
    api("account-security")
      .then((r) => setRemaining(r.recovery_remaining))
      .catch(() => setRemaining(null));
    if (supportsPasskeys())
      api("auth-config")
        .then((config) => config.passkeys && loadPasskeys())
        .catch(() => {});
  }, [user.id]);
  return (
    <section className="security-settings">
      <h3>
        <KeyRound size={16} /> Bảo mật tài khoản riêng
      </h3>
      {credentials && (
        <div className="email-actions">
          <h4>Passkey</h4>
          <p className="form-help">
            Dùng khóa bảo mật, mã PIN hoặc sinh trắc học của thiết bị để đăng
            nhập.
          </p>
          {credentials.map((credential) => (
            <div key={credential.id}>
              <span>
                Đã thêm ngày{" "}
                {new Date(credential.created_at).toLocaleDateString("vi-VN")}
              </span>{" "}
              <button
                type="button"
                className="text-btn"
                disabled={busy}
                onClick={() => setPasskeyAction(credential.id)}
              >
                Xóa
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn secondary"
            disabled={busy || credentials.length >= 5}
            onClick={() => setPasskeyAction("add")}
          >
            Thêm passkey
          </button>
          {passkeyAction && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const password = new FormData(event.currentTarget).get(
                  "password",
                );
                run(async () => {
                  if (passkeyAction === "add") {
                    const { id, options } = await api("passkey-add", {
                      password,
                    });
                    const credential = await promptPasskey("create", options);
                    await api("passkey-save", { id, credential });
                  } else
                    await api("passkey-remove", {
                      id: passkeyAction,
                      password,
                    });
                  setPasskeyAction(null);
                  await loadPasskeys();
                });
              }}
            >
              <label>
                Mật khẩu hiện tại
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              <button type="submit" className="btn primary" disabled={busy}>
                {passkeyAction === "add" ? "Tiếp tục" : "Xóa passkey"}
              </button>
              <button
                type="button"
                className="text-btn"
                disabled={busy}
                onClick={() => setPasskeyAction(null)}
              >
                Hủy
              </button>
            </form>
          )}
        </div>
      )}
      {!open && error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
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
