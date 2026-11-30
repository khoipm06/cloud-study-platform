"use client";
import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  X,
  ArrowUpRight,
  Trash2,
  Plus,
} from "lucide-react";
import { BankPicker } from "./features-client";
import { AiQuizDrafts } from "./ai-quiz-client";
export function Result({
  a,
  onLesson,
}: {
  a: any;
  onLesson: (v: string) => void;
}) {
  return (
    <>
      <div className="quiz-result">
        <span>
          <CheckCircle2 size={32} />
        </span>
        <strong>
          {a.score}
          <small>/100</small>
        </strong>
        <h3>
          {a.score === 100
            ? "Bạn đã nắm rất chắc bài học!"
            : a.score >= 60
              ? "Bạn đang tiến bộ từng chút một!"
              : "Một cơ hội để hiểu sâu hơn"}
        </h3>
        <p>Xem lời giải bên dưới và quay lại bài học khi cần.</p>
      </div>
      {a.review_lessons?.length > 0 && (
        <section className="review-list">
          <h3>Những bài bạn nên ôn lại</h3>
          <p>Gợi ý dựa trên câu trả lời sai hoặc bỏ trống của lượt làm này.</p>
          {a.review_lessons.map((l: any) => (
            <button
              key={l.id}
              onClick={() => onLesson(`learn/${l.course_id}/${l.id}`)}
            >
              <BookOpen size={15} />
              {l.title}
              <ArrowUpRight size={15} />
            </button>
          ))}
        </section>
      )}
      {a.questions.map((q: any, i: number) => (
        <div
          className={`result-question ${a.answers[q.id] === q.correct ? "correct" : "incorrect"}`}
          key={q.id}
        >
          <h4>
            {a.answers[q.id] === q.correct ? (
              <CheckCircle2 size={18} />
            ) : (
              <X size={18} />
            )}{" "}
            {i + 1}. {q.prompt}
          </h4>
          <p>
            Bạn chọn: <b>{q.options[a.answers[q.id]] || "Chưa trả lời"}</b>
          </p>
          <p>
            Đáp án đúng: <b>{q.options[q.correct]}</b>
          </p>
          <p className="explanation">{q.explanation}</p>
        </div>
      ))}
    </>
  );
}
export function QuizEditor({
  initial,
  busy,
  onSave,
  courseId,
  lessons,
  headingField,
}: {
  initial: any[];
  busy: boolean;
  onSave: (q: any[]) => void;
  courseId: string;
  lessons: any[];
  headingField?: React.ReactNode;
}) {
  const [questions, setQuestions] = useState<any[]>(
    initial.length
      ? initial
      : [
          {
            id: crypto.randomUUID(),
            prompt: "",
            options: ["", ""],
            correct: 0,
            explanation: "",
          },
        ],
  );
  const update = (i: number, k: string, v: any) =>
    setQuestions(questions.map((q, n) => (n === i ? { ...q, [k]: v } : q)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(questions);
      }}
    >
      {headingField}
      <div className="quiz-authoring">
        <section className="quiz-authoring-questions" aria-label="Câu hỏi">
          <p className="form-help">
            Mỗi câu có một đáp án đúng. Chọn nút tròn cạnh đáp án đúng.
          </p>
          {questions.map((q, i) => (
            <div className="quiz-edit-question" key={q.id}>
              <div className="section-heading">
                <h3>Câu {i + 1}</h3>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={questions.length === 1}
                  aria-label={"Xóa câu " + (i + 1)}
                  onClick={() => setQuestions(questions.filter((_, n) => n !== i))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <label>
                Nội dung câu hỏi
                <input
                  required
                  maxLength={1000}
                  value={q.prompt}
                  onChange={(e) => update(i, "prompt", e.target.value)}
                />
              </label>
              {q.options.map((o: string, n: number) => (
                <div className="option-edit" key={n}>
                  <input
                    type="radio"
                    name={"correct-" + i}
                    aria-label={"Đáp án đúng " + (n + 1) + " câu " + (i + 1)}
                    checked={q.correct === n}
                    onChange={() => update(i, "correct", n)}
                  />
                  <input
                    aria-label={"Lựa chọn " + (n + 1) + " câu " + (i + 1)}
                    required
                    maxLength={500}
                    placeholder={"Lựa chọn " + (n + 1)}
                    value={o}
                    onChange={(e) =>
                      update(
                        i,
                        "options",
                        q.options.map((v: string, k: number) =>
                          k === n ? e.target.value : v,
                        ),
                      )
                    }
                  />
                </div>
              ))}
              {q.options.length < 6 && (
                <button
                  className="text-btn"
                  type="button"
                  onClick={() => update(i, "options", [...q.options, ""])}
                >
                  <Plus size={14} /> Thêm lựa chọn
                </button>
              )}
              <label className="quiz-lesson-select">
                Bài học cần ôn khi trả lời sai
                <select
                  value={q.lesson_id || ""}
                  onChange={(e) => update(i, "lesson_id", e.target.value || null)}
                >
                  <option value="">Không liên kết</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Giải thích đáp án
                <textarea
                  value={q.explanation}
                  maxLength={2000}
                  onChange={(e) => update(i, "explanation", e.target.value)}
                />
              </label>
            </div>
          ))}
        </section>
        <aside className="quiz-authoring-tools" aria-label="Công cụ thêm câu hỏi">
          <AiQuizDrafts
            courseId={courseId}
            lessons={lessons}
            onAccepted={(q) =>
              setQuestions((previous) =>
                previous.some((row) => row.id === q.id)
                  ? previous
                  : [...previous.filter((row) => row.prompt.trim()), q],
              )
            }
          />
          <BankPicker
            courseId={courseId}
            selected={questions}
            onPick={(q) =>
              setQuestions(
                questions.some((x) => x.id === q.id)
                  ? questions.map((x) => (x.id === q.id ? q : x))
                  : questions.length === 1 && !questions[0].prompt.trim()
                    ? [q]
                    : [...questions, q],
              )
            }
          />
        </aside>
      </div>
      <div className="modal-actions">
        <button
          className="btn secondary"
          type="button"
          disabled={questions.length >= 50}
          onClick={() =>
            setQuestions([
              ...questions,
              {
                id: crypto.randomUUID(),
                prompt: "",
                options: ["", ""],
                correct: 0,
                explanation: "",
              },
            ])
          }
        >
          <Plus size={16} /> Thêm câu
        </button>
        <button className="btn primary" disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu quiz"}
        </button>
      </div>
    </form>
  );
}
