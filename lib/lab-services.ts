// Untrusted programs are submitted only to a separately operated Judge0 service.
// No eval, subprocess, shell, or code execution occurs in the application Worker.
function provider(s: any) {
  try {
    const u = new URL(s.env.JUDGE0_URL || "");
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(
        u.hostname,
      )
    )
      throw new Error();
    return u.href.replace(/\/$/, "");
  } catch {
    return s.fail(503, "Lab chưa được kết nối với dịch vụ chạy mã riêng.");
  }
}
async function remote(s: any, path: string, body?: any) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (s.env.JUDGE0_TOKEN) headers["X-Auth-Token"] = s.env.JUDGE0_TOKEN;
  let response;
  try {
    response = await fetch(provider(s) + path, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
  } catch {
    return s.fail(503, "Không kết nối được dịch vụ chạy mã. Hãy thử lại sau.");
  }
  if (!response.ok)
    return s.fail(
      503,
      "Dịch vụ chạy mã chưa sẵn sàng hoặc cấu hình truy cập chưa đúng.",
    );
  const text = await response.text();
  if (text.length > 256000)
    return s.fail(503, "Phản hồi dịch vụ vượt giới hạn.");
  try {
    return JSON.parse(text);
  } catch {
    return s.fail(503, "Dịch vụ chạy mã trả dữ liệu không hợp lệ.");
  }
}
async function exercise(s: any, id: string) {
  const l = await s.one("SELECT * FROM lab_exercises WHERE id=?", id);
  if (!l) s.fail(404, "Không tìm thấy bài lab.");
  return l;
}
function resultView(run: any) {
  const snapshot = JSON.parse(run.snapshot);
  return {
    id: run.id,
    lab_id: run.lab_id,
    course_id: run.course_id,
    lab_version: run.lab_version,
    title: snapshot.title,
    source_code: run.source_code,
    status: run.status,
    score: run.score,
    version: run.version,
    message: run.message,
    created_at: run.created_at,
    results: JSON.parse(run.results),
  };
}
async function ownRun(s: any, u: any, id: string) {
  const r = await s.one(
    "SELECT * FROM lab_runs WHERE id=? AND user_id=?",
    id,
    u.id,
  );
  if (!r) s.fail(404, "Không tìm thấy lượt chạy của bạn.");
  if (["SUBMITTING", "RUNNING"].includes(r.status))
    await s.access(u, await s.course(r.course_id));
  return r;
}
export async function labRead(s: any, req: Request, path: string[], u: any) {
  if (path[0] === "course-labs" && path[1]) {
    const c = await s.course(path[1]);
    await s.access(u, c);
    const author = s.owns(u, c);
    const rows = await s.all(
      `SELECT * FROM lab_exercises WHERE course_id=? ${author ? "" : "AND status='PUBLISHED'"} ORDER BY created_at,id LIMIT 100`,
      c.id,
    );
    return s.json({
      configured: !!s.env.JUDGE0_URL,
      can_edit: s.canEdit(u, c),
      labs: rows.map((r: any) => ({
        ...r,
        cases: author
          ? JSON.parse(r.cases)
          : JSON.parse(r.cases).filter((x: any) => !x.hidden),
        language: "Python 3",
      })),
      runs: await s.all(
        "SELECT id,lab_id,lab_version,status,score,created_at FROM lab_runs WHERE user_id=? AND course_id=? ORDER BY created_at DESC LIMIT 20",
        u.id,
        c.id,
      ),
    });
  }
  if (path[0] === "lab-run" && path[1])
    return s.json(resultView(await ownRun(s, u, path[1])));
  return null;
}
export async function labWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] === "lab-save") {
    const c = await s.course(s.str(b.course_id));
    s.assertEditable(u, c);
    const title = s.str(b.title, 3, 150),
      instructions = s.str(b.instructions, 10, 10000),
      starter = s.str(b.starter_code || "", 0, 20000);
    if (
      !Array.isArray(b.cases) ||
      b.cases.length < 1 ||
      b.cases.length > 5 ||
      !b.cases.every(
        (x: any) =>
          x &&
          typeof x.stdin === "string" &&
          x.stdin.length <= 4000 &&
          typeof x.expected_output === "string" &&
          x.expected_output.length <= 4000 &&
          typeof x.hidden === "boolean",
      ) ||
      !b.cases.some((x: any) => !x.hidden)
    )
      s.fail(
        422,
        "Bài thực hành cần từ 1 đến 5 bộ kiểm tra, trong đó có ít nhất một bộ công khai. Mỗi dữ liệu đầu vào và đầu ra tối đa 4.000 ký tự.",
      );
    const cases = JSON.stringify(
      b.cases.map((x: any) => ({
        stdin: x.stdin,
        expected_output: x.expected_output,
        hidden: x.hidden,
      })),
    );
    if (b.id) {
      const l = await exercise(s, s.str(b.id));
      if (l.course_id !== c.id) s.fail(422, "Lab nằm ngoài khóa.");
      s.checkVersion(l, b);
      const r = await s.run(
        "UPDATE lab_exercises SET title=?,instructions=?,starter_code=?,cases=?,version=version+1,updated_at=? WHERE id=? AND version=? AND " +
          s.editGuard,
        title,
        instructions,
        starter,
        cases,
        s.now(),
        l.id,
        b.version,
        c.id,
        c.version,
      );
      if (!r.meta.changes) s.fail(409, "Lab vừa được thay đổi.");
      return s.json({ id: l.id });
    }
    const id = s.uid();
    const r = await s.run(
      "INSERT INTO lab_exercises(id,course_id,title,instructions,starter_code,cases,created_at,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE " +
        s.editGuard,
      id,
      c.id,
      title,
      instructions,
      starter,
      cases,
      s.now(),
      s.now(),
      c.id,
      c.version,
    );
    if (!r.meta.changes) s.fail(409, "Khóa học vừa thay đổi.");
    return s.json({ id }, 201);
  }
  if (path[0] === "lab-status") {
    const l = await exercise(s, s.str(b.id)),
      c = await s.course(l.course_id);
    s.assertEditable(u, c);
    s.checkVersion(l, b);
    if (!["PUBLISHED", "ARCHIVED"].includes(b.status))
      s.fail(422, "Trạng thái không hợp lệ.");
    const r = await s.run(
      "UPDATE lab_exercises SET status=?,version=version+1,updated_at=? WHERE id=? AND version=? AND " +
        s.editGuard,
      b.status,
      s.now(),
      l.id,
      b.version,
      c.id,
      c.version,
    );
    if (!r.meta.changes) s.fail(409, "Lab đã thay đổi.");
    return s.json({ ok: true });
  }
  if (path[0] === "lab-start") {
    const l = await exercise(s, s.str(b.lab_id)),
      c = await s.course(l.course_id);
    await s.access(u, c);
    if (l.status !== "PUBLISHED") s.fail(403, "Bài lab hiện không mở.");
    if (
      !(await s.one(
        "SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?",
        u.id,
        c.id,
      ))
    )
      s.fail(403, "Hãy tham gia khóa học trước khi chạy bài thực hành.");
    const source = s.str(b.source_code, 1, 20000),
      id = s.str(b.request_id, 36, 36);
    if (!/^[a-f0-9-]{36}$/i.test(id)) s.fail(422, "Mã yêu cầu không hợp lệ.");
    provider(s);
    const duplicate = await s.one(
      "SELECT * FROM lab_runs WHERE id=? AND user_id=?",
      id,
      u.id,
    );
    if (duplicate) return s.json(resultView(duplicate));
    await s.run(
      "UPDATE lab_runs SET status='TIMED_OUT',message='Lượt chạy quá thời gian chờ.',version=version+1,updated_at=? WHERE user_id=? AND lab_id=? AND status IN('SUBMITTING','RUNNING') AND expires_at<=?",
      s.now(),
      u.id,
      l.id,
      s.now(),
    );
    const active = await s.one(
      "SELECT * FROM lab_runs WHERE user_id=? AND lab_id=? AND status IN('SUBMITTING','RUNNING')",
      u.id,
      l.id,
    );
    if (active) return s.json(resultView(active));
    const count = await s.one(
      "SELECT count(*) n FROM lab_runs WHERE user_id=? AND created_at>?",
      u.id,
      new Date(Date.now() - 60000).toISOString(),
    );
    if (count.n >= 2) s.fail(429, "Tối đa hai lượt lab mới mỗi phút.");
    const config = await remote(s, "/config_info");
    if (config.enable_network !== false && config.allow_enable_network !== true)
      s.fail(503, "Dịch vụ lab chưa cho phép tắt mạng cho chương trình.");
    const inserted = await s.run(
      "INSERT OR IGNORE INTO lab_runs(id,lab_id,course_id,user_id,lab_version,snapshot,source_code,created_at,updated_at,expires_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM lab_runs WHERE user_id=? AND created_at>?)<50 AND (SELECT count(*) FROM lab_runs WHERE user_id=? AND created_at>?)<2",
      id,
      l.id,
      c.id,
      u.id,
      l.version,
      JSON.stringify({ title: l.title, cases: JSON.parse(l.cases) }),
      source,
      s.now(),
      s.now(),
      new Date(Date.now() + 120000).toISOString(),
      u.id,
      new Date(Date.now() - 86400000).toISOString(),
      u.id,
      new Date(Date.now() - 60000).toISOString(),
    );
    if (!inserted.meta.changes) {
      const running = await s.one(
        "SELECT * FROM lab_runs WHERE user_id=? AND lab_id=? AND status IN('SUBMITTING','RUNNING')",
        u.id,
        l.id,
      );
      if (running) return s.json(resultView(running));
      s.fail(429, "Tối đa 50 lượt lab mới mỗi ngày.");
    }
    try {
      const cases = JSON.parse(l.cases),
        tokens = await remote(s, "/submissions/batch?base64_encoded=false", {
          submissions: cases.map((t: any) => ({
            language_id: 71,
            source_code: source,
            stdin: t.stdin,
            expected_output: t.expected_output,
            enable_network: false,
            cpu_time_limit: 2,
            wall_time_limit: 5,
            memory_limit: 65536,
            stack_limit: 32768,
            max_file_size: 512,
            max_processes_and_or_threads: 1,
            number_of_runs: 1,
          })),
        });
      if (
        !Array.isArray(tokens) ||
        tokens.length !== cases.length ||
        !tokens.every(
          (x: any) =>
            typeof x.token === "string" && /^[a-z0-9-]{10,100}$/i.test(x.token),
        )
      )
        s.fail(503, "Dịch vụ không nhận đủ test của lượt chạy.");
      await s.run(
        "UPDATE lab_runs SET tokens=?,status='RUNNING',version=version+1,updated_at=? WHERE id=? AND status='SUBMITTING'",
        JSON.stringify(tokens.map((x: any) => x.token)),
        s.now(),
        id,
      );
    } catch (e) {
      await s.run(
        "UPDATE lab_runs SET status='FAILED',message='Không gửi được đầy đủ bài chạy đến dịch vụ. Có thể thử lại bằng lượt mới.',version=version+1,updated_at=? WHERE id=?",
        s.now(),
        id,
      );
      throw e;
    }
    return s.json(resultView(await ownRun(s, u, id)), 201);
  }
  if (path[0] === "lab-refresh") {
    const r = await ownRun(s, u, s.str(b.id));
    if (!["SUBMITTING", "RUNNING"].includes(r.status))
      return s.json(resultView(r));
    if (r.expires_at <= s.now()) {
      await s.run(
        "UPDATE lab_runs SET status='TIMED_OUT',message='Quá 2 phút chờ kết quả.',version=version+1,updated_at=? WHERE id=? AND status IN('SUBMITTING','RUNNING')",
        s.now(),
        r.id,
      );
      return s.json(resultView(await ownRun(s, u, r.id)));
    }
    if (
      r.status === "SUBMITTING" ||
      Date.now() - Date.parse(r.updated_at) < 3000
    )
      return s.json(resultView(r));
    // Claim this polling interval before the external read; duplicate clicks do not multiply requests.
    const claim = await s.run(
      "UPDATE lab_runs SET version=version+1,updated_at=? WHERE id=? AND version=? AND status='RUNNING'",
      s.now(),
      r.id,
      r.version,
    );
    if (!claim.meta.changes)
      return s.json(resultView(await ownRun(s, u, r.id)));
    const tokens = JSON.parse(r.tokens),
      data = await remote(
        s,
        "/submissions/batch?" +
          new URLSearchParams({
            tokens: tokens.join(","),
            base64_encoded: "false",
            fields: "token,status,stdout,stderr,compile_output,time,memory",
          }),
      );
    if (
      !Array.isArray(data.submissions) ||
      data.submissions.length !== tokens.length
    )
      s.fail(503, "Kết quả dịch vụ không đầy đủ.");
    const cases = JSON.parse(r.snapshot).cases;
    const results = tokens.map((token: string, i: number) => {
      const x = data.submissions.find((t: any) => t.token === token);
      if (!x || !Number.isInteger(x.status?.id))
        s.fail(503, "Kết quả test không hợp lệ.");
      const status = x.status.id;
      return {
        index: i + 1,
        hidden: cases[i].hidden,
        status,
        passed: status === 3,
        output: cases[i].hidden
          ? undefined
          : String(x.stdout || "").slice(0, 4000),
        error: cases[i].hidden
          ? undefined
          : String(x.stderr || x.compile_output || "").slice(0, 4000),
        time: x.time,
        memory: x.memory,
      };
    });
    const done = results.every((x: any) => x.status > 2);
    await s.run(
      "UPDATE lab_runs SET results=?,status=?,score=?,version=version+1,updated_at=? WHERE id=? AND status='RUNNING' AND version=?",
      JSON.stringify(results),
      done ? "COMPLETED" : "RUNNING",
      done
        ? Math.round(
            (results.filter((x: any) => x.passed).length / results.length) *
              100,
          )
        : null,
      s.now(),
      r.id,
      r.version + 1,
    );
    return s.json(resultView(await ownRun(s, u, r.id)));
  }
  return null;
}
