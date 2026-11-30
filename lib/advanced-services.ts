import { validQuiz, grade, redact } from "./rules";
import { validTimezone } from "./planning";
import { recommendations } from "./features";
function utc(s: any, value: any) {
  if (
    typeof value !== "string" ||
    !/[zZ]$|[+-]\d{2}:\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    s.fail(422, "Giờ phải có múi giờ rõ ràng.");
  return new Date(value).toISOString();
}
function zone(s: any, value: any) {
  if (!validTimezone(value)) s.fail(422, "Múi giờ không hợp lệ.");
  return value;
}
function https(s: any, value: any) {
  const text = s.str(value, 8, 2048);
  try {
    const u = new URL(text);
    if (u.protocol !== "https:" || u.username || u.password)
      s.fail(422, "Liên kết họp phải dùng HTTPS.");
    return u.href;
  } catch {
    s.fail(422, "Liên kết họp không hợp lệ.");
  }
}
async function quiz(s: any, id: string) {
  const q = await s.one("SELECT * FROM course_quizzes WHERE id=?", id);
  if (!q) s.fail(404, "Không tìm thấy bài kiểm tra.");
  return q;
}
async function viewAttempt(s: any, u: any, a: any) {
  const questions = JSON.parse(a.snapshot);
  return {
    ...a,
    snapshot: undefined,
    questions: a.status === "SUBMITTED" ? questions : redact(questions),
    answers: JSON.parse(a.answers),
    review_lessons:
      a.status === "SUBMITTED" ? await recommendations(s, u, a) : [],
  };
}
async function accessibleQuiz(s: any, u: any, q: any) {
  await s.access(u, await s.course(q.course_id));
  if (q.status !== "PUBLISHED")
    s.fail(403, "Bài kiểm tra hiện không mở làm bài.");
  if (
    !(await s.one(
      "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
      u.id,
      q.course_id,
    ))
  )
    s.fail(403, "Hãy ghi danh trước khi làm bài kiểm tra.");
}
export async function expireMentorBookings(s: any) {
  const rows = await s.all(
    "SELECT b.*,x.starts_at FROM mentor_bookings b JOIN mentor_slots x ON x.id=b.slot_id WHERE b.status='REQUESTED' AND (b.expires_at<=? OR x.starts_at<=?) ORDER BY b.expires_at LIMIT 100",
    s.now(),
    s.now(),
  );
  let count = 0;
  for (const b of rows) {
    const r = await s
      .db()
      .batch([
        s.statement(
          "UPDATE mentor_slots SET status=?,version=version+1 WHERE id=? AND status='REQUESTED' AND EXISTS(SELECT 1 FROM mentor_bookings WHERE id=? AND status='REQUESTED' AND expires_at<=?)",
          b.starts_at > s.now() ? "OPEN" : "CLOSED",
          b.slot_id,
          b.id,
          s.now(),
        ),
        s.statement(
          "UPDATE mentor_bookings SET status='EXPIRED',version=version+1,updated_at=? WHERE id=? AND status='REQUESTED' AND expires_at<=?",
          s.now(),
          b.id,
          s.now(),
        ),
      ]);
    count += r[1].meta.changes;
  }
  return count;
}
export async function advancedPublic(s: any, req: Request, path: string[]) {
  if (path[0] !== "mentor-directory") return null;
  await expireMentorBookings(s);
  const id = new URL(req.url).searchParams.get("mentor");
  const profiles = await s.all(
    `SELECT p.user_id,p.headline,p.expertise,p.biography,p.timezone,m.name,(SELECT round(avg(rating),2) FROM mentor_feedback f WHERE f.mentor_id=p.user_id) rating,(SELECT count(*) FROM mentor_feedback f WHERE f.mentor_id=p.user_id) review_count FROM mentor_profiles p JOIN members m ON m.id=p.user_id WHERE p.active=1 AND m.is_mentor=1 AND m.blocked=0 ${id ? "AND p.user_id=?" : ""} ORDER BY m.name LIMIT 100`,
    ...(id ? [id] : []),
  );
  const slots = id
    ? await s.all(
        "SELECT x.id,x.mentor_id,x.starts_at,x.ends_at,x.timezone,x.version FROM mentor_slots x JOIN mentor_profiles p ON p.user_id=x.mentor_id JOIN members m ON m.id=x.mentor_id WHERE x.mentor_id=? AND x.status='OPEN' AND x.starts_at>? AND p.active=1 AND m.is_mentor=1 AND m.blocked=0 ORDER BY x.starts_at LIMIT 100",
        id,
        s.now(),
      )
    : [];
  return s.json({ profiles, slots });
}
export async function advancedRead(
  s: any,
  req: Request,
  path: string[],
  u: any,
) {
  const { all, one, json, fail } = s;
  const params = new URL(req.url).searchParams;
  if (path[0] === "material-search")
    return json(
      await searchCourseMaterials(
        s,
        u,
        params.get("course_id"),
        s.str(params.get("q"), 2, 500),
      ),
    );
  if (path[0] === "members") {
    if (u.role !== "ADMIN") fail(403, "Chỉ quản trị viên có quyền.");
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(params.get("page"))) || 1),
    );
    let where = "1=1";
    const args: any[] = [];
    if (params.get("q")) {
      where += " AND (name LIKE ? OR email LIKE ?)";
      args.push(
        "%" + params.get("q")!.slice(0, 100) + "%",
        "%" + params.get("q")!.slice(0, 100) + "%",
      );
    }
    if (params.get("role") === "ADMIN") where += " AND role='ADMIN'";
    if (params.get("role") === "LEARNER") where += " AND role<>'ADMIN'";
    if (
      params.get("status") === "BLOCKED" ||
      params.get("status") === "ACTIVE"
    ) {
      where += " AND blocked=?";
      args.push(params.get("status") === "BLOCKED" ? 1 : 0);
    }
    return json({
      rows: await all(
        `SELECT id,name,email,CASE WHEN role='ADMIN' THEN 'ADMIN' ELSE 'LEARNER' END role,is_mentor,blocked,version,created_at FROM members WHERE ${where} ORDER BY created_at,id LIMIT 20 OFFSET ?`,
        ...args,
        (page - 1) * 20,
      ),
      total: (
        await one(`SELECT count(*) n FROM members WHERE ${where}`, ...args)
      ).n,
      page,
    });
  }
  if (path[0] === "course-quizzes" && path[1]) {
    const c = await s.course(path[1]);
    await s.access(u, c, false);
    const owner = s.owns(u, c);
    return json({
      can_edit: s.canEdit(u, c),
      can_preview: owner,
      quizzes: await all(
        `SELECT id,title,status,revision,version,json_array_length(questions) question_count FROM course_quizzes WHERE course_id=? ${owner ? "" : "AND status='PUBLISHED'"} ORDER BY created_at,id`,
        c.id,
      ),
    });
  }
  if (path[0] === "named-quiz" && path[1]) {
    const q = await quiz(s, path[1]);
    const c = await s.course(q.course_id);
    if (!s.owns(u, c)) fail(403, "Chỉ chủ khóa được soạn bài kiểm tra.");
    return json({ ...q, questions: JSON.parse(q.questions) });
  }
  if (path[0] === "named-attempt" && path[1]) {
    const a = await one(
      "SELECT * FROM named_quiz_attempts WHERE id=? AND user_id=?",
      path[1],
      u.id,
    );
    if (!a) fail(404, "Không tìm thấy lượt làm.");
    if (a.status !== "SUBMITTED")
      await accessibleQuiz(s, u, await quiz(s, a.quiz_id));
    return json(await viewAttempt(s, u, a));
  }
  if (path[0] === "mentor-center") {
    await expireMentorBookings(s);
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(params.get("page"))) || 1),
    );
    const bookings = await all(
      `SELECT b.*,x.starts_at,x.ends_at,x.timezone,m.name mentor_name,v.name student_name,f.rating feedback_rating,f.comment feedback_comment FROM mentor_bookings b JOIN mentor_slots x ON x.id=b.slot_id JOIN members m ON m.id=b.mentor_id JOIN members v ON v.id=b.student_id LEFT JOIN mentor_feedback f ON f.booking_id=b.id WHERE b.mentor_id=? OR b.student_id=? ORDER BY x.starts_at DESC,b.id LIMIT 20 OFFSET ?`,
      u.id,
      u.id,
      (page - 1) * 20,
    );
    return json({
      profile: await one("SELECT * FROM mentor_profiles WHERE user_id=?", u.id),
      slots: await all(
        "SELECT * FROM mentor_slots WHERE mentor_id=? AND starts_at>? ORDER BY starts_at LIMIT 100",
        u.id,
        new Date(Date.now() - 7 * 86400000).toISOString(),
      ),
      bookings,
      total: (
        await one(
          "SELECT count(*) n FROM mentor_bookings WHERE mentor_id=? OR student_id=?",
          u.id,
          u.id,
        )
      ).n,
      page,
    });
  }
  return null;
}
export async function advancedWrite(s: any, path: string[], u: any, b: any) {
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
  if (path[0] === "member-manage") {
    if (u.role !== "ADMIN") fail(403, "Chỉ quản trị viên có quyền.");
    const target = await one("SELECT * FROM members WHERE id=?", str(b.id));
    if (!target) fail(404, "Tài khoản không tồn tại.");
    checkVersion(target, b);
    const reason = str(b.reason, 5, 1000);
    if (typeof b.blocked !== "boolean" || typeof b.is_mentor !== "boolean")
      fail(422, "Trạng thái tài khoản không hợp lệ.");
    if (target.role === "ADMIN" && (b.role !== "ADMIN" || b.blocked))
      fail(403, "Không hạ quyền hoặc khóa quản trị viên tại đây.");
    if (target.role !== "ADMIN" && b.role !== "LEARNER")
      fail(422, "Vai trò không hợp lệ.");
    const r = await run(
      "UPDATE members SET role=?,blocked=?,is_mentor=?,version=version+1 WHERE id=? AND version=?",
      b.role,
      b.blocked ? 1 : 0,
      b.is_mentor ? 1 : 0,
      target.id,
      b.version,
    );
    if (!r.meta.changes) fail(409, "Tài khoản vừa được cập nhật.");
    await log(u, "Cập nhật tài khoản và quyền mentor", target.id, reason);
    return json({ ok: true });
  }
  if (path[0] === "named-quiz-save") {
    const c = await s.course(str(b.course_id));
    s.assertEditable(u, c);
    const title = str(b.title, 3, 150);
    if (b.id) {
      const q = await quiz(s, str(b.id));
      if (q.course_id !== c.id) fail(422, "Quiz không thuộc khóa.");
      checkVersion(q, b);
      if (!validQuiz(b.questions))
        fail(
          422,
          "Quiz cần 1–50 câu, mỗi câu có 2–6 lựa chọn và một đáp án đúng.",
        );
      for (const item of b.questions) {
        if (
          item.lesson_id &&
          !(await one(
            "SELECT 1 FROM lessons WHERE id=? AND course_id=?",
            item.lesson_id,
            c.id,
          ))
        )
          fail(422, "Bài liên quan nằm ngoài khóa.");
        if (
          await one(
            "SELECT 1 FROM question_bank WHERE course_id=? AND id=? AND archived=1",
            c.id,
            item.id,
          )
        )
          fail(422, "Không chọn câu đã lưu trữ.");
      }
      const questions = JSON.stringify(
        b.questions.map((v: any) => ({
          id: v.id,
          prompt: v.prompt,
          options: v.options,
          correct: v.correct,
          explanation: v.explanation,
          lesson_id: v.lesson_id || null,
        })),
      );
      const r = await db().batch([
        statement(
          "INSERT INTO named_quiz_revisions(quiz_id,revision,questions,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM course_quizzes WHERE id=? AND version=?) AND " +
            s.editGuard,
          q.id,
          q.revision + 1,
          questions,
          now(),
          q.id,
          b.version,
          c.id,
          c.version,
        ),
        statement(
          "UPDATE course_quizzes SET title=?,questions=?,revision=revision+1,version=version+1,updated_at=? WHERE id=? AND version=? AND " +
            s.editGuard,
          title,
          questions,
          now(),
          q.id,
          b.version,
          c.id,
          c.version,
        ),
      ]);
      if (!r[1].meta.changes) fail(409, "Quiz đã thay đổi.");
      return json({ id: q.id });
    }
    const id = uid();
    const r = await run(
      "INSERT INTO course_quizzes(id,course_id,title,created_at,updated_at) SELECT ?,?,?,?,? WHERE " +
        s.editGuard,
      id,
      c.id,
      title,
      now(),
      now(),
      c.id,
      c.version,
    );
    if (!r.meta.changes) fail(409, "Khóa học vừa thay đổi.");
    return json({ id }, 201);
  }
  if (path[0] === "named-quiz-status") {
    const q = await quiz(s, str(b.id)),
      c = await s.course(q.course_id);
    s.assertEditable(u, c);
    checkVersion(q, b);
    if (!["PUBLISHED", "ARCHIVED"].includes(b.status))
      fail(422, "Trạng thái không hợp lệ.");
    if (b.status === "PUBLISHED" && !validQuiz(JSON.parse(q.questions)))
      fail(422, "Hãy lưu câu hỏi hợp lệ trước khi mở quiz.");
    const r = await run(
      "UPDATE course_quizzes SET status=?,version=version+1,updated_at=? WHERE id=? AND version=? AND " +
        s.editGuard,
      b.status,
      now(),
      q.id,
      b.version,
      c.id,
      c.version,
    );
    if (!r.meta.changes) fail(409, "Quiz đã thay đổi.");
    return json({ ok: true });
  }
  if (path[0] === "named-quiz-start") {
    const q = await quiz(s, str(b.quiz_id));
    await accessibleQuiz(s, u, q);
    await run(
      "UPDATE named_quiz_attempts SET status='EXPIRED',version=version+1 WHERE user_id=? AND quiz_id=? AND status='IN_PROGRESS' AND expires_at<=?",
      u.id,
      q.id,
      now(),
    );
    const existing = await one(
      "SELECT * FROM named_quiz_attempts WHERE user_id=? AND quiz_id=? AND status='IN_PROGRESS'",
      u.id,
      q.id,
    );
    if (existing) return json(await viewAttempt(s, u, existing));
    const id = uid();
    const r = await run(
      "INSERT OR IGNORE INTO named_quiz_attempts(id,quiz_id,course_id,user_id,revision,snapshot,created_at,expires_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM named_quiz_attempts WHERE user_id=? AND quiz_id=? AND created_at>?)<10",
      id,
      q.id,
      q.course_id,
      u.id,
      q.revision,
      q.questions,
      now(),
      new Date(Date.now() + 86400000).toISOString(),
      u.id,
      q.id,
      new Date(Date.now() - 3600000).toISOString(),
    );
    const active = await one(
      "SELECT * FROM named_quiz_attempts WHERE user_id=? AND quiz_id=? AND status='IN_PROGRESS'",
      u.id,
      q.id,
    );
    if (!active) fail(429, "Tối đa 10 lượt mới mỗi giờ cho bài kiểm tra này.");
    return json(await viewAttempt(s, u, active), r.meta.changes ? 201 : 200);
  }
  if (path[0] === "named-answers" || path[0] === "named-submit") {
    const a = await one(
      "SELECT * FROM named_quiz_attempts WHERE id=? AND user_id=?",
      str(b.attempt_id),
      u.id,
    );
    if (!a) fail(404, "Không tìm thấy lượt làm.");
    if (path[0] === "named-submit" && a.status === "SUBMITTED")
      return json(await viewAttempt(s, u, a));
    await accessibleQuiz(s, u, await quiz(s, a.quiz_id));
    if (a.status !== "IN_PROGRESS" || a.expires_at <= now())
      fail(409, "Lượt làm đã nộp hoặc hết hạn.");
    checkVersion(a, b);
    const questions = JSON.parse(a.snapshot);
    if (path[0] === "named-answers") {
      if (
        !b.answers ||
        typeof b.answers !== "object" ||
        Array.isArray(b.answers) ||
        !Object.entries(b.answers).every(([id, n]) =>
          questions.some(
            (q: any) =>
              q.id === id &&
              Number.isInteger(n) &&
              Number(n) >= 0 &&
              Number(n) < q.options.length,
          ),
        )
      )
        fail(422, "Đáp án không thuộc đề.");
      const r = await run(
        "UPDATE named_quiz_attempts SET answers=?,version=version+1 WHERE id=? AND user_id=? AND version=? AND status='IN_PROGRESS'",
        JSON.stringify(b.answers),
        a.id,
        u.id,
        b.version,
      );
      if (!r.meta.changes) fail(409, "Đáp án đã thay đổi.");
    } else {
      const r = await run(
        "UPDATE named_quiz_attempts SET score=?,status='SUBMITTED',submitted_at=?,version=version+1 WHERE id=? AND user_id=? AND version=? AND status='IN_PROGRESS'",
        grade(questions, JSON.parse(a.answers)),
        now(),
        a.id,
        u.id,
        b.version,
      );
      if (!r.meta.changes) {
        const current = await one(
          "SELECT * FROM named_quiz_attempts WHERE id=?",
          a.id,
        );
        if (current.status !== "SUBMITTED") fail(409, "Lượt làm đã thay đổi.");
        return json(await viewAttempt(s, u, current));
      }
    }
    return json(
      await viewAttempt(
        s,
        u,
        await one("SELECT * FROM named_quiz_attempts WHERE id=?", a.id),
      ),
    );
  }
  if (path[0] === "mentor-profile") {
    if (!u.is_mentor) fail(403, "Quản trị viên cần cấp quyền mentor trước.");
    const headline = str(b.headline, 3, 150),
      expertise = str(b.expertise, 3, 200),
      biography = str(b.biography, 10, 2000),
      timezone = zone(s, b.timezone);
    const existing = await one(
      "SELECT * FROM mentor_profiles WHERE user_id=?",
      u.id,
    );
    if (existing) checkVersion(existing, b);
    else if (b.version !== 0) fail(409, "Hồ sơ đã thay đổi.");
    const r = existing
      ? await run(
          "UPDATE mentor_profiles SET headline=?,expertise=?,biography=?,timezone=?,active=?,version=version+1,updated_at=? WHERE user_id=? AND version=?",
          headline,
          expertise,
          biography,
          timezone,
          b.active === false ? 0 : 1,
          now(),
          u.id,
          b.version,
        )
      : await run(
          "INSERT OR IGNORE INTO mentor_profiles(user_id,headline,expertise,biography,timezone,active,updated_at) VALUES(?,?,?,?,?,?,?)",
          u.id,
          headline,
          expertise,
          biography,
          timezone,
          b.active === false ? 0 : 1,
          now(),
        );
    if (!r.meta.changes) fail(409, "Hồ sơ mentor đã thay đổi.");
    return json({ ok: true });
  }
  if (path[0] === "mentor-slot") {
    if (
      !u.is_mentor ||
      !(await one(
        "SELECT 1 FROM mentor_profiles WHERE user_id=? AND active=1",
        u.id,
      ))
    )
      fail(403, "Cần quyền mentor và hồ sơ đang hiển thị.");
    const starts = utc(s, b.starts_at),
      ends = utc(s, b.ends_at),
      timezone = zone(s, b.timezone);
    const duration = Date.parse(ends) - Date.parse(starts);
    if (starts <= now() || duration < 15 * 60000 || duration > 120 * 60000)
      fail(422, "Lịch phải ở tương lai và dài 15–120 phút.");
    const id = uid();
    const r = await run(
      "INSERT INTO mentor_slots(id,mentor_id,starts_at,ends_at,timezone,created_at) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM mentor_slots WHERE mentor_id=? AND status IN('OPEN','REQUESTED','CONFIRMED') AND starts_at<? AND ends_at>?)",
      id,
      u.id,
      starts,
      ends,
      timezone,
      now(),
      u.id,
      ends,
      starts,
    );
    if (!r.meta.changes)
      fail(409, "Lịch trùng với một khung giờ đang mở hoặc đã đặt.");
    return json({ id }, 201);
  }
  if (path[0] === "mentor-slot-close") {
    const slot = await one(
      "SELECT * FROM mentor_slots WHERE id=? AND mentor_id=?",
      str(b.id),
      u.id,
    );
    if (!slot) fail(404, "Không tìm thấy lịch của bạn.");
    checkVersion(slot, b);
    const r = await run(
      "UPDATE mentor_slots SET status='CLOSED',version=version+1 WHERE id=? AND mentor_id=? AND version=? AND status='OPEN'",
      slot.id,
      u.id,
      b.version,
    );
    if (!r.meta.changes) fail(409, "Chỉ đóng khung giờ chưa có người đặt.");
    return json({ ok: true });
  }
  if (path[0] === "mentor-book") {
    await expireMentorBookings(s);
    const slot = await one(
      "SELECT * FROM mentor_slots WHERE id=?",
      str(b.slot_id),
    );
    if (!slot) fail(404, "Không tìm thấy khung giờ.");
    if (slot.mentor_id === u.id)
      fail(422, "Bạn không đặt lịch với chính mình.");
    const goal = str(b.goal, 5, 1000);
    checkVersion(slot, b);
    const id = uid(),
      expires = new Date(
        Math.min(Date.now() + 86400000, Date.parse(slot.starts_at)),
      ).toISOString();
    const result = await db().batch([
      statement(
        "INSERT OR IGNORE INTO mentor_bookings(id,slot_id,mentor_id,student_id,goal,expires_at,created_at,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mentor_slots x JOIN mentor_profiles p ON p.user_id=x.mentor_id JOIN members m ON m.id=x.mentor_id WHERE x.id=? AND x.status='OPEN' AND x.version=? AND x.starts_at>? AND p.active=1 AND m.is_mentor=1 AND m.blocked=0)",
        id,
        slot.id,
        slot.mentor_id,
        u.id,
        goal,
        expires,
        now(),
        now(),
        slot.id,
        b.version,
        now(),
      ),
      statement(
        "UPDATE mentor_slots SET status='REQUESTED',version=version+1 WHERE id=? AND status='OPEN' AND version=? AND EXISTS(SELECT 1 FROM mentor_bookings WHERE id=?)",
        slot.id,
        b.version,
        id,
      ),
    ]);
    if (!result[1].meta.changes)
      fail(409, "Khung giờ vừa được người khác đặt hoặc không còn mở.");
    return json({ id }, 201);
  }
  if (path[0] === "mentor-booking-action") {
    await expireMentorBookings(s);
    const booking = await one(
      "SELECT b.*,x.starts_at,x.ends_at FROM mentor_bookings b JOIN mentor_slots x ON x.id=b.slot_id WHERE b.id=?",
      str(b.id),
    );
    if (!booking) fail(404, "Không tìm thấy lịch hẹn.");
    const mentor = booking.mentor_id === u.id,
      student = booking.student_id === u.id;
    if (!mentor && !student) fail(403, "Bạn không tham gia lịch hẹn này.");
    checkVersion(booking, b);
    const action = b.action;
    const requiresMentor = ["CONFIRM", "REJECT", "COMPLETE"].includes(action);
    if (requiresMentor && (!mentor || !u.is_mentor))
      fail(403, "Bạn cần quyền mentor để thực hiện thao tác này.");
    let status: string,
      slotStatus: string,
      reason = "",
      meeting = booking.meeting_url;
    if (action === "CONFIRM") {
      if (
        booking.status !== "REQUESTED" ||
        booking.expires_at <= now() ||
        booking.starts_at <= now()
      )
        fail(409, "Yêu cầu không còn hiệu lực.");
      meeting = https(s, b.meeting_url);
      status = "CONFIRMED";
      slotStatus = "CONFIRMED";
    } else if (action === "REJECT") {
      if (booking.status !== "REQUESTED")
        fail(409, "Yêu cầu không còn chờ xác nhận.");
      reason = str(b.reason, 5, 1000);
      status = "REJECTED";
      slotStatus = booking.starts_at > now() ? "OPEN" : "CLOSED";
    } else if (action === "CANCEL") {
      if (
        !["REQUESTED", "CONFIRMED"].includes(booking.status) ||
        booking.starts_at <= now()
      )
        fail(409, "Chỉ hủy lịch chưa bắt đầu và chưa kết thúc.");
      reason = str(b.reason, 5, 1000);
      status = "CANCELLED";
      slotStatus = "OPEN";
    } else if (action === "COMPLETE") {
      if (booking.status !== "CONFIRMED" || booking.ends_at > now())
        fail(409, "Chỉ hoàn tất sau khi buổi đã xác nhận kết thúc.");
      status = "COMPLETED";
      slotStatus = "COMPLETED";
    } else return fail(422, "Thao tác không hợp lệ.");
    // A revocation committed while the request was being validated takes precedence.
    const permission = "(?=0 OR EXISTS(SELECT 1 FROM members WHERE id=? AND is_mentor=1 AND blocked=0))";
    const r = await db().batch([
      statement(
        `UPDATE mentor_slots SET status=?,version=version+1 WHERE id=? AND EXISTS(SELECT 1 FROM mentor_bookings WHERE id=? AND version=? AND status=?) AND ${permission}`,
        slotStatus,
        booking.slot_id,
        booking.id,
        b.version,
        booking.status,
        requiresMentor ? 1 : 0,
        u.id,
      ),
      statement(
        `UPDATE mentor_bookings SET status=?,meeting_url=?,reason=?,version=version+1,updated_at=? WHERE id=? AND version=? AND status=? AND ${permission}`,
        status,
        meeting,
        reason,
        now(),
        booking.id,
        b.version,
        booking.status,
        requiresMentor ? 1 : 0,
        u.id,
      ),
    ]);
    if (!r[1].meta.changes) fail(409, "Lịch hẹn vừa được cập nhật.");
    return json({ ok: true });
  }
  if (path[0] === "mentor-feedback") {
    const booking = await one(
      "SELECT * FROM mentor_bookings WHERE id=? AND student_id=?",
      str(b.id),
      u.id,
    );
    if (!booking) fail(404, "Không tìm thấy buổi học của bạn.");
    if (booking.status !== "COMPLETED")
      fail(409, "Chỉ đánh giá sau khi buổi học hoàn tất.");
    if (!Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5)
      fail(422, "Điểm đánh giá từ 1 đến 5.");
    const comment = str(b.comment || "", 0, 1000);
    const r = await run(
      "INSERT OR IGNORE INTO mentor_feedback(booking_id,student_id,mentor_id,rating,comment,created_at) VALUES(?,?,?,?,?,?)",
      booking.id,
      u.id,
      booking.mentor_id,
      b.rating,
      comment,
      now(),
    );
    if (!r.meta.changes) fail(409, "Bạn đã đánh giá buổi học này.");
    return json({ ok: true });
  }
  return null;
}

export async function searchCourseMaterials(
  s: any,
  u: any,
  courseId: any,
  query: any,
  documents?: { id: string; name: string; content: string }[],
) {
  const { all, fail } = s;
  const c = await s.course(s.str(courseId));
  await s.access(u, c);
  const q = s.str(query, 2, 2000);
  const normalize = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  const stop = new Set([
    "la",
    "va",
    "cua",
    "cho",
    "toi",
    "trong",
    "nhung",
    "mot",
    "duoc",
    "the",
    "nao",
    "voi",
    "ve",
    "gi",
    "co",
    "tai",
    "sao",
  ]);
  const terms = Array.from(new Set(normalize(q).match(/[a-z0-9]{2,}/g) || []))
    .filter((t) => !stop.has(t))
    .slice(0, 15);
  if (!terms.length && !documents)
    fail(422, "Hãy nhập ít nhất một từ khóa cụ thể.");
  const lessons = await all(
    "SELECT id,title,substr(content,1,30000) content,length(content) full_length FROM lessons WHERE course_id=? ORDER BY position LIMIT 100",
    c.id,
  );
  const results: any[] = [];
  for (const l of [
    ...lessons,
    ...(documents ?? []).map((d) => ({
      ...d,
      title: d.name,
      document_id: d.id,
    })),
  ]) {
    const title = normalize(l.title);
    const paragraphs = String(l.content).split(/\n\s*\n/);
    for (let i = 0; i < paragraphs.length; i++) {
      const part = paragraphs[i],
        text = normalize(part);
      const hits = terms.filter((t) => text.includes(t));
      const titleHits = terms.filter((t) => title.includes(t));
      if (!hits.length && !titleHits.length) continue;
      const score = hits.length * 3 + titleHits.length * 4;
      const hitAt = hits.length ? Math.max(0, text.indexOf(hits[0]) - 100) : 0;
      const start = part.lastIndexOf(" ", hitAt) + 1;
      const excerpt =
        (start ? "…" : "") +
        part.slice(start, start + 700) +
        (part.length > start + 700 ? "…" : "");
      results.push({
        lesson_id: l.document_id ? null : l.id,
        ...(l.document_id ? { document_id: l.document_id } : {}),
        lesson_title: l.title,
        course_id: c.id,
        excerpt,
        score,
        paragraph: i + 1,
        matched_terms: hits,
      });
    }
  }
  results.sort((a, b) => b.score - a.score);
  const selected = results.slice(0, 6).map(({ score, ...item }) => item);
  return {
    query: q,
    results: selected,
    searched_lessons: lessons.length,
    limited:
      lessons.length === 100 || lessons.some((l: any) => l.full_length > 30000),
    mode: "EXTRACTIVE_SEARCH",
  };
}
