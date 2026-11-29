const amountLimit = 1_000_000;
const pageSize = 20;

export async function walletTopupsRead(
  s: any,
  req: Request,
  path: string[],
  u: any,
) {
  if (path[0] === "wallet-topups") {
    return s.json({
      rows: await s.all(
        "SELECT id,amount_vnd,status,created_at,decided_at,reason FROM wallet_topups WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 20",
        u.id,
      ),
    });
  }
  if (path[0] !== "admin" || path[1] !== "wallet-topups") return null;
  if (u.role !== "ADMIN") s.fail(403, "Tài khoản cần quyền quản trị.");
  const params = new URL(req.url).searchParams;
  const status = params.get("status") || "PENDING";
  if (!["PENDING", "APPROVED", "REJECTED"].includes(status))
    s.fail(422, "Trạng thái yêu cầu không hợp lệ.");
  const page = Number(params.get("page") || "1");
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000)
    s.fail(422, "Số trang không hợp lệ.");
  const rows = await s.all(
    `SELECT t.id,t.amount_vnd,t.status,t.created_at,t.decided_at,t.reason,m.name,m.email
     FROM wallet_topups t JOIN members m ON m.id=t.user_id
     WHERE t.status=? ORDER BY t.created_at DESC,t.id DESC LIMIT ? OFFSET ?`,
    status,
    pageSize + 1,
    (page - 1) * pageSize,
  );
  return s.json({
    rows: rows.slice(0, pageSize),
    has_next: rows.length > pageSize,
  });
}

export async function walletTopupsWrite(
  s: any,
  path: string[],
  u: any,
  b: any,
) {
  if (path[0] === "wallet-topups") {
    const requestId = s.str(b.request_id, 36, 36).toLowerCase();
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(requestId))
      s.fail(422, "Mã yêu cầu không hợp lệ.");
    const amount = b.amount_vnd;
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > amountLimit)
      s.fail(422, "Nhập số tiền từ 1 đến 1.000.000 VND.");
    const result = await s.run(
      `INSERT OR IGNORE INTO wallet_topups(id,user_id,request_id,amount_vnd,created_at)
       SELECT ?,id,?,?,? FROM members WHERE id=? AND blocked=0`,
      s.uid(),
      requestId,
      amount,
      s.now(),
      u.id,
    );
    const row = await s.one(
      "SELECT id,amount_vnd,status,created_at,decided_at,reason FROM wallet_topups WHERE user_id=? AND request_id=?",
      u.id,
      requestId,
    );
    if (!row) s.fail(409, "Bạn đang có một yêu cầu chờ duyệt.");
    if (row.amount_vnd !== amount)
      s.fail(409, "Mã yêu cầu đã gắn với một số tiền khác.");
    return s.json({ row }, result.meta.changes ? 201 : 200);
  }
  if (path[0] !== "admin" || path[1] !== "wallet-topups") return null;
  if (u.role !== "ADMIN") s.fail(403, "Tài khoản cần quyền quản trị.");
  const id = s.str(b.id, 1, 120);
  if (!["APPROVED", "REJECTED"].includes(b.status))
    s.fail(422, "Hãy chọn duyệt hoặc từ chối.");
  const reason =
    b.status === "APPROVED"
      ? "Duyệt yêu cầu nạp tiền mô phỏng"
      : s.str(b.reason, 5, 500);
  const credit = "topup:" + id,
    timestamp = s.now();
  await s.db().batch([
    s.statement(
      `UPDATE wallet_topups SET status=?,decided_by=?,decided_at=?,reason=?
       WHERE id=? AND status='PENDING' AND user_id<>?
       AND EXISTS(SELECT 1 FROM members WHERE id=? AND role='ADMIN' AND blocked=0)
       AND ( ?='REJECTED' OR EXISTS(SELECT 1 FROM members WHERE id=wallet_topups.user_id AND blocked=0) )`,
      b.status,
      u.id,
      timestamp,
      reason,
      id,
      u.id,
      u.id,
      b.status,
    ),
    s.statement(
      `INSERT OR IGNORE INTO wallet_transactions(id,kind,to_user_id,amount_vnd,actor_id,reason,created_at)
       SELECT ?,'GRANT',user_id,amount_vnd,decided_by,reason,decided_at
       FROM wallet_topups WHERE id=? AND status='APPROVED' AND decided_by=? AND ?='APPROVED'`,
      credit,
      id,
      u.id,
      b.status,
    ),
    s.statement(
      `INSERT OR IGNORE INTO audit(id,actor_id,action,resource,created_at,reason,request_id)
       SELECT ?,decided_by,CASE WHEN status='APPROVED' THEN 'Duyệt nạp VND mô phỏng' ELSE 'Từ chối nạp VND mô phỏng' END,
       id,decided_at,reason,request_id FROM wallet_topups WHERE id=? AND status=? AND decided_by=?`,
      credit,
      id,
      b.status,
      u.id,
    ),
  ]);
  const row = await s.one("SELECT * FROM wallet_topups WHERE id=?", id);
  if (!row) s.fail(404, "Không tìm thấy yêu cầu nạp tiền.");
  if (
    row.status !== b.status ||
    row.decided_by !== u.id ||
    row.reason !== reason
  )
    s.fail(
      409,
      "Yêu cầu đã được xử lý hoặc bạn không có quyền duyệt yêu cầu này.",
    );
  return s.json({ ok: true });
}
