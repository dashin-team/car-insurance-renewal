export const JOB_RANKS = ["DM", "SP", "UM", "CA"] as const;

export type JobRank = (typeof JOB_RANKS)[number];

export function isJobRank(value: string): value is JobRank {
  return (JOB_RANKS as readonly string[]).includes(value);
}

/** A 主管 is a DM, SP, or UM who belongs to a 區. */
export function isSupervisor(jobRank: JobRank | null, district: string | null): boolean {
  if (!district) return false;
  return jobRank === "DM" || jobRank === "SP" || jobRank === "UM";
}

export function entryLabel(clientCount: number): "已打進去" | "尚未打進去" {
  return clientCount > 0 ? "已打進去" : "尚未打進去";
}

export function parseJobRank(value: string): JobRank | null {
  return isJobRank(value) ? value : null;
}

export function parseDistrict(value: string): { ok: true; district: string | null } | { ok: false; error: string } {
  const district = value.trim();
  if (!district) return { ok: true, district: null };
  if (district.length > 20) return { ok: false, error: "區名請在 20 字以內。" };
  return { ok: true, district };
}
