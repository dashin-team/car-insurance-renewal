import { formatAccident, openPreliminaryNotices } from "@/lib/claims";
import { markPreliminaryApplied } from "@/lib/actions";
import type { ClaimRecord } from "@/lib/types";

export function PreliminaryNotices({ claims, today }: { claims: ClaimRecord[]; today: string }) {
  const notices = openPreliminaryNotices(claims, today);
  if (!notices.length) return null;
  return (
    <section className="car-home-card" aria-label="初判表通知" id="preliminary">
      <div className="car-home-head">
        <h2>初判表通知</h2>
      </div>
      {notices.map((claim) => (
        <article className="home-car-row" key={claim.id}>
          <p className="font-semibold">車禍已滿一個月，可申請初判表</p>
          <p className="text-sm text-[#3E4E6B]">
            事故者 {claim.accidentPerson} · {formatAccident(claim.accidentAt)}
          </p>
          <form action={markPreliminaryApplied} className="mt-2">
            <input type="hidden" name="id" value={claim.id} />
            <button type="submit" className="car-btn small">
              已申請
            </button>
          </form>
        </article>
      ))}
    </section>
  );
}
