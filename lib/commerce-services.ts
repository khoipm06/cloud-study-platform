const escapeHtml = (v: any) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export async function commercePublic(s: any, req: Request, path: string[]) {
  if (req.method === "GET" && path[0] === "certificate-verify" && path[1]) {
    const c = await s.one(
      "SELECT id,learner_name,course_title,score,required_count,issued_at,revoked_at FROM certificates WHERE id=? AND shared=1",
      path[1],
    );
    if (!c)
      s.fail(404, "Chứng nhận không tồn tại hoặc chưa được chia sẻ công khai.");
    return s.json(c);
  }
  if (
    [
      "vnpay-ipn",
      "vnpay-return",
      "payments",
      "payment-create",
      "payment-simulate",
    ].includes(path[0])
  )
    return s.json(
      { error: "Mua khóa học và xem giao dịch tại Ví VND mô phỏng." },
      410,
    );
  return null;
}
async function certificateEligibility(s: any, u: any, c: any) {
  await s.access(u, c);
  const enrollment = await s.one(
    "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
    u.id,
    c.id,
  );
  if (!enrollment) s.fail(403, "Bạn cần tham gia khóa học trước khi nhận chứng nhận.");
  const progress = await s.one(
    "SELECT count(*) total,sum(CASE WHEN EXISTS(SELECT 1 FROM completions x WHERE x.user_id=? AND x.lesson_id=l.id) THEN 1 ELSE 0 END) completed FROM lessons l WHERE l.course_id=? AND l.required=1",
    u.id,
    c.id,
  );
  const score = (
    await s.one(
      "SELECT max(score) score FROM(SELECT score FROM attempts WHERE user_id=? AND course_id=? AND status='SUBMITTED' UNION ALL SELECT score FROM named_quiz_attempts WHERE user_id=? AND course_id=? AND status='SUBMITTED')",
      u.id,
      c.id,
      u.id,
      c.id,
    )
  ).score;
  if (
    !progress.total ||
    progress.completed !== progress.total ||
    score === null ||
    score < 70
  )
    s.fail(
      422,
      "Cần hoàn thành mọi bài bắt buộc và đạt ít nhất 70/100 ở một quiz của khóa.",
    );
  return { score, required_count: progress.total };
}
function certificateHtml(c: any) {
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chứng nhận hoàn thành — Cloud study platform</title><link rel="stylesheet" href="/fonts/typography.css"><style>body{font-family:'Cloud Study Sans','Segoe UI',Arial,sans-serif;background:#f6f8f2;color:#254b3e;padding:36px}.paper{border:7px double #7a9461;background:white;max-width:900px;margin:20px auto;padding:65px 40px;text-align:center}h1{font-size:34px;line-height:1.4}h2{font-size:30px}h3{font-size:23px}p{line-height:1.9}small{display:block;margin-top:25px;font-size:11px;overflow-wrap:anywhere}.actions{text-align:center}@media print{body{background:white;padding:0}.actions{display:none}.paper{padding:45px 20px;break-inside:avoid}}</style><div class="paper"><p>Cloud study platform</p><h1>CHỨNG NHẬN HOÀN THÀNH</h1><p>Trao cho</p><h2>${escapeHtml(c.learner_name)}</h2><p>Đã hoàn thành khóa học</p><h3>${escapeHtml(c.course_title)}</h3><p>${c.required_count} bài bắt buộc · Điểm quiz: ${c.score}/100<br>Ngày cấp: ${escapeHtml(new Date(c.issued_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }))}</p>${c.revoked_at ? "<p>CHỨNG NHẬN ĐÃ BỊ THU HỒI</p>" : ""}<small>Mã: ${escapeHtml(c.id)}<br>Chứng nhận hoàn thành khóa học trên Cloud study platform; đây không phải văn bằng hay chứng chỉ nghề nghiệp được công nhận.</small></div><p class="actions">Chọn In trên trình duyệt để lưu chứng nhận dưới dạng PDF.</p></html>`;
}
export async function commerceRead(
  s: any,
  req: Request,
  path: string[],
  u: any,
) {
  if (path[0] === "certificates") {
    if (path[1]) {
      const c = await s.one(
        "SELECT * FROM certificates WHERE id=? AND user_id=?",
        path[1],
        u.id,
      );
      if (!c) s.fail(404, "Không tìm thấy chứng nhận của bạn.");
      return new Response(certificateHtml(c), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        },
      });
    }
    return s.json({
      certificates: await s.all(
        "SELECT * FROM certificates WHERE user_id=? ORDER BY issued_at DESC LIMIT 100",
        u.id,
      ),
    });
  }
  if (path[0] === "certificate-admin") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên có quyền.");
    return s.json({
      certificates: await s.all(
        "SELECT * FROM certificates ORDER BY issued_at DESC LIMIT 100",
      ),
    });
  }
  return null;
}
export async function commerceWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] === "course-price") {
    const c = await s.course(s.str(b.course_id));
    s.assertEditable(u, c);
    s.checkVersion(c, b);
    if (
      !Number.isInteger(b.price_vnd) ||
      b.price_vnd < 0 ||
      b.price_vnd > 100000000 ||
      (b.price_vnd > 0 && b.price_vnd < 10000)
    )
      s.fail(422, "Giá cần là 0 hoặc từ 10.000 đến 100.000.000 VND.");
    const r = await s.run(
      "UPDATE courses SET price_vnd=?,version=version+1 WHERE id=? AND version=?",
      b.price_vnd,
      c.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Khóa học vừa thay đổi.");
    await s.log(
      u,
      "Cập nhật giá khóa học",
      c.id,
      String(b.price_vnd) + " VND (mô phỏng)",
    );
    return s.json({ ok: true });
  }
  if (path[0] === "certificate-issue") {
    const c = await s.course(s.str(b.course_id)),
      eligible = await certificateEligibility(s, u, c);
    await s.run(
      "INSERT OR IGNORE INTO certificates(id,user_id,course_id,learner_name,course_title,score,required_count,issued_at) VALUES(?,?,?,?,?,?,?,?)",
      s.uid(),
      u.id,
      c.id,
      u.name,
      c.title,
      eligible.score,
      eligible.required_count,
      s.now(),
    );
    return s.json(
      await s.one(
        "SELECT * FROM certificates WHERE user_id=? AND course_id=?",
        u.id,
        c.id,
      ),
    );
  }
  if (path[0] === "certificate-share") {
    const c = await s.one(
      "SELECT * FROM certificates WHERE id=? AND user_id=?",
      s.str(b.id),
      u.id,
    );
    if (!c) s.fail(404, "Không tìm thấy chứng nhận.");
    s.checkVersion(c, b);
    if (typeof b.shared !== "boolean")
      s.fail(422, "Lựa chọn chia sẻ không hợp lệ.");
    const r = await s.run(
      "UPDATE certificates SET shared=?,version=version+1 WHERE id=? AND user_id=? AND version=?",
      b.shared ? 1 : 0,
      c.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Chứng nhận đã thay đổi.");
    return s.json({ ok: true });
  }
  if (path[0] === "certificate-revoke") {
    if (u.role !== "ADMIN") s.fail(403, "Chỉ quản trị viên được thu hồi.");
    const reason = s.str(b.reason, 5, 1000),
      c = await s.one("SELECT * FROM certificates WHERE id=?", s.str(b.id));
    if (!c) s.fail(404, "Không tìm thấy chứng nhận.");
    s.checkVersion(c, b);
    const r = await s.run(
      "UPDATE certificates SET revoked_at=?,revocation_reason=?,version=version+1 WHERE id=? AND version=? AND revoked_at IS NULL",
      s.now(),
      reason,
      c.id,
      b.version,
    );
    if (!r.meta.changes) s.fail(409, "Chứng nhận đã thay đổi hoặc bị thu hồi.");
    await s.log(u, "Thu hồi chứng nhận", c.id, reason);
    return s.json({ ok: true });
  }
  return null;
}
