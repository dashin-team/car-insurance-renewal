import { getDb, type Db } from "@/lib/db";
import { seedKiwiExamples } from "@/lib/kiwi-examples";
import { applyOrgDefaults, seedPartnerAccounts } from "@/lib/partners";

let pending: Promise<number> | null = null;

/**
 * Insert partner rows that are not already in the database.
 * Existing usernames, including their passwords, are left alone.
 * Called at process startup, not from the login action.
 */
export async function seedMissingPartners(db: Db): Promise<number> {
  const created = await seedPartnerAccounts(db);
  await applyOrgDefaults(db);
  await seedKiwiExamples(db);
  return created;
}

/** Seed once per server process. A failed attempt can be retried. */
export function seedPartnersAtStartup(): Promise<number> {
  if (!pending) {
    pending = (async () => {
      const db = await getDb();
      return seedMissingPartners(db);
    })().catch((error: unknown) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}
