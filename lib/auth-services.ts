import { scrypt, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import {
  emailConfiguration,
  issueEmailToken,
  emailToken,
} from "./email-delivery";
const COOKIE = "__Host-mohoc-session";
const encoder = new TextEncoder();
function randomHex(bytes = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
async function digest(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  )
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
let deriving = false;
function derive(password: string, salt: string) {
  if (deriving) {
    const e: any = new Error(
      "Máy chủ đang xử lý đăng nhập. Hãy thử lại sau vài giây.",
    );
    e.name = "PasswordBusy";
    e.status = 503;
    throw e;
  }
  deriving = true;
  return new Promise<Buffer>((resolve, reject) => {
    try {
      scrypt(
        password,
        salt,
        64,
        { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
        (error, key) => {
          deriving = false;
          if (error) reject(error);
          else resolve(key);
        },
      );
    } catch (e) {
      deriving = false;
      reject(e);
    }
  });
}
let runtimeReady = false;
export async function authRuntimeCheck() {
  if (runtimeReady) return { ok: true, algorithm: "scrypt N32768 r8 p3" };
  try {
    await hashPassword("Runtime probe " + crypto.randomUUID());
    runtimeReady = true;
    return { ok: true, algorithm: "scrypt N32768 r8 p3" };
  } catch {
    return { ok: false, algorithm: "scrypt N32768 r8 p3" };
  }
}
export async function hashPassword(password: string) {
  const salt = randomHex(16),
    key = await derive(password, salt);
  return `scrypt:32768:8:3:${salt}:${key.toString("hex")}`;
}
async function verifyPassword(password: string, stored: string) {
  const parts = stored.split(":");
  if (parts.length !== 6 || parts.slice(0, 4).join(":") !== "scrypt:32768:8:3")
    return false;
  const actual = await derive(password, parts[4]),
    expected = Buffer.from(parts[5], "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
function password(s: any, value: any) {
  if (
    typeof value !== "string" ||
    value.length < 15 ||
    value.length > 128 ||
    new TextEncoder().encode(value).byteLength > 512
  )
    s.fail(
      422,
      "Mật khẩu cần 15–128 ký tự. Có thể dùng một cụm từ dài dễ nhớ.",
    );
  if (
    /^(.)\1+$/.test(value) ||
    ["123456789012345", "passwordpassword", "matkhaumatkhau123"].includes(
      value.toLowerCase(),
    )
  )
    s.fail(422, "Hãy chọn mật khẩu khó đoán hơn.");
  return value;
}
function email(s: any, value: any) {
  const v = s.str(value, 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    s.fail(422, "Địa chỉ email không hợp lệ.");
  return v;
}
function cookie(token: string, age = 604800) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
}
function response(s: any, data: any, sessionCookie?: string, status = 200) {
  const r = s.json(data, status);
  if (sessionCookie) r.headers.set("Set-Cookie", sessionCookie);
  return r;
}
export function hasPasswordSession(req: Request) {
  return (req.headers.get("cookie") || "")
    .split(";")
    .some((v) => v.trim().startsWith(COOKIE + "="));
}
function sessionToken(req: Request) {
  return (
    (req.headers.get("cookie") || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(COOKIE + "="))
      ?.slice(COOKIE.length + 1) || ""
  );
}
async function throttle(
  s: any,
  req: Request,
  kind: string,
  who: string,
  limit: number,
  minutes: number,
) {
  const id = kind + ":" + (await digest(who)),
    expires = new Date(Date.now() + minutes * 60000).toISOString();
  const r = await s.run(
    "INSERT INTO auth_rate_limits(key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN auth_rate_limits.expires_at<=? THEN 1 ELSE auth_rate_limits.attempts+1 END,expires_at=CASE WHEN auth_rate_limits.expires_at<=? THEN excluded.expires_at ELSE auth_rate_limits.expires_at END WHERE auth_rate_limits.expires_at<=? OR auth_rate_limits.attempts<?",
    id,
    expires,
    s.now(),
    s.now(),
    s.now(),
    limit,
  );
  if (!r.meta.changes) s.fail(429, "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
}
async function createSession(s: any, a: any) {
  const token = randomHex(),
    hash = await digest(token);
  await s.run(
    "INSERT INTO auth_sessions VALUES(?,?,?,?,?)",
    hash,
    a.user_id,
    a.version,
    s.now(),
    new Date(Date.now() + 604800000).toISOString(),
  );
  return cookie(token);
}
export async function passwordIdentity(s: any, req: Request) {
  if (!hasPasswordSession(req)) return null;
  const token = sessionToken(req);
  if (!/^[a-f0-9]{64}$/.test(token)) s.fail(401, "Phiên đăng nhập đã hết hạn.");
  const u = await s.one(
    "SELECT m.* FROM auth_sessions x JOIN auth_accounts a ON a.user_id=x.user_id JOIN members m ON m.id=x.user_id WHERE x.token_hash=? AND x.expires_at>? AND a.status='ACTIVE' AND x.credential_version=a.version",
    await digest(token),
    s.now(),
  );
  if (!u)
    s.fail(401, "Phiên đăng nhập đã hết hạn hoặc tài khoản chưa được duyệt.");
  if (u.blocked) s.fail(403, "Tài khoản đã bị tạm khóa.");
  return { ...u, auth_provider: "PASSWORD" };
}
export async function authPublic(s: any, req: Request, path: string[]) {
  if (req.method === "GET" && path[0] === "auth-config")
    return s.json({
      registration: true,
      verification_mode: "ADMIN_APPROVAL",
      recovery_mode: emailConfiguration(s.env)
        ? "EMAIL_AND_RECOVERY_CODES"
        : "RECOVERY_CODES",
      email_delivery: emailConfiguration(s.env),
      runtime: await authRuntimeCheck(),
    });
  if (
    req.method !== "POST" ||
    ![
      "auth-register",
      "auth-login",
      "auth-logout",
      "auth-recover",
      "auth-email-request",
      "auth-email-reset",
      "auth-email-verify",
    ].includes(path[0])
  )
    return null;
  const raw = await req.text();
  if (raw.length > 10000) s.fail(413, "Yêu cầu quá lớn.");
  let b: any;
  try {
    b = JSON.parse(raw);
  } catch {
    return s.fail(400, "JSON không hợp lệ.");
  }
  if (!b || typeof b !== "object" || Array.isArray(b))
    s.fail(400, "Dữ liệu không hợp lệ.");
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (path[0] === "auth-logout") {
    const token = sessionToken(req);
    if (token)
      await s.run(
        "DELETE FROM auth_sessions WHERE token_hash=?",
        await digest(token),
      );
    return response(s, { ok: true }, cookie("", 0));
  }
  if (path[0] === "auth-email-verify") {
    await throttle(s, req, "verify-ip", ip, 20, 10);
    const t = await emailToken(s, b.token, "VERIFY");
    const result = await s
      .db()
      .batch([
        s.statement(
          "INSERT INTO auth_email_verifications(user_id,email,verified_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM email_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at",
          t.user_id,
          t.email,
          s.now(),
          t.token_hash,
          s.now(),
        ),
        s.statement(
          "UPDATE email_tokens SET used_at=? WHERE user_id=? AND purpose='VERIFY' AND used_at IS NULL",
          s.now(),
          t.user_id,
        ),
      ]);
    if (!result[0].meta.changes)
      s.fail(409, "Liên kết vừa được sử dụng hoặc đã hết hạn.");
    return s.json({
      ok: true,
      message:
        "Đã xác minh email. Tài khoản vẫn cần quản trị duyệt trước khi đăng nhập.",
    });
  }
  if (path[0] === "auth-email-reset") {
    await throttle(s, req, "reset-token-ip", ip, 10, 10);
    const t = await emailToken(s, b.token, "RESET"),
      hash = await hashPassword(password(s, b.password));
    const result = await s
      .db()
      .batch([
        s.statement(
          "UPDATE auth_accounts SET password_hash=?,version=version+1 WHERE user_id=? AND version=? AND status='ACTIVE' AND EXISTS(SELECT 1 FROM email_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>?) AND EXISTS(SELECT 1 FROM members WHERE id=? AND blocked=0)",
          hash,
          t.user_id,
          t.version,
          t.token_hash,
          s.now(),
          t.user_id,
        ),
        s.statement(
          "DELETE FROM auth_sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM auth_accounts WHERE user_id=? AND password_hash=?)",
          t.user_id,
          t.user_id,
          hash,
        ),
        s.statement(
          "DELETE FROM email_tokens WHERE user_id=? AND EXISTS(SELECT 1 FROM auth_accounts WHERE user_id=? AND password_hash=?)",
          t.user_id,
          t.user_id,
          hash,
        ),
      ]);
    if (!result[0].meta.changes)
      s.fail(409, "Liên kết vừa được sử dụng hoặc tài khoản đã thay đổi.");
    return response(
      s,
      {
        ok: true,
        message:
          "Đã đổi mật khẩu và kết thúc mọi phiên đăng nhập. Hãy đăng nhập lại.",
      },
      cookie("", 0),
    );
  }
  const address = email(s, b.email);
  if (path[0] === "auth-email-request") {
    await throttle(s, req, "email-ip", ip, 10, 60);
    await throttle(s, req, "email-address", address, 3, 60);
    if (!emailConfiguration(s.env))
      s.fail(
        503,
        "Gửi email chưa được cấu hình. Bạn vẫn có thể dùng mã khôi phục dự phòng.",
      );
    if (!["VERIFY", "RESET"].includes(b.purpose))
      s.fail(422, "Loại yêu cầu không hợp lệ.");
    const a = await s.one(
      "SELECT a.*,m.blocked FROM auth_accounts a JOIN members m ON m.id=a.user_id WHERE a.email=?",
      address,
    );
    if (
      a &&
      !a.blocked &&
      a.status !== "DISABLED" &&
      (b.purpose === "VERIFY" || a.status === "ACTIVE")
    )
      await issueEmailToken(s, req, a, b.purpose);
    return s.json({
      ok: true,
      message:
        "Nếu địa chỉ này có tài khoản phù hợp, hướng dẫn sẽ được gửi qua email. Kiểm tra cả thư rác; bạn vẫn có thể dùng mã khôi phục dự phòng.",
    });
  }
  if (path[0] === "auth-register") {
    await throttle(s, req, "register-ip", ip, 5, 60);
    const name = s.str(b.name, 2, 80),
      pass = password(s, b.password);
    if (
      await s.one(
        "SELECT 1 FROM members m WHERE lower(email)=? AND NOT EXISTS(SELECT 1 FROM auth_accounts a WHERE a.user_id=m.id)",
        address,
      )
    )
      s.fail(
        409,
        "Email đã gắn với tài khoản hiện có. Hãy đăng nhập ChatGPT rồi thêm mật khẩu trong hồ sơ.",
      );
    if (await s.one("SELECT 1 FROM auth_accounts WHERE email=?", address))
      s.fail(
        409,
        "Không thể đăng ký địa chỉ này. Hãy đăng nhập hoặc dùng mã khôi phục.",
      );
    const id = "account:" + s.uid(),
      hash = await hashPassword(pass),
      codes = Array.from({ length: 5 }, () =>
        randomHex(16)
          .match(/.{1,8}/g)!
          .join("-"),
      );
    const hashes = await Promise.all(
      codes.map((c) => digest(c.replace(/-/g, ""))),
    );
    await s
      .db()
      .batch([
        s.statement(
          "INSERT INTO members(id,name,email,role,created_at) VALUES(?,?,?,'LEARNER',?)",
          id,
          name,
          address,
          s.now(),
        ),
        s.statement(
          "INSERT INTO auth_accounts(user_id,email,password_hash,created_at) VALUES(?,?,?,?)",
          id,
          address,
          hash,
          s.now(),
        ),
        ...hashes.map((h) =>
          s.statement(
            "INSERT INTO auth_recovery_codes(user_id,code_hash) VALUES(?,?)",
            id,
            h,
          ),
        ),
      ]);
    const delivery = await issueEmailToken(
      s,
      req,
      { user_id: id, email: address, version: 1 },
      "VERIFY",
    );
    return response(
      s,
      {
        ok: true,
        status: "PENDING",
        recovery_codes: codes,
        email_accepted: delivery.accepted,
        message:
          "Tài khoản đang chờ quản trị duyệt. Lưu các mã khôi phục, mỗi mã chỉ dùng một lần.",
      },
      undefined,
      201,
    );
  }
  await throttle(s, req, "auth-ip", ip, 30, 10);
  await throttle(s, req, "auth-email", address, 8, 10);
  const a = await s.one("SELECT * FROM auth_accounts WHERE email=?", address);
  if (path[0] === "auth-login") {
    if (typeof b.password !== "string" || b.password.length > 128)
      s.fail(401, "Email hoặc mật khẩu không đúng.");
    if (!a) {
      await derive(b.password, "00000000000000000000000000000000");
      s.fail(401, "Email hoặc mật khẩu không đúng.");
    }
    if (!(await verifyPassword(b.password, a.password_hash)))
      s.fail(401, "Email hoặc mật khẩu không đúng.");
    if (a.status !== "ACTIVE")
      s.fail(403, "Tài khoản đang chờ duyệt hoặc đã bị vô hiệu hóa.");
    const member = await s.one(
      "SELECT blocked FROM members WHERE id=?",
      a.user_id,
    );
    if (member.blocked) s.fail(403, "Tài khoản đã bị tạm khóa.");
    return response(s, { ok: true }, await createSession(s, a));
  }
  const pass = password(s, b.password),
    code = String(b.recovery_code || "")
      .replace(/-/g, "")
      .toLowerCase();
  if (!a || !/^[a-f0-9]{32}$/.test(code))
    s.fail(422, "Thông tin khôi phục không hợp lệ.");
  const codeHash = await digest(code);
  if (
    !(await s.one(
      "SELECT 1 FROM auth_recovery_codes WHERE user_id=? AND code_hash=? AND used_at IS NULL",
      a.user_id,
      codeHash,
    ))
  )
    s.fail(422, "Thông tin khôi phục không hợp lệ.");
  const hash = await hashPassword(pass);
  const updated = await s
    .db()
    .batch([
      s.statement(
        "UPDATE auth_accounts SET password_hash=?,version=version+1 WHERE user_id=? AND version=? AND EXISTS(SELECT 1 FROM auth_recovery_codes WHERE user_id=? AND code_hash=? AND used_at IS NULL)",
        hash,
        a.user_id,
        a.version,
        a.user_id,
        codeHash,
      ),
      s.statement(
        "UPDATE auth_recovery_codes SET used_at=? WHERE user_id=? AND code_hash=? AND used_at IS NULL AND EXISTS(SELECT 1 FROM auth_accounts WHERE user_id=? AND password_hash=?)",
        s.now(),
        a.user_id,
        codeHash,
        a.user_id,
        hash,
      ),
      s.statement(
        "DELETE FROM auth_sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM auth_accounts WHERE user_id=? AND password_hash=?)",
        a.user_id,
        a.user_id,
        hash,
      ),
    ]);
  if (!updated[0].meta.changes || !updated[1].meta.changes)
    s.fail(409, "Mã khôi phục đã được dùng hoặc tài khoản vừa thay đổi.");
  return response(
    s,
    { ok: true, message: "Đã đổi mật khẩu và kết thúc mọi phiên đăng nhập." },
    cookie("", 0),
  );
}
export async function authRead(s: any, path: string[], u: any) {
  if (path[0] === "auth-accounts") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên có quyền.");
    return s.json({
      accounts: await s.all(
        "SELECT a.user_id,a.email,a.status,a.approved_at,a.version,a.created_at,m.name,m.blocked,v.verified_at FROM auth_accounts a JOIN members m ON m.id=a.user_id LEFT JOIN auth_email_verifications v ON v.user_id=a.user_id AND v.email=a.email ORDER BY a.created_at DESC LIMIT 100",
      ),
    });
  }
  if (path[0] === "account-security")
    return s.json({
      provider: u.auth_provider || "CHATGPT",
      password_enabled: !!(await s.one(
        "SELECT 1 FROM auth_accounts WHERE user_id=?",
        u.id,
      )),
      email_delivery: emailConfiguration(s.env),
      email_verified: !!(await s.one(
        "SELECT 1 FROM auth_email_verifications v JOIN auth_accounts a ON a.user_id=v.user_id AND a.email=v.email WHERE v.user_id=?",
        u.id,
      )),
      recovery_remaining: (
        await s.one(
          "SELECT count(*) n FROM auth_recovery_codes WHERE user_id=? AND used_at IS NULL",
          u.id,
        )
      ).n,
    });
  return null;
}
export async function authWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] === "password-enable") {
    if (u.auth_provider !== "CHATGPT")
      s.fail(
        403,
        "Chỉ chủ tài khoản đang đăng nhập bằng ChatGPT được thêm mật khẩu.",
      );
    const pass = password(s, b.password),
      address = email(s, u.email);
    if (
      await s.one(
        "SELECT 1 FROM auth_accounts WHERE user_id=? OR email=?",
        u.id,
        address,
      )
    )
      s.fail(409, "Tài khoản hoặc email đã có mật khẩu riêng.");
    const hash = await hashPassword(pass),
      codes = Array.from({ length: 5 }, () =>
        randomHex(16)
          .match(/.{1,8}/g)!
          .join("-"),
      ),
      hashes = await Promise.all(codes.map((c) => digest(c.replace(/-/g, ""))));
    await s
      .db()
      .batch([
        s.statement(
          "INSERT INTO auth_accounts(user_id,email,password_hash,status,approved_by,approved_at,created_at) VALUES(?,?,?,'ACTIVE',?,?,?)",
          u.id,
          address,
          hash,
          u.id,
          s.now(),
          s.now(),
        ),
        ...hashes.map((h) =>
          s.statement(
            "INSERT INTO auth_recovery_codes(user_id,code_hash) VALUES(?,?)",
            u.id,
            h,
          ),
        ),
      ]);
    await s.log(
      u,
      "Chủ tài khoản thêm mật khẩu riêng",
      u.id,
      "Xác thực bằng phiên ChatGPT hiện có",
    );
    return s.json({ ok: true, recovery_codes: codes });
  }
  if (path[0] === "auth-approve") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên có quyền.");
    const a = await s.one(
      "SELECT * FROM auth_accounts WHERE user_id=?",
      s.str(b.user_id),
    );
    if (!a) s.fail(404, "Không tìm thấy tài khoản riêng.");
    s.checkVersion(a, b);
    if (!["ACTIVE", "DISABLED"].includes(b.status))
      s.fail(422, "Trạng thái không hợp lệ.");
    const reason = s.str(b.reason, 5, 1000);
    const r = await s.run(
      "UPDATE auth_accounts SET status=?,approved_by=?,approved_at=?,version=version+1 WHERE user_id=? AND version=?",
      b.status,
      u.id,
      s.now(),
      a.user_id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Tài khoản đã thay đổi.");
    await s.run("DELETE FROM auth_sessions WHERE user_id=?", a.user_id);
    await s.log(
      u,
      b.status === "ACTIVE"
        ? "Duyệt tài khoản riêng (không xác minh email)"
        : "Vô hiệu hóa tài khoản riêng",
      a.user_id,
      reason,
    );
    return s.json({ ok: true });
  }
  if (path[0] === "password-change") {
    const a = await s.one("SELECT * FROM auth_accounts WHERE user_id=?", u.id);
    if (!a) s.fail(422, "Tài khoản này dùng đăng nhập ChatGPT.");
    if (
      typeof b.current_password !== "string" ||
      !(await verifyPassword(b.current_password, a.password_hash))
    )
      s.fail(422, "Mật khẩu hiện tại không đúng.");
    const pass = password(s, b.password);
    const hash = await hashPassword(pass);
    const result = await s
      .db()
      .batch([
        s.statement(
          "UPDATE auth_accounts SET password_hash=?,version=version+1 WHERE user_id=? AND version=?",
          hash,
          u.id,
          a.version,
        ),
        s.statement("DELETE FROM auth_sessions WHERE user_id=?", u.id),
      ]);
    if (!result[0].meta.changes) s.fail(409, "Tài khoản vừa thay đổi.");
    return response(s, { ok: true }, cookie("", 0));
  }
  return null;
}
