"use client";
import { useState, useEffect, useRef } from "react";
import {
  Code2,
  Plus,
  PenLine,
  Play,
  RefreshCw,
  Trash2,
  CheckCircle2,
  X,
  Clock,
} from "lucide-react";
import { featureApi as api } from "./features-client";
import { Dialog } from "./dialog";
import { LabHint } from "./lab-hint-client";
const labels: any = {
  DRAFT: "Bản nháp",
  PUBLISHED: "Đã xuất bản",
  ARCHIVED: "Lưu trữ",
  SUBMITTING: "Đang gửi",
  RUNNING: "Đang chạy",
  COMPLETED: "Đã chấm",
  TIMED_OUT: "Hết thời gian chờ",
  FAILED: "Gửi thất bại",
};
const testLabels: any = {
  1: "Đang chờ",
  2: "Đang chạy",
  3: "Đạt",
  4: "Chưa đúng",
  5: "Quá thời gian",
  6: "Lỗi biên dịch",
  7: "Lỗi bộ nhớ",
  8: "Vượt dung lượng tệp",
  9: "Lỗi số học",
  10: "Lỗi thực thi",
  11: "Lỗi thực thi",
  12: "Lỗi dịch vụ",
  13: "Lỗi dịch vụ",
};
export function LabWorkspace({ course }: { course: any }) {
  const [data, setData] = useState<any>(null),
    [editing, setEditing] = useState<any>(null),
    [cases, setCases] = useState<any[]>([]),
    [active, setActive] = useState<any>(null),
    [code, setCode] = useState(""),
    [result, setResult] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const requestId = useRef(""),
    lock = useRef(false);
  const task = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  const load = async () => setData(await api("course-labs/" + course.id));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [course.id]);
  const running = result && ["SUBMITTING", "RUNNING"].includes(result.status);
  useEffect(() => {
    if (!active || !running) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        task(async () => {
          const r = await api("lab-refresh", { id: result.id });
          setResult(r);
          if (!["SUBMITTING", "RUNNING"].includes(r.status)) await load();
        });
    }, 4000);
    return () => clearInterval(t);
  }, [active?.id, result?.id, running]);
  const edit = (l?: any) => {
    setEditing(l || {});
    setCases(
      l?.cases || [{ stdin: "2 3\n", expected_output: "5\n", hidden: false }],
    );
  };
  const open = (l: any) => {
    setActive(l);
    setCode(l.starter_code);
    setResult(null);
    requestId.current = "";
  };
  if (!course.can_manage && !error && !data?.labs.length) return null;
  return (
    <section className="panel section lab-workspace">
      <div className="panel-heading">
        <div>
          <h2>
            <Code2 size={19} /> Lab thực hành Python
          </h2>
          <p className="form-help">
            Viết chương trình đọc stdin và in kết quả ra stdout, chấm bằng bộ
            test riêng của bài.
          </p>
        </div>
        {data?.can_edit && (
          <button className="btn secondary" onClick={() => edit()}>
            <Plus size={15} /> Tạo lab
          </button>
        )}
      </div>
      <div className="advanced-pad">
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {data && !data.configured && (
          <p className="learning-notice">
            Chưa kết nối dịch vụ chạy mã. Giảng viên có thể chuẩn bị bài lab;
            người học sẽ chạy được sau khi dịch vụ được cấu hình.
          </p>
        )}
        {!data ? (
          <p className="muted">Đang tải bài lab…</p>
        ) : !data.labs.length ? (
          <p className="muted">Chưa có bài lab cho khóa này.</p>
        ) : (
          data.labs.map((l: any) => (
            <div className="advanced-row" key={l.id}>
              <span className="small-course-icon mint">
                <Code2 size={20} />
              </span>
              <div className="advanced-main">
                <h3>{l.title}</h3>
                <p>
                  Python 3 ·{" "}
                  {data.can_edit
                    ? `${l.cases.length} test · ${labels[l.status]}`
                    : `${l.cases.length} ví dụ công khai`}{" "}
                  · Phiên bản {l.version}
                </p>
              </div>
              <div className="button-row">
                {data.can_edit && (
                  <>
                    <button className="text-btn" onClick={() => edit(l)}>
                      <PenLine size={14} /> Soạn
                    </button>
                    <button
                      className="text-btn"
                      disabled={busy}
                      onClick={() =>
                        task(async () => {
                          await api("lab-status", {
                            id: l.id,
                            version: l.version,
                            status:
                              l.status === "PUBLISHED"
                                ? "ARCHIVED"
                                : "PUBLISHED",
                          });
                          await load();
                        })
                      }
                    >
                      {l.status === "PUBLISHED" ? "Lưu trữ" : "Mở bài"}
                    </button>
                  </>
                )}
                <button className="btn secondary" onClick={() => open(l)}>
                  Mở bài
                </button>
              </div>
            </div>
          ))
        )}
        {data?.runs.length > 0 && (
          <details className="operation-history">
            <summary>20 lượt thực hành gần nhất của bạn</summary>
            {data.runs.map((r: any) => (
              <div className="advanced-row" key={r.id}>
                <div className="advanced-main">
                  <h3>
                    {data.labs.find((l: any) => l.id === r.lab_id)?.title ||
                      "Bài lab đã lưu trữ"}
                  </h3>
                  <p>
                    {new Date(r.created_at).toLocaleString("vi-VN")} ·{" "}
                    {labels[r.status]}{" "}
                    {r.score !== null && "· " + r.score + "/100"}
                  </p>
                </div>
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() =>
                    task(async () => {
                      const run = await api("lab-run/" + r.id);
                      const l = data.labs.find((l: any) => l.id === r.lab_id);
                      setActive(
                        l || {
                          id: r.lab_id,
                          title: run.title,
                          instructions: "Lượt đã lưu của bài lab.",
                          cases: [],
                        },
                      );
                      setCode(run.source_code);
                      setResult(run);
                      requestId.current = "";
                    })
                  }
                >
                  Xem lượt chạy
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
      {editing && (
        <Dialog
          title={editing.id ? "Biên soạn lab" : "Tạo bài lab"}
          onClose={() => setEditing(null)}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              task(async () => {
                await api("lab-save", {
                  ...f,
                  course_id: course.id,
                  id: editing.id,
                  version: editing.version,
                  cases,
                });
                setEditing(null);
                await load();
              });
            }}
          >
            <label>
              Tên bài
              <input
                name="title"
                required
                minLength={3}
                maxLength={150}
                defaultValue={editing.title}
              />
            </label>
            <label>
              Đề bài
              <textarea
                name="instructions"
                required
                minLength={10}
                maxLength={10000}
                defaultValue={editing.instructions}
                placeholder="Mô tả dữ liệu vào, kết quả cần in và các ràng buộc…"
              />
            </label>
            <label>
              Mã khởi đầu
              <textarea
                className="code-editor"
                name="starter_code"
                maxLength={20000}
                defaultValue={
                  editing.starter_code ||
                  "# Đọc dữ liệu và in kết quả\na, b = map(int, input().split())\n# Viết lời giải ở đây\n"
                }
                spellCheck={false}
              />
            </label>
            <p className="form-help">
              Tối đa 5 test. Cần ít nhất một ví dụ công khai. Test ẩn và kết quả
              mong đợi được giữ ở máy chủ.
            </p>
            {cases.map((t: any, i: number) => (
              <div className="lab-test-editor" key={i}>
                <div className="section-heading">
                  <h3>Test {i + 1}</h3>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={"Xóa test " + (i + 1)}
                    disabled={cases.length === 1}
                    onClick={() => setCases(cases.filter((_, n) => n !== i))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="form-row">
                  <label>
                    Input
                    <textarea
                      value={t.stdin}
                      maxLength={4000}
                      onChange={(e) =>
                        setCases(
                          cases.map((v, n) =>
                            n === i ? { ...v, stdin: e.target.value } : v,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Kết quả mong đợi
                    <textarea
                      value={t.expected_output}
                      maxLength={4000}
                      onChange={(e) =>
                        setCases(
                          cases.map((v, n) =>
                            n === i
                              ? { ...v, expected_output: e.target.value }
                              : v,
                          ),
                        )
                      }
                    />
                  </label>
                </div>
                <label className="check-setting">
                  <input
                    type="checkbox"
                    checked={t.hidden}
                    onChange={(e) =>
                      setCases(
                        cases.map((v, n) =>
                          n === i ? { ...v, hidden: e.target.checked } : v,
                        ),
                      )
                    }
                  />{" "}
                  Test ẩn với người học
                </label>
              </div>
            ))}
            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                disabled={cases.length >= 5}
                onClick={() =>
                  setCases([
                    ...cases,
                    { stdin: "", expected_output: "", hidden: true },
                  ])
                }
              >
                <Plus size={15} /> Thêm test
              </button>
              <button className="btn primary" disabled={busy}>
                Lưu bài lab
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {active && (
        <Dialog title={active.title} onClose={() => setActive(null)}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <p className="lab-instructions">{active.instructions}</p>
          {active.cases
            .filter((t: any) => !t.hidden)
            .map((t: any, i: number) => (
              <div className="lab-example" key={i}>
                <h3>Ví dụ {i + 1}</h3>
                <div>
                  <b>Input</b>
                  <pre>{t.stdin || "(trống)"}</pre>
                </div>
                <div>
                  <b>Output</b>
                  <pre>{t.expected_output || "(trống)"}</pre>
                </div>
              </div>
            ))}
          <label>
            Lời giải Python 3
            <textarea
              className="code-editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={20000}
              disabled={!!running}
              spellCheck={false}
            />
          </label>
          <p className="form-help">
            Mỗi test: CPU 2 giây, bộ nhớ 64 MiB, không truy cập mạng. Mã được
            gửi đến dịch vụ chạy mã đã cấu hình.
          </p>
          <div className="button-row">
            <button
              className="btn primary"
              disabled={
                busy ||
                !!running ||
                !data?.configured ||
                !course.enrolled ||
                !code.trim() ||
                active.status === "ARCHIVED"
              }
              onClick={() =>
                task(async () => {
                  if (!requestId.current)
                    requestId.current = crypto.randomUUID();
                  const r = await api("lab-start", {
                    lab_id: active.id,
                    source_code: code,
                    request_id: requestId.current,
                  });
                  setResult(r);
                  requestId.current = "";
                  await load();
                })
              }
            >
              <Play size={15} />
              {running ? "Đang chấm…" : "Chạy & chấm bài"}
            </button>
            {result && running && (
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  task(async () =>
                    setResult(await api("lab-refresh", { id: result.id })),
                  )
                }
              >
                <RefreshCw size={15} /> Cập nhật
              </button>
            )}
          </div>
          {!course.enrolled && (
            <p className="form-help">Tham gia khóa học để chạy bài lab.</p>
          )}
          {!data?.configured && (
            <p className="learning-notice">
              Chưa thể chạy: dịch vụ thực thi mã chưa được kết nối.
            </p>
          )}
          {result && (
            <section className="lab-results" aria-live="polite">
              <h3>
                {labels[result.status]}{" "}
                {result.score !== null && <strong>{result.score}/100</strong>}
              </h3>
              {result.message && <p>{result.message}</p>}
              <LabHint key={result.id} run={result} />
              {result.results.map((t: any) => (
                <div key={t.index} className="lab-test-result">
                  <p>
                    {t.passed ? (
                      <CheckCircle2 size={16} />
                    ) : t.status > 2 ? (
                      <X size={16} />
                    ) : (
                      <Clock size={16} />
                    )}{" "}
                    Test {t.index}
                    {t.hidden ? " (ẩn)" : ""} ·{" "}
                    {testLabels[t.status] || "Kết quả lỗi"}
                  </p>
                  {!t.hidden && t.output && <pre>{t.output}</pre>}
                  {!t.hidden && t.error && (
                    <pre className="lab-error">{t.error}</pre>
                  )}
                </div>
              ))}
            </section>
          )}
        </Dialog>
      )}
    </section>
  );
}
