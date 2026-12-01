import { getCurrentUser } from "@/lib/auth";
import { clientsToCsv } from "@/lib/csv";
import { clientMatches, listClients } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("未登入", { status: 401 });
  }
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const clients = (await listClients(await getDb(), user.id)).filter((client) =>
    clientMatches(client, query),
  );
  const filename = `車險客戶-${taipeiToday()}.csv`;
  return new Response(clientsToCsv(clients), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clients.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
