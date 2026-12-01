import { closeDatabase, getDb } from "../lib/db";

await getDb();
console.info("[車險續保通知] 資料庫結構已就緒。");
await closeDatabase();
