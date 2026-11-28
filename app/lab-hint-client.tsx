"use client";
import { useState } from "react";
import { featureApi as api } from "./features-client";

export function LabHint({ run }: { run: any }) {
  const [hint, setHint] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (
    !["COMPLETED", "TIMED_OUT"].includes(run.status) ||
    !run.results.some((result: any) => [4, 5, 6].includes(result.status))
  )
    return null;
  return (
    <section className="lab-hint" style={{ marginTop: 16 }}>
      <button
        className="btn secondary"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const data = await api("tutor-lab-hint", { run_id: run.id });
            setHint(data.hint);
          } catch (error: any) {
            setError(error.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Đang tìm gợi ý…" : "Xem gợi ý"}
      </button>
      {error && <p role="alert">{error}</p>}
      {hint && (
        <div aria-live="polite">
          {hint.line && <p>Thử xem lại dòng {hint.line}.</p>}
          <p>{hint.observation}</p>
          <p>{hint.guiding_question}</p>
        </div>
      )}
    </section>
  );
}
