"use client";
import { useState, useEffect, useRef } from "react";
import {
  KeyRound,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Download,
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
      } catch (error) {
        setError(
          error instanceof Error &&
            !(error instanceof TypeError) &&
            !(error instanceof SyntaxError)
            ? error.message
            : "Không thể hoàn tất yêu cầu. Vui lòng thử lại.",
        );
      } finally {
        setBusy(false);
        lock.current = false;
      }
    },
  };
}
type AuthMode = "login" | "register" | "recover" | "reset" | "email";

type SignInConfig = {
  passkeys: boolean;
  email_delivery: boolean;
  emailSignIn?: boolean;
};

const authLabels = {
  login: { title: "Đăng nhập", submit: "Đăng nhập" },
  register: { title: "Tạo tài khoản", submit: "Tạo tài khoản" },
  recover: { title: "Dùng mã khôi phục", submit: "Xác minh mã" },
  reset: { title: "Đặt lại mật khẩu", submit: "Lưu mật khẩu mới" },
  email: { title: "Đăng nhập qua email", submit: "Gửi liên kết đăng nhập" },
};

export function AuthPage({
  admin = false,
  onDone,
}: {
  admin?: boolean;
  onDone: () => Promise<unknown>;
}) {
  const [config, setConfig] = useState<SignInConfig | null>(null);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [recoveryGrant, setRecoveryGrant] = useState("");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordMismatch, setPasswordMismatch] = useState(false);
  const [codes, setCodes] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const { busy, error, setError, run } = useTask();

  useEffect(() => {
    setPasskeySupported(supportsPasskeys());
    api("auth-config").then(setConfig).catch(() => {});
  }, [admin]);
  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [mode]);

  const changeMode = (next: AuthMode, notice = "") => {
    focusHeading.current = mode !== next;
    if (next !== "reset") setRecoveryGrant("");
    setPasswordMismatch(false);
    setShowPassword(false);
    setError("");
    setMessage(notice);
    setMode(next);
  };
  const finishRegistration = () => {
    setCodes([]);
    changeMode("login", "Tài khoản của bạn đang chờ quản trị viên duyệt.");
  };
  const signInWithPasskey = () =>
    run(async () => {
      setMessage("");
      const { id, options } = await api("passkey-start", {});
      const credential = await promptPasskey("get", options);
      await api("passkey-finish", { id, credential });
      await onDone();
    });

  const passkeyAvailable = config?.passkeys && passkeySupported;
  const hasOtherMethods = config?.passkeys || config?.emailSignIn;
  const setsPassword = mode === "register" || mode === "reset";
  const labels = authLabels[mode];

  return (
    <>
      <section className="panel auth-page" aria-labelledby="auth-heading">
        <header className="auth-page-heading">
          <h1 id="auth-heading" ref={heading} tabIndex={-1}>
            {admin && mode === "login" ? "Đăng nhập quản trị" : labels.title}
          </h1>
          {mode === "register" && (
            <p>
              {config?.email_delivery && "Hãy xác minh email sau khi đăng ký. "}
              Tài khoản mới cần được duyệt trước khi bạn có thể đăng nhập.
            </p>
          )}
          {mode === "recover" && (
            <>
              <p>Nhập email và một mã khôi phục đã lưu khi đăng ký hoặc trong mục Bảo mật.</p>
              {!config?.email_delivery && !admin && (
                <p>Nếu không còn mã đã lưu, hãy liên hệ quản trị viên để được hướng dẫn.</p>
              )}
            </>
          )}
          {mode === "reset" && <p>Mã đã được xác minh. Hãy đặt mật khẩu mới trong 5 phút.</p>}
          {mode === "email" && (
            <p>Mở liên kết gửi đến địa chỉ email đã xác minh của bạn.</p>
          )}
        </header>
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
          className="auth-form"
          aria-busy={busy}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = Object.fromEntries(new FormData(form));
            if (setsPassword && fields.password !== fields.confirm_password) {
              setError("");
              setPasswordMismatch(true);
              form
                .querySelector<HTMLInputElement>("[name=confirm_password]")
                ?.focus();
              return;
            }
            run(async () => {
              setMessage("");
              if (mode === "login") {
                await api("auth-login", fields);
                await onDone();
              } else if (mode === "register") {
                const result = await api("auth-register", fields);
                setCodes(result.recovery_codes);
              } else if (mode === "recover") {
                const { grant } = await api("auth-recover-verify", fields);
                setEmail(String(fields.email));
                setRecoveryGrant(grant);
                changeMode("reset");
              } else if (mode === "reset") {
                const result = await api("auth-recover", {
                  email,
                  grant: recoveryGrant,
                  password: fields.password,
                });
                changeMode("login", result.message);
              } else {
                const result = await api("auth-email-login-request", {
                  email: fields.email,
                });
                setMessage(result.message);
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
                enterKeyHint="next"
                required
                minLength={2}
                maxLength={80}
              />
            </label>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete={mode === "email" ? "email" : "username"}
                spellCheck={false}
                autoCapitalize="none"
                enterKeyHint={mode === "email" ? "send" : "next"}
                defaultValue={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
              />
            </label>
          )}
          {mode === "recover" && (
            <label>
              Mã khôi phục
              <input
                name="recovery_code"
                autoComplete="one-time-code"
                maxLength={35}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                required
              />
            </label>
          )}
          {(mode === "login" || setsPassword) && (
            <>
              <div className="auth-password">
                <label htmlFor="auth-password">
                  {mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}
                </label>
                {setsPassword && (
                  <p id="auth-password-hint">Dùng từ 15 đến 128 ký tự.</p>
                )}
                <div className="auth-password-entry">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      setsPassword ? "new-password" : "current-password"
                    }
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={setsPassword ? "next" : "go"}
                    aria-describedby={
                      setsPassword ? "auth-password-hint" : undefined
                    }
                    required
                    minLength={setsPassword ? 15 : 1}
                    maxLength={128}
                    onChange={() => setPasswordMismatch(false)}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    aria-controls={
                      setsPassword
                        ? "auth-password auth-confirm-password"
                        : "auth-password"
                    }
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>
              {setsPassword && (
                <label>
                  Nhập lại mật khẩu
                  <input
                    id="auth-confirm-password"
                    name="confirm_password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    minLength={15}
                    maxLength={128}
                    required
                    aria-invalid={passwordMismatch || undefined}
                    aria-describedby={
                      passwordMismatch ? "auth-password-error" : undefined
                    }
                    onChange={() => setPasswordMismatch(false)}
                  />
                  {passwordMismatch && (
                    <span id="auth-password-error" role="alert">
                      Hai mật khẩu chưa khớp.
                    </span>
                  )}
                </label>
              )}
            </>
          )}
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? "Đang xử lý…" : labels.submit}
          </button>
        </form>

        {mode === "login" && hasOtherMethods && (
          <section
            className="auth-methods"
            aria-labelledby="auth-methods-heading"
          >
            <h2 id="auth-methods-heading">Cách đăng nhập khác</h2>
            {passkeyAvailable && (
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={signInWithPasskey}
              >
                <KeyRound size={18} /> Dùng passkey
              </button>
            )}
            {config?.passkeys && !passkeySupported && (
              <p>Passkey cần trình duyệt hỗ trợ WebAuthn và kết nối HTTPS.</p>
            )}
            {config?.emailSignIn && (
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={() => changeMode("email")}
              >
                <Mail size={18} /> Đăng nhập qua email
              </button>
            )}
          </section>
        )}

        {!admin && mode === "login" && (
          <>
            <div className="auth-account-help">
              <EmailAccountActions configured={config?.email_delivery === true} />
              <button
                type="button"
                className="text-btn"
                disabled={busy}
                onClick={() => changeMode("recover")}
              >
                {config?.email_delivery ? "Dùng mã khôi phục" : "Quên mật khẩu?"}
              </button>
            </div>
            <p className="auth-mode-switch">
              Chưa có tài khoản?{" "}
              <button
                type="button"
                className="text-btn"
                disabled={busy}
                onClick={() => changeMode("register")}
              >
                Tạo tài khoản
              </button>
            </p>
          </>
        )}
        {admin && mode === "login" && (
          <button type="button" className="text-btn auth-mode-switch" disabled={busy}
            onClick={() => changeMode("recover")}>
            Dùng mã khôi phục
          </button>
        )}
        {mode !== "login" && (
          <button
            type="button"
            className="text-btn auth-mode-switch"
            disabled={busy}
            onClick={() => changeMode("login")}
          >
            Quay lại đăng nhập
          </button>
        )}
      </section>
      {codes.length > 0 && <RecoveryCodes codes={codes} onDone={finishRegistration} modal />}
    </>
  );
}
function RecoveryCodes({
  codes, onDone, modal = false,
}: {
  codes: string[];
  onDone: () => void;
  modal?: boolean;
}) {
  const [saved, setSaved] = useState(false);
  const content = (
    <>
      <p className="muted">
        Bạn chỉ xem được các mã này một lần. Hãy lưu chúng ở nơi riêng tư.
        Mỗi mã dùng để đặt lại mật khẩu một lần.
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
        <Download size={15} /> Tải mã khôi phục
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
          onClick={onDone}
        >
          Đã lưu mã
        </button>
      </div>
    </>
  );
  return modal ? (
    <Dialog title="Lưu mã khôi phục của bạn" onClose={() => saved && onDone()}>
      {content}
    </Dialog>
  ) : content;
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
    [passkeyAction, setPasskeyAction] = useState<string | null>(null),
    [passkeyStatus, setPasskeyStatus] = useState("loading"),
    [recoveryOpen, setRecoveryOpen] = useState(false),
    [codes, setCodes] = useState<string[]>([]);
  const { busy, error, run, setError } = useTask();
  const loadPasskeys = async () => setCredentials(await api("passkey-list"));
  const loadPasskeySettings = async () => {
    setPasskeyStatus("loading");
    try {
      const config = await api("auth-config");
      if (!config.passkeys) setPasskeyStatus("disabled");
      else {
        await loadPasskeys();
        setPasskeyStatus("ready");
      }
    } catch {
      setPasskeyStatus("error");
    }
  };
  useEffect(() => {
    api("account-security")
      .then((r) => setRemaining(Number(r.recovery_remaining)))
      .catch(() => setRemaining(null));
    void loadPasskeySettings();
  }, [user.id]);
  return (
    <section className="security-settings">
      <h3>
        <KeyRound size={16} /> Bảo mật tài khoản
      </h3>
      <div className="email-actions">
        <h4>Passkey</h4>
        <p>Dùng khóa bảo mật, mã PIN hoặc sinh trắc học để đăng nhập.</p>
        {passkeyStatus === "loading" && <p role="status">Đang tải passkey…</p>}
        {passkeyStatus === "disabled" && <p>Passkey chưa được bật tại địa chỉ này.</p>}
        {passkeyStatus === "error" && (
          <p role="status">
            Không tải được passkey.{" "}
            <button type="button" className="text-btn" onClick={loadPasskeySettings}>Thử lại</button>
          </p>
        )}
        {passkeyStatus === "ready" && !supportsPasskeys() &&
          <p>Hãy mở trang trong trình duyệt hỗ trợ passkey để thêm khóa.</p>}
        {credentials?.map((credential) => (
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
          {credentials && supportsPasskeys() && (
            <button
              type="button"
              className="btn secondary"
              disabled={busy || credentials.length >= 5}
              onClick={() => { setError(""); setPasskeyAction("add"); }}
            >
              Thêm passkey
            </button>
          )}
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
      {!open && error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <div className="email-actions">
        <h4>Mã khôi phục</h4>
        {remaining !== null && <p>Còn {remaining} mã chưa sử dụng.</p>}
        {codes.length > 0 ? (
          <RecoveryCodes codes={codes} onDone={() => setCodes([])} />
        ) : (
          <button type="button" className="btn secondary" disabled={busy}
            aria-expanded={recoveryOpen}
            onClick={() => { setError(""); setRecoveryOpen(!recoveryOpen); }}>
            {recoveryOpen ? "Hủy tạo mã" : "Tạo bộ mã mới"}
          </button>
        )}
        {recoveryOpen && (
          <form onSubmit={(event) => {
            event.preventDefault();
            const current_password = new FormData(event.currentTarget).get("current_password");
            void run(async () => {
              const result = await api("account-recovery-codes", { current_password });
              setCodes(result.recovery_codes);
              setRemaining(result.recovery_codes.length);
              setRecoveryOpen(false);
            });
          }}>
            <p>Tạo bộ mã mới sẽ vô hiệu hóa toàn bộ mã cũ.</p>
            <label>
              Mật khẩu hiện tại
              <input name="current_password" type="password" required
                maxLength={128} autoComplete="current-password" />
            </label>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Đang tạo…" : "Xác nhận tạo mã"}
            </button>
          </form>
        )}
      </div>
      <p>Đổi mật khẩu sẽ kết thúc mọi phiên đăng nhập.</p>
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
