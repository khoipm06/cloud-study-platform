import { fileKind } from "./rules";
async function group(s: any, u: any, courseId: string) {
  const c = await s.course(courseId);
  if (c.hidden || !["PUBLISHED", "ARCHIVED"].includes(c.status))
    s.fail(403, "Nhóm học hiện không khả dụng.");
  await s.access(u, c);
  return c;
}
async function conversation(s: any, u: any, id: string) {
  const c = await s.one(
    "SELECT * FROM conversations WHERE id=? AND (participant_a=? OR participant_b=?)",
    id,
    u.id,
    u.id,
  );
  if (!c) s.fail(404, "Không tìm thấy hội thoại của bạn.");
  await group(s, u, c.course_id);
  return c;
}
async function parent(
  s: any,
  u: any,
  postId: any,
  messageId: any,
  write = false,
) {
  if (!!postId === !!messageId)
    s.fail(422, "Hãy đính kèm tệp vào một bài viết hoặc một tin nhắn.");
  if (postId) {
    const p = await s.one(
      "SELECT * FROM discussion_posts WHERE id=?",
      s.str(postId),
    );
    if (!p || p.deleted || p.hidden)
      s.fail(410, "Bài viết không còn khả dụng.");
    await group(s, u, p.course_id);
    if (write && p.user_id !== u.id)
      s.fail(403, "Chỉ tác giả được đính kèm tệp.");
    return { course_id: p.course_id, post_id: p.id, message_id: null };
  }
  const m = await s.one(
    "SELECT * FROM direct_messages WHERE id=? AND deleted=0",
    s.str(messageId),
  );
  if (!m) s.fail(410, "Tin nhắn không còn khả dụng.");
  const c = await conversation(s, u, m.conversation_id);
  if (write && m.sender_id !== u.id)
    s.fail(403, "Chỉ người gửi được đính kèm tệp.");
  return { course_id: c.course_id, post_id: null, message_id: m.id };
}
export async function attachmentContext(
  s: any,
  u: any,
  postId: any,
  messageId: any,
  write = false,
) {
  return parent(s, u, postId, messageId, write);
}
export async function socialRead(s: any, req: Request, path: string[], u: any) {
  const p = new URL(req.url).searchParams;
  if (path[0] === "community-people" && path[1]) {
    const c = await group(s, u, path[1]);
    const q = (p.get("q") || "").slice(0, 80);
    return s.json({
      people: await s.all(
        "SELECT id,name,role FROM members m WHERE blocked=0 AND dm_enabled=1 AND id<>? AND (id=? OR EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=m.id AND e.course_id=?)) AND name LIKE ? ORDER BY name LIMIT 30",
        u.id,
        c.owner_id,
        c.id,
        "%" + q + "%",
      ),
    });
  }
  if (path[0] === "conversations") {
    return s.json({
      conversations: await s.all(
        "SELECT c.*,x.title course_title,m.name peer_name,m.id peer_id,(SELECT count(*) FROM direct_messages d WHERE d.conversation_id=c.id AND d.sender_id<>? AND d.read_at IS NULL AND d.deleted=0) unread FROM conversations c JOIN courses x ON x.id=c.course_id JOIN members m ON m.id=CASE WHEN c.participant_a=? THEN c.participant_b ELSE c.participant_a END WHERE (c.participant_a=? OR c.participant_b=?) AND x.hidden=0 ORDER BY c.last_message_at DESC LIMIT 100",
        u.id,
        u.id,
        u.id,
        u.id,
      ),
    });
  }
  if (path[0] === "messages" && path[1]) {
    const c = await conversation(s, u, path[1]),
      peer = c.participant_a === u.id ? c.participant_b : c.participant_a,
      page = Math.max(
        1,
        Math.min(10000, Math.floor(Number(p.get("page"))) || 1),
      );
    const blocked = !!(await s.one(
      "SELECT 1 FROM conversation_blocks WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?)",
      u.id,
      peer,
      peer,
      u.id,
    ));
    return s.json({
      conversation: c,
      peer: await s.one(
        "SELECT id,name,dm_enabled FROM members WHERE id=?",
        peer,
      ),
      blocked,
      blocked_by_me: !!(await s.one(
        "SELECT 1 FROM conversation_blocks WHERE user_id=? AND blocked_user_id=?",
        u.id,
        peer,
      )),
      page,
      total: (
        await s.one(
          "SELECT count(*) n FROM direct_messages WHERE conversation_id=?",
          c.id,
        )
      ).n,
      messages: (
        await s.all(
          `SELECT m.id,m.sender_id,CASE WHEN m.deleted=1 THEN NULL ELSE m.body END body,
                  m.deleted,m.version,m.created_at,m.read_at,
                  CASE WHEN m.deleted=0 AND EXISTS(
                    SELECT 1 FROM community_files f WHERE f.message_id=m.id AND f.status<>'DETACHED'
                  ) THEN 1 ELSE 0 END has_attachments
           FROM direct_messages m WHERE m.conversation_id=?
           ORDER BY m.created_at DESC,m.id DESC LIMIT 20 OFFSET ?`,
          c.id,
          (page - 1) * 20,
        )
      ).reverse(),
    });
  }
  if (path[0] === "attachments") {
    await parent(s, u, p.get("post_id"), p.get("message_id"));
    return s.json({
      files: await s.all(
        "SELECT id,name,mime,size,status,owner_id,scan_result,review_reason,version FROM community_files WHERE (post_id=? OR message_id=?) AND status<>'DETACHED' ORDER BY created_at",
        p.get("post_id"),
        p.get("message_id"),
      ),
    });
  }
  if (
    ["community-file", "community-file-review"].includes(path[0]) &&
    path[1]
  ) {
    const f = await s.one("SELECT * FROM community_files WHERE id=?", path[1]);
    if (!f) s.fail(404, "Không tìm thấy tệp.");
    if (path[0] === "community-file-review") {
      if (u.role !== "ADMIN")
        s.fail(403, "Chỉ quản trị viên được xem tệp cách ly.");
    } else {
      await parent(s, u, f.post_id, f.message_id);
      if (f.status !== "READY")
        s.fail(403, "Tệp chưa được duyệt hoặc đã bị gỡ.");
    }
    if (s.env.BUCKET.download)
      return Response.redirect(
        await s.env.BUCKET.download(f.object_key, f.name, f.mime),
        303,
      );
    const obj = await s.env.BUCKET.get(f.object_key);
    if (!obj) s.fail(404, "Tệp không còn khả dụng.");
    return new Response(obj.body, {
      headers: {
        "Content-Type": f.mime,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  }
  if (path[0] === "file-reviews") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên có quyền.");
    return s.json({
      scanner_configured: !!s.env.AV_SCAN_URL,
      files: await s.all(
        "SELECT f.id,f.name,f.mime,f.size,f.status,f.version,f.created_at,f.scan_result,m.name owner_name FROM community_files f JOIN members m ON m.id=f.owner_id WHERE f.status IN('PENDING','REJECTED') ORDER BY f.created_at LIMIT 50",
      ),
    });
  }
  return null;
}
export async function socialUpload(s: any, req: Request, u: any) {
  if (Number(req.headers.get("content-length") || 0) > 6 * 1024 * 1024)
    s.fail(413, "Tệp tối đa 5 MiB.");
  const form = await req.formData(),
    context = await parent(
      s,
      u,
      form.get("post_id"),
      form.get("message_id"),
      true,
    ),
    f = form.get("file");
  if (!(f instanceof File) || f.size > 5 * 1024 * 1024 || f.size === 0)
    return s.fail(422, "Chọn PDF, PNG hoặc JPEG tối đa 5 MiB.");
  const bytes = new Uint8Array(await f.arrayBuffer()),
    mime = fileKind(bytes),
    ext = f.name.toLowerCase().split(".").pop();
  if (
    !mime ||
    !(mime === "application/pdf"
      ? ext === "pdf"
      : mime === "image/png"
        ? ext === "png"
        : ["jpg", "jpeg"].includes(ext || ""))
  )
    s.fail(422, "Định dạng hoặc chữ ký tệp không hợp lệ.");
  const n = await s.one(
    "SELECT count(*) n FROM community_files WHERE (post_id=? OR message_id=?) AND status<>'DETACHED'",
    context.post_id,
    context.message_id,
  );
  if (n.n >= 3) s.fail(422, "Tối đa ba tệp mỗi bài viết hoặc tin nhắn.");
  if (
    (
      await s.one(
        "SELECT count(*) n FROM community_files WHERE owner_id=? AND created_at>?",
        u.id,
        new Date(Date.now() - 86400000).toISOString(),
      )
    ).n >= 20
  )
    s.fail(429, "Tối đa 20 tệp cộng đồng mỗi ngày.");
  const id = s.uid(),
    key = "community/" + id;
  await s.env.BUCKET.put(key, bytes);
  try {
    await s.run(
      "INSERT INTO community_files(id,course_id,owner_id,post_id,message_id,object_key,name,mime,size,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
      id,
      context.course_id,
      u.id,
      context.post_id,
      context.message_id,
      key,
      f.name.slice(0, 200),
      mime,
      f.size,
      s.now(),
    );
  } catch (e) {
    await s.env.BUCKET.delete(key);
    throw e;
  }
  return s.json({ id, status: "PENDING" }, 201);
}
export async function socialWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] === "conversation-start") {
    const c = await group(s, u, s.str(b.course_id)),
      peer = await s.one("SELECT * FROM members WHERE id=?", s.str(b.peer_id));
    if (
      !peer ||
      peer.blocked ||
      !peer.dm_enabled ||
      !u.dm_enabled ||
      peer.id === u.id
    )
      s.fail(422, "Không thể mở hội thoại với người này.");
    if (
      peer.id !== c.owner_id &&
      !(await s.one(
        "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
        peer.id,
        c.id,
      ))
    )
      s.fail(403, "Người nhận không thuộc nhóm học.");
    if (
      await s.one(
        "SELECT 1 FROM conversation_blocks WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?)",
        u.id,
        peer.id,
        peer.id,
        u.id,
      )
    )
      s.fail(403, "Hội thoại đang bị chặn.");
    const [a, z] = [u.id, peer.id].sort();
    await s.run(
      "INSERT OR IGNORE INTO conversations VALUES(?,?,?,?,?,?)",
      s.uid(),
      c.id,
      a,
      z,
      s.now(),
      s.now(),
    );
    return s.json(
      await s.one(
        "SELECT * FROM conversations WHERE course_id=? AND participant_a=? AND participant_b=?",
        c.id,
        a,
        z,
      ),
    );
  }
  if (path[0] === "message-send") {
    const c = await conversation(s, u, s.str(b.conversation_id)),
      peer = c.participant_a === u.id ? c.participant_b : c.participant_a,
      body = s.str(b.body, 1, 5000),
      id = s.str(b.request_id, 36, 36);
    if (!/^[a-f0-9-]{36}$/i.test(id)) s.fail(422, "Mã yêu cầu không hợp lệ.");
    const existing = await s.one(
      "SELECT id FROM direct_messages WHERE id=? AND conversation_id=? AND sender_id=?",
      id,
      c.id,
      u.id,
    );
    if (existing) return s.json(existing);
    const r = await s
      .db()
      .batch([
        s.statement(
          "INSERT OR IGNORE INTO direct_messages(id,conversation_id,sender_id,body,created_at) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM direct_messages WHERE sender_id=? AND created_at>?)<5 AND EXISTS(SELECT 1 FROM members WHERE id=? AND dm_enabled=1 AND blocked=0) AND EXISTS(SELECT 1 FROM members WHERE id=? AND dm_enabled=1 AND blocked=0) AND NOT EXISTS(SELECT 1 FROM conversation_blocks WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?))",
          id,
          c.id,
          u.id,
          body,
          s.now(),
          u.id,
          new Date(Date.now() - 60000).toISOString(),
          u.id,
          peer,
          u.id,
          peer,
          peer,
          u.id,
        ),
        s.statement(
          "UPDATE conversations SET last_message_at=? WHERE id=? AND EXISTS(SELECT 1 FROM direct_messages WHERE id=?)",
          s.now(),
          c.id,
          id,
        ),
      ]);
    if (!r[0].meta.changes)
      s.fail(
        429,
        "Không thể gửi tin nhắn. Cuộc trò chuyện có thể đang bị chặn, người nhận đã tắt nhận tin hoặc bạn đã gửi quá 5 tin trong một phút.",
      );
    return s.json({ id }, 201);
  }
  if (path[0] === "message-read") {
    const c = await conversation(s, u, s.str(b.conversation_id));
    await s.run(
      "UPDATE direct_messages SET read_at=? WHERE conversation_id=? AND sender_id<>? AND read_at IS NULL",
      s.now(),
      c.id,
      u.id,
    );
    return s.json({ ok: true });
  }
  if (path[0] === "message-delete") {
    const m = await s.one(
      "SELECT * FROM direct_messages WHERE id=? AND sender_id=?",
      s.str(b.id),
      u.id,
    );
    if (!m) s.fail(404, "Không tìm thấy tin nhắn của bạn.");
    await conversation(s, u, m.conversation_id);
    s.checkVersion(m, b);
    const r = await s.run(
      "UPDATE direct_messages SET deleted=1,body='',version=version+1 WHERE id=? AND sender_id=? AND version=? AND deleted=0",
      m.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Tin nhắn đã thay đổi.");
    return s.json({ ok: true });
  }
  if (path[0] === "message-block") {
    const c = await conversation(s, u, s.str(b.conversation_id)),
      peer = c.participant_a === u.id ? c.participant_b : c.participant_a;
    if (typeof b.blocked !== "boolean") s.fail(422, "Trạng thái không hợp lệ.");
    if (b.blocked)
      await s.run(
        "INSERT OR IGNORE INTO conversation_blocks VALUES(?,?,?)",
        u.id,
        peer,
        s.now(),
      );
    else
      await s.run(
        "DELETE FROM conversation_blocks WHERE user_id=? AND blocked_user_id=?",
        u.id,
        peer,
      );
    return s.json({ ok: true });
  }
  if (path[0] === "message-preference") {
    if (typeof b.enabled !== "boolean") s.fail(422, "Trạng thái không hợp lệ.");
    await s.run(
      "UPDATE members SET dm_enabled=?,version=version+1 WHERE id=?",
      b.enabled ? 1 : 0,
      u.id,
    );
    return s.json({ ok: true });
  }
  if (path[0] === "community-file-delete") {
    const f = await s.one(
      "SELECT * FROM community_files WHERE id=? AND owner_id=?",
      s.str(b.id),
      u.id,
    );
    if (!f) s.fail(404, "Không tìm thấy tệp của bạn.");
    await parent(s, u, f.post_id, f.message_id, true);
    s.checkVersion(f, b);
    const r = await s.run(
      "UPDATE community_files SET status='DETACHED',detached_at=?,version=version+1 WHERE id=? AND owner_id=? AND version=? AND status<>'DETACHED'",
      s.now(),
      f.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Tệp vừa thay đổi.");
    return s.json({ ok: true });
  }
  if (path[0] === "community-file-review") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên được duyệt tệp.");
    const reason = s.str(b.reason, 5, 1000);
    if (!["READY", "REJECTED"].includes(b.status))
      s.fail(422, "Trạng thái không hợp lệ.");
    const f = await s.one(
      "SELECT * FROM community_files WHERE id=?",
      s.str(b.id),
    );
    if (!f) s.fail(404, "Không tìm thấy tệp.");
    s.checkVersion(f, b);
    const r = await s.run(
      "UPDATE community_files SET status=?,reviewed_by=?,review_reason=?,scan_result=?,version=version+1 WHERE id=? AND version=? AND status='PENDING'",
      b.status,
      u.id,
      reason,
      b.status === "READY" ? "MANUAL_APPROVED" : "MANUAL_REJECTED",
      f.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Tệp không còn chờ duyệt.");
    await s.log(u, "Duyệt thủ công tệp cộng đồng", f.id, reason);
    return s.json({ ok: true });
  }
  return null;
}
export async function scanPendingFiles(s: any) {
  if (!s.env.AV_SCAN_URL) return { configured: false, scanned: 0 };
  let url: URL;
  try {
    url = new URL(s.env.AV_SCAN_URL);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error();
  } catch {
    return {
      configured: true,
      scanned: 0,
      error: "Cấu hình scanner không hợp lệ.",
    };
  }
  let count = 0;
  for (const f of await s.all(
    "SELECT * FROM community_files WHERE status='PENDING' ORDER BY created_at LIMIT 3",
  )) {
    try {
      const obj = await s.env.BUCKET.get(f.object_key);
      if (!obj) continue;
      const bytes = await obj.arrayBuffer(),
        hash = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        )
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("");
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-SHA256": hash,
          ...(s.env.AV_SCAN_TOKEN
            ? { Authorization: "Bearer " + s.env.AV_SCAN_TOKEN }
            : {}),
        },
        body: bytes,
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
      if (!response.ok) continue;
      const raw = await response.text();
      if (raw.length > 8192) continue;
      const result: any = JSON.parse(raw);
      if (typeof result.clean !== "boolean" || result.sha256 !== hash) continue;
      const r = await s.run(
        "UPDATE community_files SET status=?,scan_result=?,review_reason=?,version=version+1 WHERE id=? AND version=? AND status='PENDING'",
        result.clean ? "READY" : "REJECTED",
        result.clean ? "SCANNER_CLEAN" : "SCANNER_DETECTED",
        String(result.engine || "Scanner").slice(0, 100),
        f.id,
        f.version,
      );
      count += r.meta.changes;
    } catch {
      continue;
    }
  }
  return { configured: true, scanned: count };
}
