import { createHash } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import {
  createSession,
  passwordIdentity,
  sessionToken,
  throttle,
  verifyPassword,
} from "../auth-services";

function origin() {
  if (process.env.PASSKEYS_ENABLED !== "true" || !process.env.APP_ORIGIN)
    return null;
  const url = new URL(process.env.APP_ORIGIN);
  return url.protocol === "https:" || url.hostname === "localhost" ? url : null;
}

const userHandle = (id: string) =>
  new Uint8Array(createHash("sha256").update(id).digest());
const sessionHash = (request: Request) =>
  createHash("sha256").update(sessionToken(request)).digest("hex");
type Action = "register" | "login";

async function saveChallenge(
  s: any,
  action: Action,
  challenge: string,
  session: string,
) {
  const id = s.uid();
  await s
    .db()
    .batch([
      s.statement(
        "DELETE FROM passkey_challenges WHERE expires_at<=?",
        s.now(),
      ),
      s.statement(
        "INSERT INTO passkey_challenges(id,action,challenge,session_hash,expires_at) VALUES(?,?,?,?,?)",
        id,
        action,
        challenge,
        session,
        new Date(Date.now() + 300000).toISOString(),
      ),
    ]);
  return id;
}

async function takeChallenge(
  s: any,
  id: unknown,
  action: Action,
  session: string,
) {
  const row = await s.one(
    "DELETE FROM passkey_challenges WHERE id=? AND action=? AND session_hash=? AND expires_at>? RETURNING challenge",
    s.str(id, 36, 36),
    action,
    session,
    s.now(),
  );
  if (!row) return s.fail(400, "Yêu cầu passkey đã hết hạn. Hãy thử lại.");
  return row.challenge as string;
}

export const passkeys = {
  enabled: () => !!origin(),

  async handle(s: any, req: Request, route: string) {
    const rp = origin();
    if (!rp) return null;
    const routes = [
      "passkey-list",
      "passkey-add",
      "passkey-save",
      "passkey-remove",
      "passkey-start",
      "passkey-finish",
    ];
    if (!routes.includes(route)) return null;
    const accountRoute = !["passkey-start", "passkey-finish"].includes(route);
    const user = accountRoute ? await passwordIdentity(s, req) : null;
    if (accountRoute && !user)
      return s.fail(401, "Đăng nhập để quản lý passkey.");
    if (route === "passkey-list" && req.method === "GET") {
      return s.json(
        await s.all(
          "SELECT id,created_at,last_used_at FROM passkeys WHERE user_id=? AND rp_id=? ORDER BY created_at,id",
          user!.id,
          rp.hostname,
        ),
      );
    }
    if (req.method !== "POST" || route === "passkey-list") return null;
    if (Number(req.headers.get("content-length")) > 65536)
      return s.fail(413, "Yêu cầu passkey quá lớn.");
    const raw = await req.text();
    if (raw.length > 65536) return s.fail(413, "Yêu cầu passkey quá lớn.");
    let body: any;
    try {
      body = JSON.parse(raw);
    } catch {
      return s.fail(400, "Dữ liệu passkey không hợp lệ.");
    }
    if (!body || typeof body !== "object")
      return s.fail(400, "Dữ liệu passkey không hợp lệ.");
    const boundSession = accountRoute ? sessionHash(req) : "";
    if (route === "passkey-add" || route === "passkey-remove") {
      await throttle(s, req, "passkey-settings", user!.id, 10, 10);
      const account = await s.one(
        "SELECT password_hash FROM auth_accounts WHERE user_id=? AND status='ACTIVE'",
        user!.id,
      );
      if (
        !account ||
        typeof body.password !== "string" ||
        body.password.length > 128 ||
        !(await verifyPassword(body.password, account.password_hash))
      )
        return s.fail(401, "Mật khẩu không đúng.");
    }
    if (route === "passkey-remove") {
      const removed = await s.run(
        "DELETE FROM passkeys WHERE id=? AND user_id=? AND rp_id=?",
        s.str(body.id, 1, 2048),
        user!.id,
        rp.hostname,
      );
      if (!removed.meta.changes) return s.fail(404, "Không tìm thấy passkey.");
      return s.json({ ok: true });
    }
    if (route === "passkey-add") {
      const existing = await s.all(
        "SELECT id FROM passkeys WHERE user_id=? AND rp_id=?",
        user!.id,
        rp.hostname,
      );
      if (existing.length >= 5)
        return s.fail(409, "Mỗi tài khoản có thể lưu tối đa 5 passkey.");
      const options = await generateRegistrationOptions({
        rpName: "Cloud Study Platform",
        rpID: rp.hostname,
        userID: userHandle(user!.id),
        userName: user!.email,
        userDisplayName: user!.name,
        attestationType: "none",
        excludeCredentials: existing,
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
      });
      return s.json({
        options,
        id: await saveChallenge(s, "register", options.challenge, boundSession),
      });
    }
    if (route === "passkey-save") {
      const challenge = await takeChallenge(
        s,
        body.id,
        "register",
        boundSession,
      );
      const result = await verifyRegistrationResponse({
        response: body.credential,
        expectedChallenge: challenge,
        expectedOrigin: rp.origin,
        expectedRPID: rp.hostname,
        requireUserVerification: true,
      }).catch(() => null);
      if (!result?.verified || !result.registrationInfo)
        return s.fail(400, "Không xác minh được passkey.");
      const credential = result.registrationInfo.credential;
      const saved = await s.run(
        `INSERT INTO passkeys(id,user_id,rp_id,public_key,counter,transports,created_at)
        SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM passkeys WHERE user_id=? AND rp_id=?)<5
        ON CONFLICT DO NOTHING`,
        credential.id,
        user!.id,
        rp.hostname,
        Buffer.from(credential.publicKey).toString("base64url"),
        credential.counter,
        JSON.stringify(credential.transports ?? []),
        s.now(),
        user!.id,
        rp.hostname,
      );
      if (!saved.meta.changes)
        return s.fail(409, "Passkey này đã được lưu hoặc danh sách đã đầy.");
      return s.json({ ok: true }, 201);
    }
    if (route === "passkey-start") {
      await throttle(
        s,
        req,
        "passkey-start",
        req.headers.get("cf-connecting-ip") || "public",
        120,
        5,
      );
      const options = await generateAuthenticationOptions({
        rpID: rp.hostname,
        userVerification: "required",
      });
      return s.json({
        options,
        id: await saveChallenge(s, "login", options.challenge, ""),
      });
    }
    const challenge = await takeChallenge(s, body.id, "login", "");
    const id = s.str(body.credential?.id, 1, 2048);
    const stored = await s.one(
      "SELECT p.*,a.version FROM passkeys p JOIN auth_accounts a ON a.user_id=p.user_id JOIN members m ON m.id=p.user_id WHERE p.id=? AND p.rp_id=? AND a.status='ACTIVE' AND m.blocked=0",
      id,
      rp.hostname,
    );
    if (!stored)
      return s.fail(404, "Passkey này không còn liên kết với tài khoản.");
    if (
      body.credential?.response?.userHandle !==
      Buffer.from(userHandle(stored.user_id)).toString("base64url")
    )
      return s.fail(401, "Không xác minh được passkey.");
    const result = await verifyAuthenticationResponse({
      response: body.credential,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.hostname,
      requireUserVerification: true,
      credential: {
        id,
        publicKey: Buffer.from(stored.public_key, "base64url"),
        counter: Number(stored.counter),
        transports: JSON.parse(stored.transports),
      },
    }).catch(() => null);
    if (!result?.verified) return s.fail(401, "Không xác minh được passkey.");
    return s.db().transaction(async () => {
      const update = await s.run(
        "UPDATE passkeys SET counter=?,last_used_at=? WHERE id=? AND counter=?",
        result.authenticationInfo.newCounter,
        s.now(),
        id,
        stored.counter,
      );
      if (!update.meta.changes)
        return s.fail(409, "Passkey vừa được sử dụng. Hãy thử lại.");
      const response = s.json({ ok: true });
      response.headers.set("Set-Cookie", await createSession(s, stored));
      return response;
    });
  },
};
