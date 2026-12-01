import type { Bucket, ReminderLevel, Role } from "@/lib/constants";

export type SessionUser = {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  messageTemplate: string;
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
  createdAt: string;
  clientCount: number;
};
