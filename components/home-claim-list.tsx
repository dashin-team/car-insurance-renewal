import { claimStatusClass, formatAccident, openClaimCases } from "@/lib/claims";
import type { ClaimRecord } from "@/lib/types";

export function HomeClaimList({ claims }: { claims: ClaimRecord[] }) {
  const open = openClaimCases(claims);
  if (!open.length) return <div className="car-empty">目前沒有進行中的車禍理賠。</div>;
  return (
    <div>
      {open.map((claim) => {
        const phoneHref = claim.adjusterPhone.replace(/[^\d+]/g, "");
        return (
          <article className="home-car-row" key={claim.id}>
            <span className="home-car-who">
              <b>{claim.accidentPerson}</b>
              <small>事故者</small>
            </span>
            <span className="home-car-due">
              <span>車禍日期</span>
              <span>{formatAccident(claim.accidentAt)}</span>
              <span className={`car-pill ${claimStatusClass(claim.status)}`}>{claim.status}</span>
            </span>
            <span className="home-car-due">
              <span>理賠人員</span>
              <span>{claim.adjusterName || "未填"}</span>
              {claim.adjusterPhone ? <a href={`tel:${phoneHref}`}>{claim.adjusterPhone}</a> : <span>未填電話</span>}
            </span>
          </article>
        );
      })}
    </div>
  );
}
