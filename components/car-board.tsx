"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  carTypeSelectOptions,
  clientToRow,
  dateGap,
  dayPhrase,
  daysUntil,
  defaultCtRenewYears,
  isMotorcycleType,
  legacyPolicyEnd,
  policyLines,
  slashDate,
  visibleCars,
  windowCounts,
  type CarLimit,
  type CarRow,
} from "@/lib/car-renewals";
import { mergeByPlate, normalizePlate, scrubIntakeRow } from "@/lib/car-intake";
import { removeClient, renewLine, saveCar, saveReviewedCars, undoRenew } from "@/lib/actions";
import type { ClientRecord, FormState } from "@/lib/types";

const CALI = "https://ecard.cali.org.tw/PPCP_QRY/";

type ReviewRow = {
  name: string;
  plate: string;
  car_type: string;
  ct_date: string;
  vo_date: string;
  updating: boolean;
};

export function CarBoard({
  clients,
  today,
  initialQuery,
  deleted = false,
}: {
  clients: ClientRecord[];
  today: string;
  initialQuery: string;
  deleted?: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const rows = clients.map(clientToRow);
  const [query, setQuery] = useState(initialQuery);
  const [limit, setLimit] = useState<CarLimit>("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(
    deleted ? { text: "已刪除", error: false } : null,
  );
  const [editing, setEditing] = useState<CarRow | null | undefined>(undefined);
  const [renewing, setRenewing] = useState<CarRow | null>(null);
  const [removing, setRemoving] = useState<CarRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [intake, setIntake] = useState<
    | null
    | {
        phase: "read" | "review";
        progress: string;
        ratio: number;
        rows: ReviewRow[];
        raw: string;
      }
  >(null);

  const counts = windowCounts(rows, today);
  const visible = visibleCars(rows, today, limit, query);
  const stats: { limit: CarLimit; label: string; count: number }[] = [
    { limit: "", label: "全部客戶", count: counts.all },
    { limit: "60", label: "60天內到期", count: counts.d60 },
    { limit: "30", label: "30天內到期", count: counts.d30 },
    { limit: "7", label: "7天內到期", count: counts.d7 },
  ];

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

  async function onFiles(list: File[]) {
    if (!list.length) return;
    setIntake({ phase: "read", progress: "讀取中", ratio: 0, rows: [], raw: "" });
    const collected: ReviewRow[] = [];
    const raw: string[] = [];
    let samples = 0;
    try {
      const { readIntakeFile } = await import("@/lib/browser-intake");
      for (let index = 0; index < list.length; index += 1) {
        const file = list[index];
        const prefix = `第 ${index + 1}/${list.length} 個檔案`;
        setIntake({ phase: "read", progress: `${prefix} · 讀取中`, ratio: index / list.length, rows: [], raw: "" });
        const result = await readIntakeFile(file, (label, ratio) => {
          setIntake({
            phase: "read",
            progress: `${prefix} · ${label}`,
            ratio,
            rows: [],
            raw: "",
          });
        });
        collected.push(
          ...result.rows.map((row) => {
            const clean = scrubIntakeRow(row);
            const plate = normalizePlate(clean.plate);
            const found = rows.find((item) => normalizePlate(item.plate) === plate);
            return {
              name: clean.name || found?.name || "",
              plate,
              car_type: clean.car_type || found?.car_type || "",
              ct_date: clean.ct_date || (found?.ct_date ? String(found.ct_date).slice(0, 10) : ""),
              vo_date: clean.vo_date || (found?.vo_date ? String(found.vo_date).slice(0, 10) : ""),
              updating: Boolean(found),
            };
          }),
        );
        samples += result.samples || 0;
        if (result.raw) raw.push(result.raw);
      }
      const merged = mergeByPlate(collected).map((row) => {
        const plate = normalizePlate(row.plate);
        const found = rows.find((item) => normalizePlate(item.plate) === plate);
        return {
          name: row.name,
          plate,
          car_type: row.car_type,
          ct_date: row.ct_date,
          vo_date: row.vo_date,
          updating: Boolean(found && plate),
        };
      });
      if (!merged.length && samples) {
        throw new Error("這份檔案的列都是範例，請刪除範例後填上真實資料再匯入。");
      }
      setIntake({ phase: "review", progress: "", ratio: 1, rows: merged, raw: raw.join("\n\n") });
    } catch (error) {
      setIntake(null);
      setMessage({ text: error instanceof Error ? error.message : "檔案沒有讀取", error: true });
    }
  }

  return (
    <div className="car-page">
      <h1 className="car-title">🚗 車險續保通知</h1>
      <div className="car-stats">
        {stats.map((item) => (
          <button
            key={item.label}
            type="button"
            className={limit === item.limit ? "car-stat on" : "car-stat"}
            aria-pressed={limit === item.limit}
            onClick={() => setLimit(item.limit)}
          >
            <b>{item.count}</b>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div className="car-tools">
        <input
          className="car-search"
          type="search"
          value={query}
          placeholder="搜尋姓名或車牌"
          aria-label="搜尋姓名或車牌"
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="button" className="car-btn" onClick={() => setEditing(null)}>
          ＋新增
        </button>
      </div>
      <div className="car-tools">
        <button type="button" className="car-btn secondary small" onClick={() => fileRef.current?.click()}>
          📎 上傳檔案（PDF / Excel / 圖片）
        </button>
        <button
          type="button"
          className="car-btn secondary small"
          onClick={() => {
            void import("@/lib/car-excel").then((excel) => {
              excel.downloadWorkbook(excel.exportWorkbook(rows, today), `車險續保名單_${today.replace(/-/g, "")}.xlsx`);
            });
          }}
        >
          📤 匯出 Excel
        </button>
        <button
          type="button"
          className="car-btn secondary small"
          onClick={() => {
            void import("@/lib/car-excel").then((excel) => {
              excel.downloadWorkbook(excel.templateWorkbook(), "車險客戶匯入範本.xlsx");
            });
          }}
        >
          📄 下載範本（含範例）
        </button>
        <a className="car-btn secondary small" href={CALI} target="_blank" rel="noopener">
          🔎 強制險查詢
        </a>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,image/*,application/pdf,text/csv"
          multiple
          hidden
          onChange={(event) => {
            const files = [...(event.target.files || [])];
            event.target.value = "";
            if (files.length) void onFiles(files);
          }}
        />
      </div>
      <p className="car-note">檔案只在你的裝置上辨識，不會上傳；身分證字號不會儲存</p>
      <p className="car-note">連到強制險電子保證查詢網站，自行輸入查詢</p>
      {message ? (
        <p className={message.error ? "car-message error" : "car-message ok"} role="status">
          {message.text}
        </p>
      ) : null}
      <div className="car-list">
        {visible.length ? (
          visible.map((row) => (
            <CarCard
              key={row.id}
              row={row}
              today={today}
              busy={busy}
              onEdit={() => setEditing(row)}
              onDelete={() => setRemoving(row)}
              onRenew={() => setRenewing(row)}
              onVoluntary={() => {
                const form = new FormData();
                form.set("id", String(row.id));
                form.set("kind", "vo");
                form.set("years", "1");
                void run(renewLine, form);
              }}
              onUndo={(kind) => {
                const form = new FormData();
                form.set("id", String(row.id));
                form.set("kind", kind);
                void run(undoRenew, form);
              }}
            />
          ))
        ) : (
          <div className="car-empty">沒有符合的客戶資料</div>
        )}
      </div>

      {editing !== undefined ? (
        <CarFormDialog
          row={editing}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSubmit={async (form) => {
            const result = await run(saveCar, form);
            if (result && !result.error) setEditing(undefined);
            return result?.error;
          }}
        />
      ) : null}
      {renewing ? (
        <RenewDialog
          row={renewing}
          busy={busy}
          onClose={() => setRenewing(null)}
          onYears={async (years) => {
            const form = new FormData();
            form.set("id", String(renewing.id));
            form.set("kind", "ct");
            form.set("years", String(years));
            const result = await run(renewLine, form);
            if (result && !result.error) setRenewing(null);
          }}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          row={removing}
          busy={busy}
          onClose={() => setRemoving(null)}
          onDone={() => {
            setRemoving(null);
            setMessage({ text: "已刪除", error: false });
          }}
        />
      ) : null}
      {intake ? (
        <IntakeDialog
          intake={intake}
          busy={busy}
          existing={rows}
          onChange={(next) => setIntake(next)}
          onClose={() => setIntake(null)}
          onSave={async (reviewRows) => {
            const form = new FormData();
            form.set("rows", JSON.stringify(reviewRows));
            const result = await run(saveReviewedCars, form);
            if (result && !result.error) setIntake(null);
            return result?.error;
          }}
        />
      ) : null}
    </div>
  );
}

function CarCard({
  row,
  today,
  busy,
  onEdit,
  onDelete,
  onRenew,
  onVoluntary,
  onUndo,
}: {
  row: CarRow;
  today: string;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRenew: () => void;
  onVoluntary: () => void;
  onUndo: (kind: "ct" | "vo") => void;
}) {
  const lines = policyLines(row, today);
  const legacy = legacyPolicyEnd(row);
  const legacyDays = legacy ? daysUntil(legacy, today) : null;
  const gap =
    row.ct_date && row.vo_date && String(row.ct_date).slice(0, 10) !== String(row.vo_date).slice(0, 10);
  return (
    <article className="car-card">
      <div className="car-card-top">
        <div>
          <b>{row.name}</b>
          <div className="car-muted">
            {row.plate}
            {row.car_type ? ` · ${row.car_type}` : ""}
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
      {lines.map((line) => (
        <div className="car-line" key={line.kind}>
          <span className="car-kind">{line.label}</span>
          {line.iso ? (
            <>
              <span>{slashDate(line.iso)}</span>
              <span>{line.days == null ? "" : dayPhrase(line.days)}</span>
              <Status days={line.days} renewed={line.renewed} />
              {line.renewed ? (
                <button type="button" className="car-btn secondary small car-renew-btn" disabled={busy} onClick={() => onUndo(line.kind)}>
                  取消續保
                </button>
              ) : (
                <button
                  type="button"
                  className="car-btn secondary small car-renew-btn"
                  disabled={busy}
                  onClick={line.kind === "vo" ? onVoluntary : onRenew}
                >
                  已續保
                </button>
              )}
            </>
          ) : (
            <span className="car-muted">未投保/未辨識</span>
          )}
        </div>
      ))}
      {legacy && legacyDays != null ? (
        <>
          <div className="car-line">
            <span className="car-kind">原到期日</span>
            <span>{slashDate(legacy)}</span>
            <span>{dayPhrase(legacyDays)}</span>
            <Status days={legacyDays} />
          </div>
          <p className="car-muted">這是舊資料的單一到期日，尚未分成強制險或任意險。</p>
        </>
      ) : null}
      {gap ? <p className="car-warn">⚠️ 強制險與任意險不同期，相差 {dateGap(row.ct_date, row.vo_date)} 天</p> : null}
      {row.note ? <p className="car-muted">{row.note}</p> : null}
    </article>
  );
}

function Status({ days, renewed = false }: { days: number | null; renewed?: boolean }) {
  if (renewed) return <span className="car-pill renewed">✅ 已續保</span>;
  if (days == null) return null;
  const status = days < 0 ? "expired" : days <= 7 ? "urgent" : days <= 30 ? "priority" : days <= 60 ? "contact" : days <= 90 ? "prep" : "later";
  const label =
    status === "expired"
      ? "⚫已過期"
      : status === "urgent"
        ? "🚨緊急"
        : status === "priority"
          ? "🔴優先處理"
          : status === "contact"
            ? "🟠提前聯絡"
            : status === "prep"
              ? "🟡預備"
              : "⚪尚未提醒";
  return <span className={`car-pill ${status}`}>{label}</span>;
}

function CarFormDialog({
  row,
  busy,
  onClose,
  onSubmit,
}: {
  row: CarRow | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<string | undefined>;
}) {
  const [error, setError] = useState("");
  const options = carTypeSelectOptions(row?.car_type || "");
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <form
        className="car-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="carSheetTitle"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const ct = String(form.get("ct_date") ?? "");
          const vo = String(form.get("vo_date") ?? "");
          if (!ct && !vo) {
            setError("請至少填一個到期日");
            return;
          }
          setError("");
          void onSubmit(form).then((message) => {
            if (message) setError(message);
          });
        }}
      >
        <div className="car-sheet-head">
          <h2 id="carSheetTitle">{row?.id ? "編輯車險客戶" : "新增車險客戶"}</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        {row?.id ? <input type="hidden" name="id" value={row.id} /> : null}
        <label className="car-field">
          客戶姓名
          <input name="name" required maxLength={80} autoComplete="name" defaultValue={row?.name || ""} autoFocus />
        </label>
        <label className="car-field">
          車牌號碼
          <input name="plate" required maxLength={20} autoComplete="off" defaultValue={row?.plate || ""} />
        </label>
        <label className="car-field">
          車種
          <select name="car_type" defaultValue={options.some((item) => item.value === (row?.car_type || "")) ? row?.car_type || "" : ""}>
            {options.map((item) => (
              <option key={item.value || "empty"} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="car-field">
          強制險到期日
          <input name="ct_date" type="date" defaultValue={row?.ct_date ? String(row.ct_date).slice(0, 10) : ""} />
        </label>
        <label className="car-field">
          任意險到期日
          <input name="vo_date" type="date" defaultValue={row?.vo_date ? String(row.vo_date).slice(0, 10) : ""} />
        </label>
        <p className="car-muted">兩個到期日至少填一個。空白會顯示未投保/未辨識。</p>
        <label className="car-field">
          備註
          <textarea name="note" maxLength={2000} defaultValue={row?.note || ""} />
        </label>
        <p className="car-message error">{error}</p>
        <button type="submit" className="car-btn" disabled={busy}>
          {busy ? "儲存中…" : "儲存"}
        </button>
      </form>
    </div>
  );
}

function RenewDialog({
  row,
  busy,
  onClose,
  onYears,
}: {
  row: CarRow;
  busy: boolean;
  onClose: () => void;
  onYears: (years: 1 | 2) => void;
}) {
  const years = defaultCtRenewYears(row.car_type);
  const hint = isMotorcycleType(row.car_type)
    ? "機車強制險常見是續保 2 年，也可改選 1 年。"
    : "請選擇要把強制險到期日往後延多久。預設是 1 年。";
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <div className="car-sheet" role="dialog" aria-modal="true" aria-labelledby="carRenewTitle" onMouseDown={(event) => event.stopPropagation()}>
        <div className="car-sheet-head">
          <h2 id="carRenewTitle">續保強制險</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <p>{hint}</p>
        <div className="car-actions">
          <button type="button" className="car-btn secondary" onClick={onClose}>
            取消
          </button>
          <button type="button" className={years === 1 ? "car-btn" : "car-btn secondary"} disabled={busy} onClick={() => onYears(1)}>
            續保 1 年
          </button>
          <button type="button" className={years === 2 ? "car-btn" : "car-btn secondary"} disabled={busy} onClick={() => onYears(2)}>
            續保 2 年
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteDialog({
  row,
  busy,
  onClose,
  onDone,
}: {
  row: CarRow;
  busy: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <div className="car-sheet" role="dialog" aria-modal="true" aria-labelledby="carDeleteTitle" onMouseDown={(event) => event.stopPropagation()}>
        <div className="car-sheet-head">
          <h2 id="carDeleteTitle">刪除這筆車險資料？</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <p>
          要刪除 <b>{row.name}</b> 的車險資料。刪除後無法復原。
        </p>
        <div className="car-actions">
          <button type="button" className="car-btn secondary" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="car-btn danger"
            disabled={busy}
            onClick={() => {
              const form = new FormData();
              form.set("id", String(row.id));
              onDone();
              void removeClient(form);
            }}
          >
            刪除
          </button>
        </div>
      </div>
    </div>
  );
}

function reviewBlocked(rows: ReviewRow[]) {
  if (!rows.length) return true;
  return rows.some((row) => !row.name.trim() || !row.plate.trim() || (!row.ct_date && !row.vo_date));
}

function IntakeDialog({
  intake,
  busy,
  existing,
  onChange,
  onClose,
  onSave,
}: {
  intake: { phase: "read" | "review"; progress: string; ratio: number; rows: ReviewRow[]; raw: string };
  busy: boolean;
  existing: CarRow[];
  onChange: (next: { phase: "read" | "review"; progress: string; ratio: number; rows: ReviewRow[]; raw: string }) => void;
  onClose: () => void;
  onSave: (rows: ReviewRow[]) => Promise<string | undefined>;
}) {
  const [error, setError] = useState("");
  const blocked = reviewBlocked(intake.rows);
  function update(index: number, field: keyof ReviewRow, value: string) {
    const rows = intake.rows.map((row, rowIndex) => {
      if (rowIndex !== index) return row;
      const next = { ...row, [field]: value };
      if (field === "plate") {
        const plate = normalizePlate(value);
        next.updating = existing.some((item) => normalizePlate(item.plate) === plate);
      }
      return next;
    });
    onChange({ ...intake, rows });
  }
  return (
    <div className="car-modal">
      <div className="car-sheet" role="dialog" aria-modal="true" aria-labelledby="ocrTitle">
        <div className="car-sheet-head">
          <h2 id="ocrTitle">確認辨識結果</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <p className="car-note">免費辨識可能有誤，請確認後再儲存</p>
        {intake.phase === "read" ? (
          <div className="ocr-progress">
            <span>{intake.progress}</span>
            <i style={{ width: `${Math.max(4, Math.round((intake.ratio || 0) * 100))}%` }} />
          </div>
        ) : null}
        {intake.phase === "review" && intake.rows.length === 0 ? <div className="car-empty">沒有辨識到車險資料</div> : null}
        {intake.rows.map((row, index) => {
          const datesMissing = !row.ct_date && !row.vo_date;
          return (
            <article className="ocr-card" key={`${row.plate}-${index}`}>
              <div className="car-card-top">
                <b>第 {index + 1} 筆</b>
                {row.updating ? <span className="ocr-update">更新</span> : null}
              </div>
              <label className="car-field">
                姓名
                <input className={row.name.trim() ? "" : "missing"} maxLength={80} value={row.name} onChange={(event) => update(index, "name", event.target.value)} />
              </label>
              <label className="car-field">
                車牌
                <input className={row.plate.trim() ? "" : "missing"} maxLength={20} value={row.plate} onChange={(event) => update(index, "plate", event.target.value)} />
              </label>
              <label className="car-field">
                車種
                <input maxLength={40} value={row.car_type} onChange={(event) => update(index, "car_type", event.target.value)} />
              </label>
              <label className="car-field">
                強制險到期日
                <input className={datesMissing ? "missing" : ""} type="date" value={row.ct_date} onChange={(event) => update(index, "ct_date", event.target.value)} />
                <span className="car-muted">{row.ct_date ? "" : "未投保/未辨識"}</span>
              </label>
              <label className="car-field">
                任意險到期日
                <input className={datesMissing ? "missing" : ""} type="date" value={row.vo_date} onChange={(event) => update(index, "vo_date", event.target.value)} />
                <span className="car-muted">{row.vo_date ? "" : "未投保/未辨識"}</span>
              </label>
            </article>
          );
        })}
        <details className="ocr-raw">
          <summary>辨識原文</summary>
          <pre>{intake.raw || "（沒有文字）"}</pre>
        </details>
        <p className="car-message error">{error}</p>
        <button
          type="button"
          className="car-btn"
          disabled={blocked || busy || intake.phase !== "review"}
          onClick={() => {
            if (blocked) {
              setError("還有欄位沒填");
              return;
            }
            setError("");
            void onSave(intake.rows).then((message) => {
              if (message) setError(message);
            });
          }}
        >
          確認儲存
        </button>
      </div>
    </div>
  );
}
