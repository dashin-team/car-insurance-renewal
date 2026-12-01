import Link from "next/link";
import {
  clientToRow,
  dayPhrase,
  homeCarEntries,
  renewalStatus,
  slashDate,
} from "@/lib/car-renewals";
import type { ClientRecord } from "@/lib/types";

export function HomeCarList({ clients, today }: { clients: ClientRecord[]; today: string }) {
  const entries = homeCarEntries(clients.map(clientToRow), today);
  if (!entries.length) return <div className="car-empty">兩個月內沒有到期的車險 👍</div>;
  return (
    <div>
      {entries.map(({ row, lines, legacy }) => (
        <Link key={row.id} href={`/clients?q=${encodeURIComponent(row.plate)}`} className="home-car-row">
          <span className="home-car-who">
            <b>{row.name}</b>
            <small>{row.plate}</small>
          </span>
          {lines.map((line) => {
            const status = renewalStatus(line.days as number);
            return (
              <span className="home-car-due" key={line.kind}>
                <span>{line.label}</span>
                <span>{slashDate(line.iso)}</span>
                <span>{dayPhrase(line.days as number)}</span>
                <span className={`car-pill ${status.key}`}>{status.label}</span>
              </span>
            );
          })}
          {legacy ? (
            <span className="home-car-due">
              <span>原到期日</span>
              <span>{slashDate(legacy.iso)}</span>
              <span>{dayPhrase(legacy.days)}</span>
              <span className={`car-pill ${renewalStatus(legacy.days).key}`}>{renewalStatus(legacy.days).label}</span>
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
