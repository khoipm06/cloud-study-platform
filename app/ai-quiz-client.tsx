"use client";
import { useEffect, useState } from "react";
import { featureApi as api } from "./features-client";

export function AiQuizDrafts({
  courseId,
  lessons,
  onAccepted,
}: {
  courseId: string;
  lessons: any[];
  onAccepted: (question: any) => void;
}) {
  const [rows, setRows] = useState<any[]>([]),
    [lesson, setLesson] = useState(lessons[0]?.id || ""),
    [count, setCount] = useState(3),
    [difficulty, setDifficulty] = useState("MEDIUM"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [available, setAvailable] = useState(false);
  const load = async () => {
    const data = await api("tutor-quiz-drafts/" + courseId);
    setRows(data.drafts);
    setAvailable(data.configured);
  };
  useEffect(() => {
    load().catch(() => setAvailable(false));
  }, [courseId]);
  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await load();
    } catch (error: any) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  if (!available && !rows.length) return null;
  return (
    <section className="panel section" style={{ padding: 16 }}>
      <h3>Câu hỏi do AI gợi ý</h3>
      {error && <p role="alert">{error}</p>}
      <label>
        Bài học làm nguồn
        <select
          value={lesson}
          onChange={(event) => setLesson(event.target.value)}
        >
          {lessons.map((row) => (
            <option key={row.id} value={row.id}>
              {row.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Số câu hỏi
        <input
          type="number"
          min={1}
          max={5}
          value={count}
          onChange={(event) => setCount(Number(event.target.value))}
        />
      </label>
      <label>
        Độ khó
        <select
          value={difficulty}
          onChange={(event) => setDifficulty(event.target.value)}
        >
          {Object.entries({
            EASY: "Dễ",
            MEDIUM: "Trung bình",
            HARD: "Khó",
          }).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="btn secondary"
        disabled={busy || !lesson}
        onClick={() =>
          act(async () => {
            await api("tutor-generate-quiz", {
              course_id: courseId,
              lesson_id: lesson,
              question_count: count,
              difficulty,
            });
          })
        }
      >
        {busy ? "Đang tạo…" : "Tạo câu hỏi nháp"}
      </button>
      {rows.map((row) => (
        <article key={row.id} style={{ marginTop: 16 }}>
          <h4>{row.question.prompt}</h4>
          <ol>
            {row.question.options.map((option: string, index: number) => (
              <li key={index}>
                {option}
                {index === row.question.correct ? " (đáp án đúng)" : ""}
              </li>
            ))}
          </ol>
          <p>{row.question.explanation}</p>
          <div className="button-row">
            {["ACCEPT", "REJECT"].map((action) => (
              <button
                className="btn secondary"
                type="button"
                key={action}
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const result = await api("tutor-quiz-review", {
                      course_id: courseId,
                      id: row.id,
                      version: row.version,
                      action,
                    });
                    if (result.question) onAccepted(result.question);
                  })
                }
              >
                {action === "ACCEPT" ? "Thêm vào bộ câu hỏi" : "Bỏ câu hỏi này"}
              </button>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
