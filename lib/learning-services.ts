import { validTimezone, zonedDay, validDay } from "./planning";
const at = (value: number) => new Date(value).toISOString();
function integer(s: any, value: any, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max)
    s.fail(422, `Giá trị phải là số nguyên từ ${min} đến ${max}.`);
  return value;
}
function tz(s: any, value: any) {
  if (!validTimezone(value)) s.fail(422, "Múi giờ không hợp lệ.");
  return value;
}
function iso(s: any, value: any) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    s.fail(422, "Thời gian cần có múi giờ UTC hoặc độ lệch rõ ràng.");
  return new Date(value).toISOString();
}
async function enrolled(s: any, u: any, id: string) {
  const c = await s.course(id);
  if (
    c.hidden ||
    !["PUBLISHED", "ARCHIVED"].includes(c.status) ||
    !(await s.one(
      "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
      u.id,
      id,
    ))
  )
    s.fail(403, "Chọn khóa học đang hiển thị mà bạn đã tham gia.");
  return c;
}
async function ownGoal(s: any, u: any, id: string) {
  const g = await s.one(
    "SELECT * FROM learning_goals WHERE id=? AND user_id=?",
    id,
    u.id,
  );
  if (!g) s.fail(404, "Không tìm thấy mục tiêu của bạn.");
  return g;
}
async function ownSession(s: any, u: any, id: string) {
  const x = await s.one(
    "SELECT * FROM study_sessions WHERE id=? AND user_id=?",
    id,
    u.id,
  );
  if (!x) s.fail(404, "Không tìm thấy phiên học của bạn.");
  return x;
}
async function groupMember(s: any, u: any, id: string) {
  const c = await s.course(id);
  if (c.hidden || !["PUBLISHED", "ARCHIVED"].includes(c.status))
    s.fail(403, "Nhóm học hiện không khả dụng.");
  const owner = c.owner_id === u.id;
  if (
    !owner &&
    !(await s.one(
      "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
      u.id,
      id,
    ))
  )
    s.fail(403, "Chỉ người đã tham gia khóa học và chủ khóa mới được vào nhóm.");
  return c;
}
async function postContext(s: any, u: any, id: string, includeHidden = false) {
  const p = await s.one("SELECT * FROM discussion_posts WHERE id=?", id);
  if (!p) s.fail(404, "Không tìm thấy bài viết.");
  await groupMember(s, u, p.course_id);
  if (!includeHidden && (p.deleted || p.hidden))
    s.fail(410, "Bài viết đã được gỡ hoặc ẩn.");
  return p;
}
function createId(s: any, value: any) {
  if (value === undefined) return s.uid();
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    s.fail(422, "Mã yêu cầu không hợp lệ.");
  return value;
}
const rateSQL =
  "((SELECT count(*) FROM discussion_posts WHERE user_id=? AND created_at>?) + (SELECT count(*) FROM discussion_comments WHERE user_id=? AND created_at>?)) < 5";
export async function syncLearningNotifications(s: any, u: any) {
  const pref = await s.one(
    "SELECT * FROM learning_preferences WHERE user_id=?",
    u.id,
  );
  if (pref && !pref.reminders_enabled) return;
  const rows = await s.all(
    `SELECT x.* FROM study_sessions x JOIN courses c ON c.id=x.course_id JOIN learning_goals g ON g.id=x.goal_id WHERE x.user_id=? AND x.status='PLANNED' AND g.status='ACTIVE' AND c.hidden=0 AND c.status IN('PUBLISHED','ARCHIVED') AND x.reminder_at<=? AND x.starts_at>? AND EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=x.user_id AND e.course_id=x.course_id) ORDER BY x.reminder_at LIMIT 100`,
    u.id,
    s.now(),
    at(Date.now() - 86400000),
  );
  if (!rows.length) return;
  await s
    .db()
    .batch(
      rows.map((x: any) =>
        s.statement(
          `INSERT INTO learning_notifications(id,user_id,course_id,kind,dedupe_key,title,body,link,session_id,created_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM study_sessions x JOIN learning_goals g ON g.id=x.goal_id JOIN courses c ON c.id=x.course_id WHERE x.id=? AND x.version=? AND x.status='PLANNED' AND g.status='ACTIVE' AND c.hidden=0) AND NOT EXISTS(SELECT 1 FROM learning_preferences p WHERE p.user_id=? AND p.reminders_enabled=0) ON CONFLICT(dedupe_key) DO UPDATE SET invalidated=0,title=excluded.title,body=excluded.body`,
          s.uid(),
          u.id,
          x.course_id,
          "STUDY",
          `study:${x.id}:${x.reminder_at}`,
          "Đến giờ cho một bước tiến nhỏ",
          `${x.title} · ${new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: x.timezone }).format(new Date(x.starts_at))}`,
          `planner`,
          x.id,
          s.now(),
          x.id,
          x.version,
          u.id,
        ),
      ),
    );
}
export async function learningRead(
  s: any,
  req: Request,
  path: string[],
  u: any,
) {
  const { all, one, json, fail } = s;
  const query = new URL(req.url).searchParams;
  if (path[0] === "planner") {
    const from = query.get("from")
        ? iso(s, query.get("from"))
        : at(Date.now() - 7 * 86400000),
      to = query.get("to")
        ? iso(s, query.get("to"))
        : at(Date.now() + 30 * 86400000);
    if (to <= from || Date.parse(to) - Date.parse(from) > 93 * 86400000)
      fail(422, "Khoảng lịch cần lớn hơn 0 và không quá 93 ngày.");
    await syncLearningNotifications(s, u);
    return json({
      preferences: (await one(
        "SELECT * FROM learning_preferences WHERE user_id=?",
        u.id,
      )) || { timezone: "Asia/Ho_Chi_Minh", reminders_enabled: 1, version: 0 },
      goals: await all(
        "SELECT g.*,c.title course_title,c.hidden course_hidden FROM learning_goals g JOIN courses c ON c.id=g.course_id WHERE g.user_id=? ORDER BY g.created_at DESC",
        u.id,
      ),
      sessions: await all(
        "SELECT x.*,g.title goal_title,c.title course_title,c.hidden course_hidden FROM study_sessions x JOIN learning_goals g ON g.id=x.goal_id JOIN courses c ON c.id=x.course_id WHERE x.user_id=? AND x.starts_at>=? AND x.starts_at<? ORDER BY x.starts_at,x.id LIMIT 1000",
        u.id,
        from,
        to,
      ),
      courses: await all(
        "SELECT c.id,c.title,c.color FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE e.user_id=? AND c.hidden=0 AND c.status IN('PUBLISHED','ARCHIVED') ORDER BY c.title",
        u.id,
      ),
    });
  }
  if (path[0] === "notifications") {
    await syncLearningNotifications(s, u);
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(query.get("page"))) || 1),
    );
    const where =
      "n.user_id=? AND n.invalidated=0 AND c.hidden=0 AND c.status IN('PUBLISHED','ARCHIVED')";
    return json({
      rows: await all(
        `SELECT n.id,n.kind,n.title,n.body,n.link,n.read_at,n.created_at FROM learning_notifications n JOIN courses c ON c.id=n.course_id WHERE ${where} ORDER BY n.created_at DESC,n.id LIMIT 20 OFFSET ?`,
        u.id,
        (page - 1) * 20,
      ),
      unread: (
        await one(
          `SELECT count(*) n FROM learning_notifications n JOIN courses c ON c.id=n.course_id WHERE ${where} AND n.read_at IS NULL`,
          u.id,
        )
      ).n,
      total: (
        await one(
          `SELECT count(*) n FROM learning_notifications n JOIN courses c ON c.id=n.course_id WHERE ${where}`,
          u.id,
        )
      ).n,
      page,
    });
  }
  if (path[0] === "community" && !path[1])
    return json(
      await all(
        `SELECT c.id,c.title,c.color,(SELECT count(*) FROM discussion_posts p WHERE p.course_id=c.id AND p.deleted=0 AND p.hidden=0) post_count FROM courses c WHERE c.hidden=0 AND c.status IN('PUBLISHED','ARCHIVED') AND (c.owner_id=? OR EXISTS(SELECT 1 FROM enrollments e WHERE e.course_id=c.id AND e.user_id=?)) ORDER BY c.title`,
        u.id,
        u.id,
      ),
    );
  if (path[0] === "community" && path[1]) {
    const c = await groupMember(s, u, path[1]);
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(query.get("page"))) || 1),
    );
    if (path[2]) {
      const p = await postContext(s, u, path[2]);
      if (p.course_id !== c.id) fail(404, "Bài viết không thuộc nhóm này.");
      const author = await one(
        "SELECT name FROM members WHERE id=?",
        p.user_id,
      );
      return json({
        course: { id: c.id, title: c.title },
        post: { ...p, author_name: author.name, can_edit: p.user_id === u.id },
        comments: await all(
          `SELECT x.id,x.post_id,x.user_id,CASE WHEN x.deleted=1 OR x.hidden=1 THEN '' ELSE x.body END body,x.deleted,x.hidden,x.version,x.created_at,x.updated_at,m.name author_name,x.user_id=? can_edit FROM discussion_comments x JOIN members m ON m.id=x.user_id WHERE x.post_id=? ORDER BY x.created_at,x.id LIMIT 20 OFFSET ?`,
          u.id,
          p.id,
          (page - 1) * 20,
        ),
        total: (
          await one(
            "SELECT count(*) n FROM discussion_comments WHERE post_id=?",
            p.id,
          )
        ).n,
        page,
      });
    }
    return json({
      course: { id: c.id, title: c.title },
      posts: await all(
        `SELECT p.id,p.title,substr(p.body,1,350) excerpt,p.user_id,p.version,p.created_at,p.updated_at,m.name author_name,(SELECT count(*) FROM discussion_comments x WHERE x.post_id=p.id AND x.deleted=0 AND x.hidden=0) comment_count FROM discussion_posts p JOIN members m ON m.id=p.user_id WHERE p.course_id=? AND p.deleted=0 AND p.hidden=0 ORDER BY p.created_at DESC,p.id LIMIT 20 OFFSET ?`,
        c.id,
        (page - 1) * 20,
      ),
      total: (
        await one(
          "SELECT count(*) n FROM discussion_posts WHERE course_id=? AND deleted=0 AND hidden=0",
          c.id,
        )
      ).n,
      page,
    });
  }
  if (path[0] === "discussion-reports") {
    if (u.role !== "ADMIN") fail(403, "Chỉ quản trị viên được xử lý báo cáo.");
    const status = query.get("status") || "OPEN";
    if (!["OPEN", "KEEP", "HIDE"].includes(status))
      fail(422, "Trạng thái báo cáo không hợp lệ.");
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(query.get("page"))) || 1),
    );
    const rows = await all(
      `SELECT r.*,m.name reporter_name,c.title course_title FROM discussion_reports r JOIN members m ON m.id=r.user_id JOIN courses c ON c.id=r.course_id WHERE r.status=? ORDER BY r.created_at,r.id LIMIT 20 OFFSET ?`,
      status,
      (page - 1) * 20,
    );
    for (const r of rows) {
      const table =
        r.target_type === "POST" ? "discussion_posts" : "discussion_comments";
      r.target = await one(
        `SELECT x.body,x.deleted,x.hidden,m.name author_name FROM ${table} x JOIN members m ON m.id=x.user_id WHERE x.id=?`,
        r.target_id,
      );
    }
    return json({
      rows,
      total: (
        await one(
          "SELECT count(*) n FROM discussion_reports WHERE status=?",
          status,
        )
      ).n,
      page,
    });
  }
  return null;
}
export async function learningWrite(s: any, path: string[], u: any, b: any) {
  const {
    one,
    all,
    run,
    statement,
    db,
    json,
    fail,
    str,
    checkVersion,
    now,
    uid,
    log,
  } = s;
  if (path[0] === "learning-preferences") {
    const timezone = tz(s, b.timezone);
    if (typeof b.reminders_enabled !== "boolean")
      fail(422, "Chọn bật hoặc tắt nhắc học.");
    const pref = await one(
      "SELECT * FROM learning_preferences WHERE user_id=?",
      u.id,
    );
    if (pref) checkVersion(pref, b);
    else if (b.version !== 0) fail(409, "Cài đặt đã thay đổi.");
    const result = pref
      ? await run(
          "UPDATE learning_preferences SET timezone=?,reminders_enabled=?,version=version+1 WHERE user_id=? AND version=?",
          timezone,
          b.reminders_enabled ? 1 : 0,
          u.id,
          b.version,
        )
      : await run(
          "INSERT OR IGNORE INTO learning_preferences(user_id,timezone,reminders_enabled) VALUES(?,?,?)",
          u.id,
          timezone,
          b.reminders_enabled ? 1 : 0,
        );
    if (!result.meta.changes) fail(409, "Cài đặt đã thay đổi.");
    if (!b.reminders_enabled)
      await run(
        "UPDATE learning_notifications SET invalidated=1 WHERE user_id=? AND kind='STUDY'",
        u.id,
      );
    return json({ ok: true });
  }
  if (path[0] === "goal-save") {
    const goal = b.id ? await ownGoal(s, u, str(b.id)) : null;
    const title = str(b.title, 3, 150),
      course_id = str(b.course_id),
      timezone = tz(s, b.timezone);
    const weekly = integer(s, b.weekly_minutes, 15, 10080);
    if (!validDay(b.target_date)) fail(422, "Ngày đích không hợp lệ.");
    if (
      (!goal ||
        goal.target_date !== b.target_date ||
        goal.timezone !== timezone) &&
      b.target_date <= zonedDay(now(), timezone)
    )
      fail(422, "Ngày đích phải sau ngày hiện tại theo múi giờ đã chọn.");
    if (goal) {
      checkVersion(goal, b);
      if (goal.course_id !== course_id)
        fail(409, "Tạo mục tiêu mới nếu bạn muốn chuyển khóa học.");
      const r = await run(
        "UPDATE learning_goals SET title=?,target_date=?,weekly_minutes=?,timezone=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=?",
        title,
        b.target_date,
        weekly,
        timezone,
        now(),
        goal.id,
        u.id,
        b.version,
      );
      if (!r.meta.changes) fail(409, "Mục tiêu đã thay đổi.");
      return json({ id: goal.id });
    }
    await enrolled(s, u, course_id);
    if (
      (
        await one(
          "SELECT count(*) n FROM learning_goals WHERE user_id=? AND status='ACTIVE'",
          u.id,
        )
      ).n >= 50
    )
      fail(
        422,
        "Bạn đang có 50 mục tiêu hoạt động. Hãy hoàn thành hoặc lưu trữ bớt.",
      );
    const id = uid();
    await run(
      "INSERT INTO learning_goals(id,user_id,course_id,title,target_date,weekly_minutes,timezone,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
      id,
      u.id,
      course_id,
      title,
      b.target_date,
      weekly,
      timezone,
      now(),
      now(),
    );
    return json({ id }, 201);
  }
  if (path[0] === "goal-status") {
    const goal = await ownGoal(s, u, str(b.id));
    checkVersion(goal, b);
    if (!["ACTIVE", "COMPLETED", "ARCHIVED"].includes(b.status))
      fail(422, "Trạng thái mục tiêu không hợp lệ.");
    const r = await run(
      "UPDATE learning_goals SET status=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=?",
      b.status,
      now(),
      goal.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) fail(409, "Mục tiêu đã thay đổi.");
    if (b.status !== "ACTIVE")
      await run(
        "UPDATE learning_notifications SET invalidated=1 WHERE session_id IN(SELECT id FROM study_sessions WHERE goal_id=? AND user_id=?) AND kind='STUDY'",
        goal.id,
        u.id,
      );
    return json({ ok: true });
  }
  if (path[0] === "session-save") {
    const existing = b.id ? await ownSession(s, u, str(b.id)) : null;
    const goal = await ownGoal(s, u, str(b.goal_id));
    if (goal.status !== "ACTIVE")
      fail(409, "Chỉ lên lịch cho mục tiêu đang hoạt động.");
    await enrolled(s, u, goal.course_id);
    const starts = iso(s, b.starts_at),
      timezone = tz(s, b.timezone),
      duration = integer(s, b.duration_minutes, 15, 240),
      reminder = integer(s, b.reminder_minutes ?? 15, 0, 1440),
      title = str(b.title, 3, 150),
      lesson_id = b.lesson_id ? str(b.lesson_id) : null;
    if ((!existing || existing.starts_at !== starts) && starts <= now())
      fail(422, "Hãy chọn giờ học trong tương lai.");
    if (
      lesson_id &&
      !(await one(
        "SELECT 1 FROM lessons WHERE id=? AND course_id=?",
        lesson_id,
        goal.course_id,
      ))
    )
      fail(422, "Bài học không thuộc khóa của mục tiêu.");
    if (existing) {
      checkVersion(existing, b);
      if (existing.status !== "PLANNED")
        fail(409, "Phiên đã hoàn thành hoặc hủy.");
    }
    const overlap =
      "NOT EXISTS(SELECT 1 FROM study_sessions WHERE user_id=? AND status='PLANNED' AND id<>? AND julianday(starts_at)<julianday(?) AND julianday(starts_at)+duration_minutes/1440.0>julianday(?))";
    const end = at(Date.parse(starts) + duration * 60000),
      reminderAt = at(Date.parse(starts) - reminder * 60000),
      id = existing?.id || uid();
    const result = existing
      ? await run(
          `UPDATE study_sessions SET goal_id=?,course_id=?,lesson_id=?,title=?,starts_at=?,duration_minutes=?,timezone=?,reminder_minutes=?,reminder_at=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=? AND status='PLANNED' AND ${overlap}`,
          goal.id,
          goal.course_id,
          lesson_id,
          title,
          starts,
          duration,
          timezone,
          reminder,
          reminderAt,
          now(),
          id,
          u.id,
          b.version,
          u.id,
          id,
          end,
          starts,
        )
      : await run(
          `INSERT INTO study_sessions(id,user_id,goal_id,course_id,lesson_id,title,starts_at,duration_minutes,timezone,reminder_minutes,reminder_at,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${overlap}`,
          id,
          u.id,
          goal.id,
          goal.course_id,
          lesson_id,
          title,
          starts,
          duration,
          timezone,
          reminder,
          reminderAt,
          now(),
          now(),
          u.id,
          id,
          end,
          starts,
        );
    if (!result.meta.changes)
      fail(409, "Lịch trùng với một phiên học khác hoặc dữ liệu vừa thay đổi.");
    await run(
      "UPDATE learning_notifications SET invalidated=1 WHERE session_id=? AND kind='STUDY'",
      id,
    );
    return json({ id }, existing ? 200 : 201);
  }
  if (path[0] === "session-status") {
    const x = await ownSession(s, u, str(b.id));
    checkVersion(x, b);
    if (x.status !== "PLANNED" || !["DONE", "CANCELLED"].includes(b.status))
      fail(409, "Chỉ đổi trạng thái phiên đang lên lịch.");
    if (b.status === "DONE" && x.starts_at > now())
      fail(422, "Chưa đến giờ bắt đầu phiên học này.");
    const r = await run(
      "UPDATE study_sessions SET status=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=? AND status='PLANNED'",
      b.status,
      now(),
      x.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) fail(409, "Phiên học đã thay đổi.");
    await run(
      "UPDATE learning_notifications SET invalidated=1 WHERE session_id=? AND kind='STUDY'",
      x.id,
    );
    return json({ ok: true });
  }
  if (path[0] === "notification-read") {
    if (b.all === true) {
      await run(
        "UPDATE learning_notifications SET read_at=coalesce(read_at,?) WHERE user_id=?",
        now(),
        u.id,
      );
      return json({ ok: true });
    }
    const n = await one(
      "SELECT id FROM learning_notifications WHERE id=? AND user_id=?",
      str(b.id),
      u.id,
    );
    if (!n) fail(404, "Không tìm thấy thông báo của bạn.");
    await run(
      "UPDATE learning_notifications SET read_at=coalesce(read_at,?) WHERE id=? AND user_id=?",
      now(),
      n.id,
      u.id,
    );
    return json({ ok: true });
  }
  if (path[0] === "post-save") {
    const c = await groupMember(s, u, str(b.course_id));
    const title = str(b.title, 3, 150),
      body = str(b.body, 1, 5000);
    if (b.id) {
      const p = await postContext(s, u, str(b.id));
      if (p.user_id !== u.id || p.course_id !== c.id)
        fail(403, "Chỉ tác giả được sửa bài viết.");
      checkVersion(p, b);
      const r = await run(
        "UPDATE discussion_posts SET title=?,body=?,updated_at=?,version=version+1 WHERE id=? AND user_id=? AND version=? AND deleted=0 AND hidden=0",
        title,
        body,
        now(),
        p.id,
        u.id,
        b.version,
      );
      if (!r.meta.changes) fail(409, "Bài viết đã thay đổi.");
      return json({ id: p.id });
    }
    const id = createId(s, b.client_id),
      previous = await one(
        "SELECT id,user_id,course_id FROM discussion_posts WHERE id=?",
        id,
      );
    if (previous) {
      if (previous.user_id === u.id && previous.course_id === c.id)
        return json({ id: previous.id });
      fail(409, "Mã yêu cầu đã được sử dụng.");
    }
    const cutoff = at(Date.now() - 60000);
    const r = await run(
      `INSERT OR IGNORE INTO discussion_posts(id,course_id,user_id,title,body,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE ${rateSQL}`,
      id,
      c.id,
      u.id,
      title,
      body,
      now(),
      now(),
      u.id,
      cutoff,
      u.id,
      cutoff,
    );
    if (!r.meta.changes) {
      const replay = await one(
        "SELECT id FROM discussion_posts WHERE id=? AND user_id=? AND course_id=?",
        id,
        u.id,
        c.id,
      );
      if (replay) return json({ id });
      fail(429, "Tối đa 5 bài viết hoặc bình luận mỗi phút. Hãy chờ một chút.");
    }
    return json({ id }, 201);
  }
  if (path[0] === "comment-save") {
    const p = await postContext(s, u, str(b.post_id));
    const body = str(b.body, 1, 2000);
    if (b.id) {
      const c = await one(
        "SELECT * FROM discussion_comments WHERE id=? AND post_id=?",
        str(b.id),
        p.id,
      );
      if (!c) fail(404, "Không tìm thấy bình luận.");
      if (c.user_id !== u.id) fail(403, "Chỉ tác giả được sửa bình luận.");
      checkVersion(c, b);
      const r = await run(
        "UPDATE discussion_comments SET body=?,updated_at=?,version=version+1 WHERE id=? AND user_id=? AND version=? AND deleted=0 AND hidden=0",
        body,
        now(),
        c.id,
        u.id,
        b.version,
      );
      if (!r.meta.changes) fail(409, "Bình luận đã thay đổi hoặc đã được gỡ.");
      return json({ id: c.id });
    }
    const id = createId(s, b.client_id),
      previous = await one(
        "SELECT id,user_id,post_id FROM discussion_comments WHERE id=?",
        id,
      );
    if (previous) {
      if (previous.user_id === u.id && previous.post_id === p.id)
        return json({ id });
      fail(409, "Mã yêu cầu đã được sử dụng.");
    }
    const cutoff = at(Date.now() - 60000);
    const commands = [
      statement(
        `INSERT OR IGNORE INTO discussion_comments(id,post_id,user_id,body,created_at,updated_at) SELECT ?,?,?,?,?,? WHERE ${rateSQL} AND EXISTS(SELECT 1 FROM discussion_posts p JOIN courses c ON c.id=p.course_id WHERE p.id=? AND p.deleted=0 AND p.hidden=0 AND c.hidden=0)`,
        id,
        p.id,
        u.id,
        body,
        now(),
        now(),
        u.id,
        cutoff,
        u.id,
        cutoff,
        p.id,
      ),
    ];
    if (p.user_id !== u.id)
      commands.push(
        statement(
          `INSERT OR IGNORE INTO learning_notifications(id,user_id,course_id,kind,dedupe_key,title,body,link,post_id,comment_id,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM members WHERE id=? AND blocked=0) AND EXISTS(SELECT 1 FROM discussion_comments WHERE id=? AND post_id=? AND user_id=? AND deleted=0 AND hidden=0) AND EXISTS(SELECT 1 FROM discussion_posts p JOIN courses c ON c.id=p.course_id WHERE p.id=? AND p.hidden=0 AND p.deleted=0 AND c.hidden=0)`,
          uid(),
          p.user_id,
          p.course_id,
          "REPLY",
          `comment:${id}`,
          "Có phản hồi mới trong nhóm học",
          "Một người học vừa phản hồi bài viết của bạn.",
          `community/${p.course_id}/${p.id}`,
          p.id,
          id,
          now(),
          p.user_id,
          id,
          p.id,
          u.id,
          p.id,
        ),
      );
    const results = await db().batch(commands);
    if (!results[0].meta.changes) {
      if (
        await one(
          "SELECT 1 FROM discussion_comments WHERE id=? AND user_id=? AND post_id=?",
          id,
          u.id,
          p.id,
        )
      )
        return json({ id });
      fail(429, "Tối đa 5 bài viết hoặc bình luận mỗi phút. Hãy chờ một chút.");
    }
    return json({ id }, 201);
  }
  if (path[0] === "discussion-delete") {
    const type = b.target_type;
    if (!["POST", "COMMENT"].includes(type))
      fail(422, "Loại nội dung không hợp lệ.");
    const table = type === "POST" ? "discussion_posts" : "discussion_comments",
      item = await one(`SELECT * FROM ${table} WHERE id=?`, str(b.id));
    if (!item) fail(404, "Nội dung không tồn tại.");
    if (item.user_id !== u.id)
      fail(403, "Chỉ tác giả được xóa nội dung của mình.");
    if (type === "POST") await groupMember(s, u, item.course_id);
    else await postContext(s, u, item.post_id, true);
    if (item.deleted) return json({ ok: true });
    checkVersion(item, b);
    const r = await run(
      `UPDATE ${table} SET deleted=1,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=?`,
      now(),
      item.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) fail(409, "Nội dung đã thay đổi.");
    await run(
      `UPDATE learning_notifications SET invalidated=1 WHERE ${type === "POST" ? "post_id" : "comment_id"}=?`,
      item.id,
    );
    return json({ ok: true });
  }
  if (path[0] === "discussion-report") {
    const type = b.target_type;
    if (!["POST", "COMMENT"].includes(type))
      fail(422, "Loại nội dung không hợp lệ.");
    let course_id: string;
    if (type === "POST") {
      const p = await postContext(s, u, str(b.target_id));
      course_id = p.course_id;
    } else {
      const c = await one(
        "SELECT * FROM discussion_comments WHERE id=? AND deleted=0 AND hidden=0",
        str(b.target_id),
      );
      if (!c) fail(404, "Không tìm thấy bình luận.");
      const p = await postContext(s, u, c.post_id);
      course_id = p.course_id;
    }
    const reason = str(b.reason, 5, 1000);
    const id = uid();
    await run(
      "INSERT OR IGNORE INTO discussion_reports(id,user_id,course_id,target_type,target_id,reason,created_at) VALUES(?,?,?,?,?,?,?)",
      id,
      u.id,
      course_id,
      type,
      b.target_id,
      reason,
      now(),
    );
    return json({
      id: (
        await one(
          "SELECT id FROM discussion_reports WHERE user_id=? AND target_type=? AND target_id=? AND status='OPEN'",
          u.id,
          type,
          b.target_id,
        )
      ).id,
    });
  }
  if (path[0] === "discussion-resolve") {
    if (u.role !== "ADMIN") fail(403, "Chỉ quản trị viên được xử lý báo cáo.");
    const r = await one(
      "SELECT * FROM discussion_reports WHERE id=?",
      str(b.id),
    );
    if (!r) fail(404, "Không tìm thấy báo cáo.");
    if (!["KEEP", "HIDE"].includes(b.action))
      fail(422, "Chọn giữ lại hoặc ẩn nội dung.");
    const reason = str(b.reason, 5, 1000);
    if (r.status !== "OPEN") {
      if (r.status === b.action) return json({ ok: true });
      fail(409, "Báo cáo đã được xử lý.");
    }
    checkVersion(r, b);
    const guard =
      "EXISTS(SELECT 1 FROM discussion_reports WHERE id=? AND version=? AND status='OPEN')";
    const commands = [];
    if (b.action === "HIDE") {
      const table =
        r.target_type === "POST" ? "discussion_posts" : "discussion_comments";
      commands.push(
        statement(
          `UPDATE ${table} SET hidden=1,version=version+1,updated_at=? WHERE id=? AND ${guard}`,
          now(),
          r.target_id,
          r.id,
          b.version,
        ),
        statement(
          `UPDATE learning_notifications SET invalidated=1 WHERE ${r.target_type === "POST" ? "post_id" : "comment_id"}=? AND ${guard}`,
          r.target_id,
          r.id,
          b.version,
        ),
      );
    }
    if (b.action === "HIDE")
      commands.push(
        statement(
          `UPDATE discussion_reports SET status='HIDE',resolution_reason=?,reviewer_id=?,reviewed_at=?,version=version+1 WHERE target_type=? AND target_id=? AND status='OPEN' AND id<>? AND ${guard}`,
          reason,
          u.id,
          now(),
          r.target_type,
          r.target_id,
          r.id,
          r.id,
          b.version,
        ),
      );
    commands.push(
      statement(
        `INSERT INTO audit(id,actor_id,action,resource,created_at,reason,request_id) SELECT ?,?,?,?,?,?,? WHERE ${guard}`,
        uid(),
        u.id,
        b.action === "HIDE"
          ? "Ẩn nội dung cộng đồng"
          : "Giữ nội dung sau báo cáo",
        r.target_type + ":" + r.target_id,
        now(),
        reason,
        uid(),
        r.id,
        b.version,
      ),
    );
    commands.push(
      statement(
        `UPDATE discussion_reports SET status=?,resolution_reason=?,reviewer_id=?,reviewed_at=?,version=version+1 WHERE id=? AND version=? AND status='OPEN'`,
        b.action,
        reason,
        u.id,
        now(),
        r.id,
        b.version,
      ),
    );
    const results = await db().batch(commands);
    if (!results[results.length - 1].meta.changes)
      fail(409, "Báo cáo vừa được xử lý.");
    return json({ ok: true });
  }
  return null;
}
