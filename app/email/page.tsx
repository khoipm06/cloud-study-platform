"use client";

import { useEffect, useState, type FormEvent } from "react";
import { featureApi as api } from "../features-client";

export default function EmailSignIn() {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    window.history.replaceState(null, "", "/email");
    setToken(/^[a-f0-9]{64}$/.test(fragment) ? fragment : "");
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !token) return;
    const email = new FormData(event.currentTarget).get("email");
    setBusy(true);
    setError("");
    try {
      await api("auth-email-login-confirm", { token, email });
      window.location.replace("/#home");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Chưa thể đăng nhập.");
      setBusy(false);
    }
  }

  return (
    <main id="email-sign-in" className="panel section">
      <h1>Đăng nhập bằng email</h1>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {token ? (
        <form className="form-stack" onSubmit={signIn}>
          <label>
            Email nhận liên kết
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Xác nhận đăng nhập"}
          </button>
        </form>
      ) : (
        token === "" && <p>Liên kết không hợp lệ. Hãy yêu cầu liên kết mới.</p>
      )}
      <a href="/#auth">Về trang đăng nhập</a>
    </main>
  );
}
