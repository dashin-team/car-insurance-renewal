import { daysLabel, daysUntil, formatLongDate } from "@/lib/dates";
import { formatPremium } from "@/lib/format";
import { renderTemplate } from "@/lib/template";
import type { ClientRecord, SessionUser } from "@/lib/types";

export function messageVars(
  user: Pick<SessionUser, "displayName">,
  client: ClientRecord,
  today: string,
): Record<string, string> {
  const days = daysUntil(client.policyEnd, today);
  return {
    name: client.name,
    agent: user.displayName,
    plate: client.plate,
    model: client.carModel || "車型未填",
    expiry: formatLongDate(client.policyEnd),
    days: daysLabel(days),
    insurer: client.insurer || "未填",
    policy: client.policyNumber || "未填",
    premium: formatPremium(client.premium),
    phone: client.contact,
    coverage: client.coverageNotes || "未填",
  };
}

export function renewalMessage(
  user: Pick<SessionUser, "displayName" | "messageTemplate">,
  client: ClientRecord,
  today: string,
): string {
  return renderTemplate(user.messageTemplate, messageVars(user, client, today));
}
