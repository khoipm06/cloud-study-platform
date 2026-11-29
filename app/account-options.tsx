"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { featureApi as api } from "./features-client";

const statuses = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
} as const;

type Status = keyof typeof statuses;
type Topup = {
  id: string;
  amount_vnd: number;
  status: Status;
  created_at: string;
  reason?: string;
  name?: string;
  email?: string;
};
const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const date = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Có lỗi xảy ra. Hãy thử lại.";

export function WalletTopups({ revision }: { revision: number }) {
  const [rows, setRows] = useState<Topup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const request = useRef<{ amount: number; id: string } | null>(null);

  useEffect(() => {
    let current = true;
    api("wallet-topups")
      .then(({ rows }) => {
        if (current) {
          setRows(rows);
          setError("");
        }
      })
      .catch((error) => {
        if (current) setError(message(error));
      });
    return () => {
      current = false;
    };
  }, [revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const amount = Number(new FormData(form).get("amount_vnd"));
    if (request.current?.amount !== amount) {
      request.current = { amount, id: crypto.randomUUID() };
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await api("wallet-topups", {
        amount_vnd: amount,
        request_id: request.current.id,
      });
      setRows((current) => [
        data.row,
        ...(current ?? []).filter(({ id }) => id !== data.row.id),
      ]);
      request.current = null;
      form.reset();
      setNotice(
        "Đã gửi yêu cầu. Số dư sẽ cập nhật sau khi yêu cầu được duyệt.",
      );
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel section" aria-labelledby="topup-heading">
      <div className="panel-heading">
        <div>
          <h2 id="topup-heading">Nạp tiền mô phỏng</h2>
          <p>
            Yêu cầu cộng VND vào ví học tập. Không phát sinh thanh toán thật.
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {rows?.some((row) => row.status === "PENDING") ? (
        <p>Bạn có một yêu cầu đang chờ duyệt.</p>
      ) : (
        rows && (
          <form
            className="form-stack"
            onSubmit={submit}
            aria-labelledby="topup-heading"
          >
            <label>
              Số tiền (VND)
              <input
                name="amount_vnd"
                type="number"
                min={1}
                max={1000000}
                step={1}
                required
                inputMode="numeric"
              />
            </label>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Đang gửi…" : "Gửi yêu cầu"}
            </button>
          </form>
        )
      )}
      {!!rows?.length && (
        <ul>
          {rows.map((row) => (
            <li key={row.id}>
              <strong>{money.format(row.amount_vnd)}</strong> ·{" "}
              {statuses[row.status]} · {date.format(new Date(row.created_at))}
              {row.status === "REJECTED" && row.reason && <p>{row.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TopupReview() {
  const [status, setStatus] = useState<Status>("PENDING");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Topup[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [active, setActive] = useState<Topup>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  useEffect(() => {
    let current = true;
    api(
      "admin/wallet-topups?" +
        new URLSearchParams({ status, page: String(page) }),
    )
      .then((data) => {
        if (!current) return;
        setRows(data.rows);
        setHasNext(data.has_next);
      })
      .catch((error) => {
        if (current) setError(message(error));
      });
    return () => {
      current = false;
    };
  }, [status, page]);

  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working || !active) return;
    const data = new FormData(event.currentTarget);
    setWorking(true);
    setError("");
    try {
      await api("admin/wallet-topups", {
        id: active.id,
        status: data.get("decision"),
        reason: data.get("reason"),
      });
      setRows((rows) => rows.filter(({ id }) => id !== active.id));
      setResult(
        `${statuses[data.get("decision") as Status]} yêu cầu của ${active.name}.`,
      );
      setActive(undefined);
    } catch (error) {
      setError(message(error));
    } finally {
      setWorking(false);
    }
  }
  return (
    <section className="panel section" aria-labelledby="topup-review-heading">
      <div className="panel-heading">
        <h2 id="topup-review-heading">Yêu cầu nạp tiền mô phỏng</h2>
        <label>
          Trạng thái{" "}
          <select
            value={status}
            disabled={working}
            onChange={(event) => {
              setStatus(event.target.value as Status);
              setPage(1);
              setRows([]);
              setHasNext(false);
              setActive(undefined);
              setError("");
            }}
          >
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {result && <p role="status">{result}</p>}
      {rows.length === 0 && <p>Chưa có yêu cầu để hiển thị.</p>}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <strong>{row.name}</strong> ({row.email}) ·{" "}
            {money.format(row.amount_vnd)} ·{" "}
            {date.format(new Date(row.created_at))}
            {row.reason && <p>{row.reason}</p>}
            {status === "PENDING" && (
              <button
                className="btn secondary"
                type="button"
                disabled={working}
                onClick={() => setActive(row)}
              >
                Xem yêu cầu
              </button>
            )}
          </li>
        ))}
      </ul>
      {(hasNext || page > 1) && (
        <div className="actions">
          <button
            className="btn secondary"
            type="button"
            disabled={working || page === 1}
            onClick={() => {
              setActive(undefined);
              setPage(page - 1);
            }}
          >
            Trang trước
          </button>
          <button
            className="btn secondary"
            type="button"
            disabled={working || !hasNext}
            onClick={() => {
              setActive(undefined);
              setPage(page + 1);
            }}
          >
            Trang sau
          </button>
        </div>
      )}
      {active && (
        <form
          className="form-stack"
          aria-labelledby="topup-decision-heading"
          onSubmit={decide}
        >
          <h3 id="topup-decision-heading">
            {active.name} · {money.format(active.amount_vnd)}
          </h3>
          <label>
            Quyết định
            <select name="decision" required>
              <option value="">Chọn quyết định</option>
              <option value="APPROVED">Duyệt và cộng vào ví</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </label>
          <label>
            Lý do nếu từ chối
            <textarea name="reason" minLength={5} maxLength={500} />
          </label>
          <button className="btn primary" type="submit" disabled={working}>
            {working ? "Đang lưu…" : "Xác nhận quyết định"}
          </button>
        </form>
      )}
    </section>
  );
}
