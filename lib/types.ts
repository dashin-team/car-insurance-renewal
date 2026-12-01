import type { Bucket, ReminderLevel, Role } from "@/lib/constants";
import type { JobRank } from "@/lib/org";

export type SessionUser = {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  messageTemplate: string;
  jobRank: JobRank | null;
  district: string | null;
};

export type ClientInput = {
  name: string;
  contact: string;
  plate: string;
  carModel: string;
  insurer: string;
  policyNumber: string;
  policyStart: string | null;
  policyEnd: string;
  coverageNotes: string;
  premium: number | null;
};

export type ClientRecord = ClientInput & {
  id: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
};

export type FieldErrors = Record<string, string>;

export type FormState = {
  error?: string;
  ok?: string;
  username?: string;
  fieldErrors?: FieldErrors;
  imported?: number;
  skipped?: { line: number; message: string }[];
};

export type PolicyItem = {
  client: ClientRecord;
  days: number;
  bucket: Bucket;
};

export type ReminderItem = {
  client: ClientRecord;
  days: number;
  level: ReminderLevel;
  read: boolean;
};

export type AccountRow = {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  canLogin: boolean;
  jobRank: JobRank | null;
  district: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  clientCount: number;
};

export type TeamMemberStatus = {
  id: number;
  username: string;
  displayName: string;
  jobRank: JobRank | null;
  district: string | null;
  clientCount: number;
  lastLoginAt: string | null;
};

export type LoginEvent = {
  id: number;
  username: string;
  displayName: string | null;
  loggedInAt: string;
};
