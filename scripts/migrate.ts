import { closeDatabase, getDb } from "../lib/db";
import { seedPartnersAtStartup } from "../lib/partner-seed";

await getDb();
await seedPartnersAtStartup();
console.info("[車險續保通知] 資料庫結構已就緒。");
await closeDatabase();
