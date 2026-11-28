import assert from "node:assert/strict";
export async function runLearningChecks({
  request,
  ok,
  database,
  owner,
  other,
  planning,
}) {
  const a = {
      userId: "plan-a",
      displayName: "Người học kế hoạch A",
      email: "plan-a@example.test",
    },
    b = {
      userId: "plan-b",
      displayName: "Người học kế hoạch B",
      email: "plan-b@example.test",
    },
    outside = {
      userId: "outside",
      displayName: "Người ngoài khóa",
      email: "outside@example.test",
    };
  const course = "du-lieu-excel",
    lesson = "du-lieu-excel-1",
    iso = (n) => new Date(Date.now() + n * 60000).toISOString();
  const deadline = planning.zonedDay(
    new Date(Date.now() + 14 * 86400000),
    "Asia/Ho_Chi_Minh",
  );
  for (const person of [a, b, outside])
    ok(
      "create learning service account " + person.userId,
      await request(person, "state"),
    );
  ok("planner requires authentication", await request(null, "planner"), 401);
  ok(
    "goal requires course enrollment",
    await request(a, "goal-save", {
      title: "Mục tiêu chưa ghi danh",
      course_id: course,
      target_date: deadline,
      weekly_minutes: 120,
      timezone: "Asia/Ho_Chi_Minh",
    }),
    403,
  );
  for (const person of [a, b])
    ok(
      "enroll for planning and community " + person.userId,
      await request(person, "enroll", { course_id: course }),
    );
  const payload = {
    title: "Dùng công thức và biểu đồ tự tin hơn",
    course_id: course,
    target_date: deadline,
    weekly_minutes: 120,
    timezone: "Asia/Ho_Chi_Minh",
  };
  ok(
    "past goal deadline rejected",
    await request(a, "goal-save", { ...payload, target_date: "2020-01-01" }),
    422,
  );
  ok(
    "invalid calendar date rejected",
    await request(a, "goal-save", { ...payload, target_date: "2027-02-30" }),
    422,
  );
  ok(
    "invalid timezone rejected",
    await request(a, "goal-save", { ...payload, timezone: "Mars/Olympus" }),
    422,
  );
  ok(
    "zero weekly minutes rejected",
    await request(a, "goal-save", { ...payload, weekly_minutes: 0 }),
    422,
  );
  const goal = ok(
    "learner creates private goal",
    await request(a, "goal-save", payload),
    201,
  );
  const own = ok("planner returns own goal", await request(a, "planner"));
  assert.equal(own.goals.length, 1);
  assert.equal(own.goals[0].id, goal.id);
  const privateOther = ok(
    "another learner cannot see private goal",
    await request(b, "planner"),
  );
  assert.equal(privateOther.goals.length, 0);
  ok(
    "admin cannot edit another learners goal",
    await request(owner, "goal-save", { ...payload, id: goal.id, version: 1 }),
    404,
  );
  ok(
    "another learner cannot archive goal",
    await request(b, "goal-status", {
      id: goal.id,
      version: 1,
      status: "ARCHIVED",
    }),
    404,
  );
  ok(
    "goal changes preserve version guard",
    await request(a, "goal-save", {
      ...payload,
      id: goal.id,
      version: 1,
      title: "Mục tiêu đã cập nhật",
    }),
  );
  ok(
    "stale goal change rejected",
    await request(a, "goal-save", { ...payload, id: goal.id, version: 1 }),
    409,
  );
  const secondGoal = ok(
    "second learner creates own goal",
    await request(b, "goal-save", payload),
    201,
  );
  const start = iso(2880),
    sessionBody = {
      goal_id: goal.id,
      title: "Ôn công thức cơ bản",
      lesson_id: lesson,
      starts_at: start,
      duration_minutes: 30,
      timezone: "Asia/Ho_Chi_Minh",
      reminder_minutes: 15,
    };
  ok(
    "session rejects another persons goal",
    await request(b, "session-save", sessionBody),
    404,
  );
  ok(
    "session rejects cross-course lesson",
    await request(a, "session-save", {
      ...sessionBody,
      lesson_id: "web-can-ban-1",
    }),
    422,
  );
  ok(
    "session rejects ambiguous time without offset",
    await request(a, "session-save", {
      ...sessionBody,
      starts_at: start.slice(0, 16),
    }),
    422,
  );
  ok(
    "session rejects a past time",
    await request(a, "session-save", { ...sessionBody, starts_at: iso(-60) }),
    422,
  );
  const session = ok(
    "create a scheduled session",
    await request(a, "session-save", sessionBody),
    201,
  );
  const timeline = ok(
    "planner shows canonical UTC and timezone",
    await request(a, "planner"),
  );
  const x = timeline.sessions.find((x) => x.id === session.id);
  assert.equal(x.starts_at, start);
  assert.equal(x.timezone, "Asia/Ho_Chi_Minh");
  assert.equal(x.status, "PLANNED");
  ok(
    "overlapping own session rejected",
    await request(a, "session-save", {
      ...sessionBody,
      title: "Bị trùng lịch",
      starts_at: new Date(Date.parse(start) + 15 * 60000).toISOString(),
    }),
    409,
  );
  ok(
    "same time is available to a different learner",
    await request(b, "session-save", {
      ...sessionBody,
      goal_id: secondGoal.id,
    }),
    201,
  );
  ok(
    "session editing rejects other user",
    await request(b, "session-save", {
      ...sessionBody,
      id: session.id,
      version: 1,
      goal_id: secondGoal.id,
    }),
    404,
  );
  ok(
    "cannot complete a future session",
    await request(a, "session-status", {
      id: session.id,
      version: 1,
      status: "DONE",
    }),
    422,
  );
  ok(
    "reschedule updates version",
    await request(a, "session-save", {
      ...sessionBody,
      id: session.id,
      version: 1,
      starts_at: iso(3000),
    }),
  );
  ok(
    "stale session update rejected",
    await request(a, "session-save", {
      ...sessionBody,
      id: session.id,
      version: 1,
    }),
    409,
  );
  const dueStart = iso(10),
    due = ok(
      "create due reminder session",
      await request(a, "session-save", {
        ...sessionBody,
        title: "Phiên sắp bắt đầu",
        starts_at: dueStart,
      }),
      201,
    );
  const firstNotifications = ok(
    "due study reminder is generated",
    await request(a, "notifications"),
  );
  assert.equal(
    firstNotifications.rows.filter((n) => n.kind === "STUDY").length,
    1,
  );
  const notice = firstNotifications.rows.find((n) => n.kind === "STUDY");
  const again = ok(
    "repeated polling does not duplicate reminder",
    await request(a, "notifications"),
  );
  assert.equal(again.rows.length, firstNotifications.rows.length);
  assert.equal(again.unread, 1);
  ok(
    "another user cannot mark a private reminder read",
    await request(b, "notification-read", { id: notice.id }),
    404,
  );
  ok(
    "owner marks own notification read",
    await request(a, "notification-read", { id: notice.id }),
  );
  assert.equal((await request(a, "notifications")).data.unread, 0);
  ok(
    "move due session into future",
    await request(a, "session-save", {
      ...sessionBody,
      id: due.id,
      version: 1,
      title: "Phiên đổi giờ",
      starts_at: iso(90),
    }),
  );
  assert.equal((await request(a, "notifications")).data.rows.length, 0);
  ok(
    "stale notification stays invalid after reschedule",
    await request(a, "notifications"),
  );
  ok(
    "cancel session suppresses future reminder",
    await request(a, "session-status", {
      id: due.id,
      version: 2,
      status: "CANCELLED",
    }),
  );
  ok(
    "cancelled session cannot be rescheduled",
    await request(a, "session-save", {
      ...sessionBody,
      id: due.id,
      version: 3,
      starts_at: iso(10),
    }),
    409,
  );
  ok(
    "preferences can disable study reminders",
    await request(a, "learning-preferences", {
      timezone: "America/New_York",
      reminders_enabled: false,
      version: 0,
    }),
  );
  ok(
    "stale preferences rejected",
    await request(a, "learning-preferences", {
      timezone: "UTC",
      reminders_enabled: true,
      version: 0,
    }),
    409,
  );
  const quiet = ok(
    "new session while reminders disabled",
    await request(a, "session-save", {
      ...sessionBody,
      title: "Phiên yên lặng",
      starts_at: iso(12),
    }),
    201,
  );
  assert.equal((await request(a, "notifications")).data.rows.length, 0);
  ok(
    "reminders can be enabled again",
    await request(a, "learning-preferences", {
      timezone: "Asia/Ho_Chi_Minh",
      reminders_enabled: true,
      version: 1,
    }),
  );
  const enabled = ok(
    "due session creates one notification after enabling",
    await request(a, "notifications"),
  );
  assert.equal(enabled.rows.length, 1);
  ok(
    "cancelled session reminders cannot reappear",
    await request(a, "notifications"),
  );
  assert.equal(
    database
      .prepare(
        "SELECT count(*) n FROM learning_notifications WHERE session_id=? AND invalidated=0",
      )
      .get(due.id).n,
    0,
  );
  const completedBefore = database
    .prepare("SELECT count(*) n FROM completions WHERE user_id=?")
    .get(a.userId).n;
  database
    .prepare("UPDATE study_sessions SET starts_at=?,reminder_at=? WHERE id=?")
    .run(iso(-5), iso(-20), quiet.id);
  ok(
    "past session can be marked done",
    await request(a, "session-status", {
      id: quiet.id,
      version: 1,
      status: "DONE",
    }),
  );
  assert.equal(
    database
      .prepare("SELECT count(*) n FROM completions WHERE user_id=?")
      .get(a.userId).n,
    completedBefore,
  );
  assert.equal((await request(a, "notifications")).data.rows.length, 0);
  ok(
    "a completed session cannot be cancelled again",
    await request(a, "session-status", {
      id: quiet.id,
      version: 2,
      status: "CANCELLED",
    }),
    409,
  );
  database
    .prepare("UPDATE learning_goals SET target_date=? WHERE id=?")
    .run("2020-01-01", goal.id);
  const overdue = ok(
    "expired goal remains visible",
    await request(a, "planner"),
  );
  assert.equal(overdue.goals[0].target_date, "2020-01-01");
  ok(
    "expired goal title can be edited without dropping history",
    await request(a, "goal-save", {
      ...payload,
      id: goal.id,
      version: 2,
      target_date: "2020-01-01",
      title: "Điều chỉnh mục tiêu quá hạn",
    }),
  );
  ok(
    "goal can be archived",
    await request(a, "goal-status", {
      id: goal.id,
      version: 3,
      status: "ARCHIVED",
    }),
  );
  ok(
    "archived goal cannot receive new sessions",
    await request(a, "session-save", { ...sessionBody, starts_at: iso(60) }),
    409,
  );
  ok(
    "planner range is bounded",
    await request(
      a,
      "planner?from=2026-01-01T00:00:00Z&to=2027-01-01T00:00:00Z",
    ),
    422,
  );
  assert.equal(
    planning.localToUTC("2026-11-02T19:00", "Asia/Ho_Chi_Minh"),
    "2026-11-02T12:00:00.000Z",
  );
  assert.equal(
    planning.localToUTC("2026-03-08T02:30", "America/New_York"),
    null,
  );
  assert.equal(
    planning.localToUTC("2026-02-30T19:00", "Asia/Ho_Chi_Minh"),
    null,
  );
  assert.equal(
    planning.zonedDay("2026-11-02T00:30:00Z", "America/New_York"),
    "2026-11-01",
  );
  ok("community requires sign-in", await request(null, "community"), 401);
  const groups = ok(
    "member sees enrolled course groups",
    await request(a, "community"),
  );
  assert.ok(groups.some((g) => g.id === course));
  ok(
    "outsider cannot read course feed",
    await request(outside, "community/" + course),
    403,
  );
  ok(
    "unrelated instructor cannot read course feed",
    await request(other, "community/" + course),
    403,
  );
  ok(
    "course owner can read group without enrollment",
    await request(owner, "community/" + course),
  );
  ok(
    "oversize post rejected",
    await request(a, "post-save", {
      course_id: course,
      title: "Dài quá",
      body: "x".repeat(5001),
    }),
    422,
  );
  const postKey = crypto.randomUUID(),
    postBody = {
      course_id: course,
      title: "Vì sao tham chiếu tuyệt đối hữu ích?",
      body: 'Mình muốn hiểu rõ hơn cách dùng $C$2. <script>alert("text only")</script>',
      client_id: postKey,
    };
  const post = ok(
    "member creates discussion post",
    await request(a, "post-save", postBody),
    201,
  );
  const replay = ok(
    "replaying post request is idempotent",
    await request(a, "post-save", postBody),
  );
  assert.equal(replay.id, post.id);
  assert.equal(
    database
      .prepare("SELECT count(*) n FROM discussion_posts WHERE id=?")
      .get(post.id).n,
    1,
  );
  ok(
    "another user cannot reuse client request id",
    await request(b, "post-save", postBody),
    409,
  );
  const thread = ok(
    "members read thread as plain text",
    await request(b, `community/${course}/${post.id}`),
  );
  assert.match(thread.post.body, /<script>/);
  assert.equal(thread.post.can_edit, false);
  ok(
    "unrelated user cannot post",
    await request(outside, "post-save", postBody),
    403,
  );
  ok(
    "course owner cannot edit student post",
    await request(owner, "post-save", { ...postBody, id: post.id, version: 1 }),
    403,
  );
  ok(
    "other member cannot edit student post",
    await request(b, "post-save", { ...postBody, id: post.id, version: 1 }),
    403,
  );
  ok(
    "author can edit own post",
    await request(a, "post-save", {
      ...postBody,
      id: post.id,
      version: 1,
      title: "Một câu hỏi về tham chiếu tuyệt đối",
    }),
  );
  ok(
    "stale post edit rejected",
    await request(a, "post-save", { ...postBody, id: post.id, version: 1 }),
    409,
  );
  const commentKey = crypto.randomUUID(),
    commentBody = {
      post_id: post.id,
      body: "Dấu $ giúp cố định cột và hàng khi sao chép công thức.",
      client_id: commentKey,
    };
  const comment = ok(
    "member adds reply",
    await request(b, "comment-save", commentBody),
    201,
  );
  ok(
    "reply replay does not duplicate comment or notification",
    await request(b, "comment-save", commentBody),
  );
  assert.equal(
    database
      .prepare("SELECT count(*) n FROM discussion_comments WHERE id=?")
      .get(comment.id).n,
    1,
  );
  assert.equal(
    database
      .prepare(
        "SELECT count(*) n FROM learning_notifications WHERE comment_id=?",
      )
      .get(comment.id).n,
    1,
  );
  const replyNotification = ok(
    "post author receives reply notification",
    await request(a, "notifications"),
  );
  assert.ok(replyNotification.rows.some((n) => n.kind === "REPLY"));
  assert.equal(
    (await request(b, "notifications")).data.rows.filter(
      (n) => n.kind === "REPLY",
    ).length,
    0,
  );
  ok(
    "post author cannot edit another members reply",
    await request(a, "comment-save", {
      post_id: post.id,
      id: comment.id,
      version: 1,
      body: "Tự ý sửa",
    }),
    403,
  );
  ok(
    "reply author edits own reply",
    await request(b, "comment-save", {
      post_id: post.id,
      id: comment.id,
      version: 1,
      body: "Dấu $ cố định tham chiếu trong công thức.",
    }),
  );
  ok(
    "stale reply edit rejected",
    await request(b, "comment-save", {
      post_id: post.id,
      id: comment.id,
      version: 1,
      body: "Phiên bản cũ",
    }),
    409,
  );
  ok(
    "reply author can soft-delete",
    await request(b, "discussion-delete", {
      id: comment.id,
      version: 2,
      target_type: "COMMENT",
    }),
  );
  const deletedReply = ok(
    "deleted reply becomes a placeholder",
    await request(a, `community/${course}/${post.id}`),
  );
  assert.equal(deletedReply.comments[0].deleted, 1);
  assert.equal(deletedReply.comments[0].body, "");
  assert.ok(
    database
      .prepare("SELECT body FROM discussion_comments WHERE id=?")
      .get(comment.id).body,
  );
  assert.equal(
    (await request(a, "notifications")).data.rows.filter(
      (n) => n.kind === "REPLY",
    ).length,
    0,
  );
  const report = ok(
    "member reports post with reason",
    await request(b, "discussion-report", {
      target_type: "POST",
      target_id: post.id,
      reason: "Cần xem xét ngữ cảnh và nội dung bài viết.",
    }),
  );
  const duplicateReport = ok(
    "duplicate open report is reused",
    await request(b, "discussion-report", {
      target_type: "POST",
      target_id: post.id,
      reason: "Báo cáo lặp lại cùng nội dung.",
    }),
  );
  assert.equal(report.id, duplicateReport.id);
  ok(
    "learner cannot inspect moderation reports",
    await request(b, "discussion-reports"),
    403,
  );
  ok(
    "learner cannot resolve reports",
    await request(b, "discussion-resolve", {
      id: report.id,
      version: 1,
      action: "HIDE",
      reason: "Tự ý xử lý",
    }),
    403,
  );
  const moderation = ok(
    "admin sees targeted report context",
    await request(owner, "discussion-reports"),
  );
  assert.ok(
    moderation.rows.some(
      (r) => r.id === report.id && r.target.body.includes("$C$2"),
    ),
  );
  ok(
    "review requires a reason",
    await request(owner, "discussion-resolve", {
      id: report.id,
      version: 1,
      action: "KEEP",
    }),
    422,
  );
  ok(
    "admin keeps valid discussion",
    await request(owner, "discussion-resolve", {
      id: report.id,
      version: 1,
      action: "KEEP",
      reason: "Câu hỏi liên quan trực tiếp đến bài học.",
    }),
  );
  ok(
    "same resolution replay is idempotent",
    await request(owner, "discussion-resolve", {
      id: report.id,
      version: 1,
      action: "KEEP",
      reason: "Câu hỏi liên quan trực tiếp đến bài học.",
    }),
  );
  ok(
    "kept post remains available",
    await request(b, `community/${course}/${post.id}`),
  );
  const againReport = ok(
    "a later open report is allowed after review",
    await request(b, "discussion-report", {
      target_type: "POST",
      target_id: post.id,
      reason: "Cần xem xét lại nội dung sau chỉnh sửa.",
    }),
  );
  assert.notEqual(againReport.id, report.id);
  ok(
    "stale resolution rejected",
    await request(owner, "discussion-resolve", {
      id: againReport.id,
      version: 99,
      action: "HIDE",
      reason: "Không đúng phiên bản.",
    }),
    409,
  );
  ok(
    "admin hides reported post",
    await request(owner, "discussion-resolve", {
      id: againReport.id,
      version: 1,
      action: "HIDE",
      reason: "Ẩn để xử lý nội dung không phù hợp.",
    }),
  );
  ok(
    "hidden post cannot be read even by author",
    await request(a, `community/${course}/${post.id}`),
    410,
  );
  assert.equal(
    (await request(a, "community/" + course)).data.posts.some(
      (p) => p.id === post.id,
    ),
    false,
  );
  assert.ok(
    database
      .prepare(
        "SELECT reason,request_id FROM audit WHERE action='Ẩn nội dung cộng đồng' AND resource=?",
      )
      .get("POST:" + post.id).request_id,
  );
  const secondPost = ok(
    "create another post for reply moderation",
    await request(a, "post-save", {
      course_id: course,
      title: "Thử giải thích bằng ví dụ nhỏ",
      body: "Mời mọi người chia sẻ ví dụ về hàm SUM.",
    }),
    201,
  );
  const secondComment = ok(
    "create reply to be reviewed",
    await request(b, "comment-save", {
      post_id: secondPost.id,
      body: "Một phản hồi cần được quản trị viên xem xét.",
    }),
    201,
  );
  const commentReport = ok(
    "member reports a reply",
    await request(a, "discussion-report", {
      target_type: "COMMENT",
      target_id: secondComment.id,
      reason: "Phản hồi cần được xem xét trong ngữ cảnh.",
    }),
  );
  const secondReporter = ok(
    "another member reports same reply",
    await request(b, "discussion-report", {
      target_type: "COMMENT",
      target_id: secondComment.id,
      reason: "Báo cáo bổ sung cho cùng phản hồi.",
    }),
  );
  ok(
    "admin hides reported reply",
    await request(owner, "discussion-resolve", {
      id: commentReport.id,
      version: 1,
      action: "HIDE",
      reason: "Phản hồi không phù hợp với cuộc thảo luận.",
    }),
  );
  assert.equal(
    database
      .prepare("SELECT status FROM discussion_reports WHERE id=?")
      .get(secondReporter.id).status,
    "HIDE",
  );
  const hiddenComment = (
    await request(a, `community/${course}/${secondPost.id}`)
  ).data.comments[0];
  assert.equal(hiddenComment.hidden, 1);
  assert.equal(hiddenComment.body, "");
  ok(
    "author cannot edit hidden reply",
    await request(b, "comment-save", {
      post_id: secondPost.id,
      id: secondComment.id,
      version: 2,
      body: "Cố sửa để hiện lại",
    }),
    409,
  );
  ok(
    "author can remove own post",
    await request(a, "discussion-delete", {
      id: secondPost.id,
      version: 1,
      target_type: "POST",
    }),
  );
  ok(
    "deleted parent prevents reading replies",
    await request(b, `community/${course}/${secondPost.id}`),
    410,
  );
  const spam = {
    userId: "rate-user",
    displayName: "Rate limit test",
    email: "rate@example.test",
  };
  ok("create rate test member", await request(spam, "state"));
  ok(
    "enroll rate test member",
    await request(spam, "enroll", { course_id: course }),
  );
  let lastPost;
  for (let i = 0; i < 5; i++)
    lastPost = ok(
      "post within shared per-minute limit " + i,
      await request(spam, "post-save", {
        course_id: course,
        title: "Thảo luận kiểm tra số " + i,
        body: "Nội dung kiểm tra giới hạn đăng bài.",
      }),
      201,
    );
  ok(
    "sixth post in a minute is rejected",
    await request(spam, "post-save", {
      course_id: course,
      title: "Bài vượt hạn mức",
      body: "Không được tạo quá năm bài trong một phút.",
    }),
    429,
  );
  ok(
    "posting limit includes replies",
    await request(spam, "comment-save", {
      post_id: lastPost.id,
      body: "Phản hồi cũng dùng cùng hạn mức.",
    }),
    429,
  );
  ok(
    "another author cannot delete rate test post",
    await request(owner, "discussion-delete", {
      id: lastPost.id,
      version: 1,
      target_type: "POST",
    }),
    403,
  );
  // Force pagination data without waiting for a live minute, preserving the exact read path.
  const insert = database.prepare(
    "INSERT INTO discussion_comments(id,post_id,user_id,body,created_at,updated_at) VALUES(?,?,?,?,?,?)",
  );
  for (let i = 0; i < 23; i++)
    insert.run(
      crypto.randomUUID(),
      lastPost.id,
      a.userId,
      "Phản hồi phân trang " + i,
      new Date(Date.now() - 86400000 + i * 1000).toISOString(),
      new Date().toISOString(),
    );
  const page1 = ok(
    "thread replies use bounded first page",
    await request(a, `community/${course}/${lastPost.id}?page=1`),
  );
  assert.equal(page1.comments.length, 20);
  assert.equal(page1.total, 23);
  const page2 = ok(
    "thread replies use second page",
    await request(a, `community/${course}/${lastPost.id}?page=2`),
  );
  assert.equal(page2.comments.length, 3);
  assert.ok(
    page2.comments.every((c) => !page1.comments.some((x) => x.id === c.id)),
  );
  const currentCourse = (await request(owner, "courses/" + course)).data;
  ok(
    "admin can hide a course with group activity",
    await request(owner, "moderate", {
      course_id: course,
      version: currentCourse.version,
      hidden: true,
      reason: "Kiểm tra thu hồi quyền nhóm khi khóa tạm ẩn.",
    }),
  );
  ok(
    "hidden course blocks member feed",
    await request(a, "community/" + course),
    403,
  );
  ok(
    "hidden course blocks course owner group feed",
    await request(owner, "community/" + course),
    403,
  );
  ok(
    "hidden course blocks new group writes",
    await request(b, "comment-save", {
      post_id: lastPost.id,
      body: "Không được đăng ở khóa tạm ẩn.",
    }),
    403,
  );
  const hiddenGroups = ok(
    "hidden group disappears from member list",
    await request(a, "community"),
  );
  assert.equal(
    hiddenGroups.some((g) => g.id === course),
    false,
  );
  const privateAfterHide = ok(
    "personal goals persist after moderation",
    await request(a, "planner"),
  );
  assert.ok(
    privateAfterHide.goals.some(
      (g) => g.id === goal.id && g.course_hidden === 1,
    ),
  );
  assert.ok(
    (await request(a, "notifications")).data.rows.every(
      (n) => !n.link.startsWith("community/" + course),
    ),
  );
  console.log(
    "PASS timezone, DST and legacy data boundary checks for learning services",
  );
}
