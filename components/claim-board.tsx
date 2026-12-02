"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CLAIM_STATUSES, accidentFieldValue, formatAccident, preliminaryEligible } from "@/lib/claims";
import { markPreliminaryApplied, removeClaim, saveClaim } from "@/lib/actions";
import type { ClaimRecord, ClientRecord, FormState } from "@/lib/types";

export function ClaimBoard({
  claims,
  clients,
  today,
}: {
  claims: ClaimRecord[];
  clients: ClientRecord[];
  today: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [editing, setEditing] = useState<ClaimRecord | null | undefined>(undefined);
  const [removing, setRemoving] = useState<ClaimRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return claims;
    return claims.filter((claim) =>
      [claim.accidentPerson, claim.adjusterName, claim.adjusterPhone, claim.status, claim.progress, claim.clientName, claim.clientPlate]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [claims, query]);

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
      <h1 className="car-title">理賠進度追蹤</h1>
      <p className="car-note">記下事故者、車禍時間和理賠人員。車禍滿一個月後，總覽會提醒可以申請初判表。</p>
      <div className="car-tools">
        <input
          className="car-search"
          type="search"
          value={query}
          placeholder="搜尋事故者、理賠人員或客戶"
          aria-label="搜尋事故者、理賠人員或客戶"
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
          visible.map((claim) => (
            <ClaimCard
              key={claim.id}
              claim={claim}
              today={today}
              busy={busy}
              onEdit={() => setEditing(claim)}
              onDelete={() => setRemoving(claim)}
              onApplied={() => {
                const form = new FormData();
                form.set("id", String(claim.id));
                void run(async (data) => {
                  await markPreliminaryApplied(data);
                  return { ok: "已標為已申請" };
                }, form);
              }}
            />
          ))
        ) : (
          <div className="car-empty">
            {claims.length ? "沒有符合的理賠紀錄" : "還沒有理賠紀錄。按「＋新增」記下事故者與車禍時間。"}
          </div>
        )}
      </div>
      {editing !== undefined ? (
        <ClaimFormDialog
          claim={editing}
          clients={clients}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSubmit={async (form) => {
            const result = await run(saveClaim, form);
            if (result && !result.error) setEditing(undefined);
            return result?.error;
          }}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          claim={removing}
          busy={busy}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            const form = new FormData();
            form.set("id", String(removing.id));
            setRemoving(null);
            void run(removeClaim, form);
          }}
        />
      ) : null}
    </div>
  );
}

function statusClass(status: string) {
  if (status === "已結案") return "renewed";
  if (status === "已送件") return "prep";
  if (status === "待補件") return "priority";
  return "contact";
}

function ClaimCard({
  claim,
  today,
  busy,
  onEdit,
  onDelete,
  onApplied,
}: {
  claim: ClaimRecord;
  today: string;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onApplied: () => void;
}) {
  const eligible = preliminaryEligible(claim.accidentAt, today);
  const phoneHref = claim.adjusterPhone.replace(/[^\d+]/g, "");
  return (
    <article className="car-card">
      <div className="car-card-top">
        <div>
          <b>{claim.accidentPerson}</b>
          <div className="car-muted">事故者</div>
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
        <span className="car-kind">車禍時間</span>
        <span>{formatAccident(claim.accidentAt)}</span>
        <span className={`car-pill ${statusClass(claim.status)}`}>{claim.status}</span>
      </div>
      <div className="car-line">
        <span className="car-kind">理賠人員</span>
        <span>{claim.adjusterName || "未填"}</span>
        {claim.adjusterPhone ? (
          <a href={`tel:${phoneHref}`}>{claim.adjusterPhone}</a>
        ) : (
          <span className="car-muted">未填電話</span>
        )}
      </div>
      {claim.clientName ? (
        <p className="car-muted">
          關聯客戶 {claim.clientName}
          {claim.clientPlate ? ` · ${claim.clientPlate}` : ""}
        </p>
      ) : null}
      {claim.progress ? <p className="car-muted">{claim.progress}</p> : null}
      {claim.preliminaryAppliedAt ? (
        <p className="car-muted">初判表已申請</p>
      ) : eligible ? (
        <div className="car-warn">
          <p>車禍已滿一個月，可申請初判表</p>
          <button type="button" className="car-btn small" disabled={busy} onClick={onApplied}>
            已申請
          </button>
        </div>
      ) : null}
    </article>
  );
}

function ClaimFormDialog({
  claim,
  clients,
  busy,
  onClose,
  onSubmit,
}: {
  claim: ClaimRecord | null;
  clients: ClientRecord[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<string | undefined>;
}) {
  const [error, setError] = useState("");
  const linked = claim?.clientId && clients.some((client) => client.id === claim.clientId) ? String(claim.clientId) : "";
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <form
        key={claim?.id ?? "new"}
        className="car-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="claimSheetTitle"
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
          <h2 id="claimSheetTitle">{claim ? "編輯理賠進度" : "新增理賠進度"}</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        {claim ? <input type="hidden" name="id" value={claim.id} /> : null}
        <label className="car-field">
          事故者
          <input name="accidentPerson" required maxLength={40} defaultValue={claim?.accidentPerson || ""} autoFocus />
        </label>
        <label className="car-field">
          車禍時間
          <input
            name="accidentAt"
            type="datetime-local"
            required
            defaultValue={claim ? accidentFieldValue(claim.accidentAt) : ""}
          />
        </label>
        <label className="car-field">
          理賠人員
          <input name="adjusterName" maxLength={40} defaultValue={claim?.adjusterName || ""} />
        </label>
        <label className="car-field">
          理賠人員電話
          <input
            name="adjusterPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            placeholder="0912-000-000"
            defaultValue={claim?.adjusterPhone || ""}
          />
        </label>
        <label className="car-field">
          進度
          <select name="status" defaultValue={claim?.status || "處理中"}>
            {CLAIM_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label className="car-field">
          備註
          <textarea name="progress" maxLength={2000} defaultValue={claim?.progress || ""} />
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
        <button type="submit" className="car-btn" disabled={busy}>
          {busy ? "儲存中…" : "儲存"}
        </button>
      </form>
    </div>
  );
}

function DeleteDialog({
  claim,
  busy,
  onClose,
  onConfirm,
}: {
  claim: ClaimRecord;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="car-modal" role="presentation" onMouseDown={onClose}>
      <div
        className="car-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="claimDeleteTitle"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="car-sheet-head">
          <h2 id="claimDeleteTitle">刪除這筆理賠紀錄？</h2>
          <button type="button" className="car-close" aria-label="關閉" onClick={onClose}>
            ✕
          </button>
        </div>
        <p>
          要刪除事故者 <b>{claim.accidentPerson}</b> 的理賠紀錄。刪除後無法復原。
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
