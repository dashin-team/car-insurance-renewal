"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { carTypeSelectOptions } from "@/lib/car-renewals";
import { formatAccident } from "@/lib/claims";
import { removeQuote, saveQuote } from "@/lib/actions";
import { QUOTE_COVERAGES, QUOTE_STATUSES, formatYearMonth, quoteStatusClass } from "@/lib/quotes";
import type { ClientRecord, FormState, QuoteRecord } from "@/lib/types";

export function QuoteBoard({
  quotes,
  clients,
}: {
  quotes: QuoteRecord[];
  clients: ClientRecord[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [editing, setEditing] = useState<QuoteRecord | null | undefined>(undefined);
  const [removing, setRemoving] = useState<QuoteRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return quotes;
    return quotes.filter((quote) =>
      [quote.customerName, quote.phone, quote.plate, quote.carType, quote.status, quote.note, quote.clientName, ...quote.coverages]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [quotes, query]);

  async function run(action: (form: FormData) => Promise<FormState>, form: FormData) {
    setBusy(true);
    try {
      const result = await action(form);
      if (result.error) {
        setMessage({ text: result.error, error: true });
        return result;
      }
      setMessage({ text: result.ok || "已儲存", error: false });
      router.refresh();
      return result;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="car-page">
      <h1 className="car-title">車險預約報價單</h1>
      <p className="car-note">記下要報價的客戶、想保的項目和預約聯絡日期。待報價而且聯絡日是今天或更早，會在導覽顯示數字。</p>
      <div className="car-tools">
        <input
          className="car-search"
          type="search"
          value={query}
          placeholder="搜尋姓名、電話或車牌"
          aria-label="搜尋姓名、電話或車牌"
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="button" className="car-btn" onClick={() => setEditing(null)}>
          ＋新增
        </button>
      </div>
      {message ? (
        <p className={message.error ? "car-message error" : "car-message ok"} role="status">
          {message.text}
        </p>
      ) : null}
      <div className="car-list">
        {visible.length ? (
          visible.map((quote) => (
            <QuoteCard key={quote.id} quote={quote} onEdit={() => setEditing(quote)} onDelete={() => setRemoving(quote)} />
          ))
        ) : (
          <div className="car-empty">
            {quotes.length ? "沒有符合的報價單" : "還沒有預約報價。按「＋新增」記下客戶與聯絡日期。"}
          </div>
        )}
      </div>
      {editing !== undefined ? (
        <QuoteFormDialog
          quote={editing}
          clients={clients}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSubmit={async (form) => {
            const result = await run(saveQuote, form);
            if (result && !result.error) setEditing(undefined);
            return result?.error;
          }}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          quote={removing}
          busy={busy}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            const form = new FormData();
            form.set("id", String(removing.id));
            setRemoving(null);
            void run(removeQuote, form);
          }}
        />
      ) : null}
    </div>
  );
}

function QuoteCard({ quote, onEdit, onDelete }: { quote: QuoteRecord; onEdit: () => void; onDelete: () => void }) {
  const phoneHref = quote.phone.replace(/[^\d+]/g, "");
  return (
    <article className="car-card">
      <div className="car-card-top">
        <div>
          <b>{quote.customerName}</b>
          <div className="car-muted">
            {quote.plate || "未填車牌"}
            {quote.carType ? ` · ${quote.carType}` : ""}
          </div>
        </div>
        <div className="car-tools">
          <button type="button" className="car-btn secondary small" onClick={onEdit}>
            編輯
          </button>
          <button type="button" className="car-btn danger small" onClick={onDelete}>
            刪除
          </button>
        </div>
      </div>
      <div className="car-line">
        <span className="car-kind">聯絡</span>
        {quote.phone ? <a href={`tel:${phoneHref}`}>{quote.phone}</a> : <span className="car-muted">未填電話</span>}
        <span className={`car-pill ${quoteStatusClass(quote.status)}`}>{quote.status}</span>
      </div>
      <div className="car-line">
        <span className="car-kind">預約</span>
        <span>{quote.appointmentDate ? formatAccident(quote.appointmentDate) : "未排"}</span>
        {quote.manufactureYm ? <span className="car-muted">出廠 {formatYearMonth(quote.manufactureYm)}</span> : null}
      </div>
      <div className="car-line">
        <span className="car-kind">強制險</span>
        <span>{quote.ctDate ? formatAccident(quote.ctDate) : "未填"}</span>
        <span className="car-kind">任意險</span>
        <span>{quote.voDate ? formatAccident(quote.voDate) : "未填"}</span>
      </div>
      {quote.coverages.length ? <p className="car-muted">想報價：{quote.coverages.join("、")}</p> : null}
      {quote.clientName ? (
        <p className="car-muted">
          關聯客戶 {quote.clientName}
          {quote.clientPlate ? ` · ${quote.clientPlate}` : ""}
        </p>
      ) : null}
      {quote.note ? <p className="car-muted">{quote.note}</p> : null}
    </article>
  );
}

function QuoteFormDialog({
  quote,
  clients,
  busy,
  onClose,
  onSubmit,
}: {
  quote: QuoteRecord | null;
  clients: ClientRecord[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<string | undefined>;
}) {
  const [error, setError] = useState("");
  const options = carTypeSelectOptions(quote?.carType || "");
  const linked = quote?.clientId && clients.some((client) => client.id === quote.clientId) ? String(quote.clientId) : "";
  const selected = new Set(quote?.coverages ?? []);
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <form
        key={quote?.id ?? "new"}
        className="car-sheet is-split"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quoteSheetTitle"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          const form = new FormData(event.currentTarget);
          void onSubmit(form).then((message) => {
            if (message) setError(message);
          });
        }}
      >
        <div className="car-sheet-head">
          <h2 id="quoteSheetTitle">{quote ? "編輯預約報價" : "新增預約報價"}</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="car-sheet-scroll">
        {quote ? <input type="hidden" name="id" value={quote.id} /> : null}
        <label className="car-field">
          客戶姓名
          <input name="customerName" required maxLength={40} defaultValue={quote?.customerName || ""} autoFocus />
        </label>
        <label className="car-field">
          聯絡電話
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="0912-000-000" defaultValue={quote?.phone || ""} />
        </label>
        <label className="car-field">
          車牌號碼
          <input name="plate" maxLength={20} autoComplete="off" defaultValue={quote?.plate || ""} />
        </label>
        <label className="car-field">
          車種
          <select name="carType" defaultValue={options.some((item) => item.value === (quote?.carType || "")) ? quote?.carType || "" : ""}>
            {options.map((item) => (
              <option key={item.value || "empty"} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="car-field">
          出廠年月
          <input name="manufactureYm" type="month" defaultValue={quote?.manufactureYm || ""} />
        </label>
        <label className="car-field">
          強制險到期日
          <input name="ctDate" type="date" defaultValue={quote?.ctDate || ""} />
        </label>
        <label className="car-field">
          任意險到期日
          <input name="voDate" type="date" defaultValue={quote?.voDate || ""} />
        </label>
        <div className="car-field">
          想報價的項目
          <div className="car-checks">
            {QUOTE_COVERAGES.map((item) => (
              <label key={item}>
                <input type="checkbox" name="coverages" value={item} defaultChecked={selected.has(item)} />
                <span>{item}</span>
              </label>
            ))}
          </div>
        </div>
        <label className="car-field">
          預約聯絡日期
          <input name="appointmentDate" type="date" defaultValue={quote?.appointmentDate || ""} />
        </label>
        <label className="car-field">
          狀態
          <select name="status" defaultValue={quote?.status || "待報價"}>
            {QUOTE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label className="car-field">
          備註
          <textarea name="note" maxLength={2000} defaultValue={quote?.note || ""} />
        </label>
        <label className="car-field">
          關聯客戶（可不填）
          <select name="clientId" defaultValue={linked}>
            <option value="">不關聯客戶</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name} · {client.plate}
              </option>
            ))}
          </select>
        </label>
        <p className="car-message error">{error}</p>
        </div>
        <div className="car-sheet-foot">
          <button type="button" className="car-btn secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="car-btn" disabled={busy}>
            {busy ? "儲存中…" : "儲存"}
          </button>
        </div>
      </form>
    </div>
  );
}

function DeleteDialog({
  quote,
  busy,
  onClose,
  onConfirm,
}: {
  quote: QuoteRecord;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <div className="car-sheet" role="dialog" aria-modal="true" aria-labelledby="quoteDeleteTitle" onMouseDown={(event) => event.stopPropagation()}>
        <div className="car-sheet-head">
          <h2 id="quoteDeleteTitle">刪除這筆預約報價？</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <p>
          要刪除 <b>{quote.customerName}</b> 的預約報價。刪除後無法復原。
        </p>
        <div className="car-actions">
          <button type="button" className="car-btn secondary" onClick={onClose}>
            取消
          </button>
          <button type="button" className="car-btn danger" disabled={busy} onClick={onConfirm}>
            刪除
          </button>
        </div>
      </div>
    </div>
  );
}
