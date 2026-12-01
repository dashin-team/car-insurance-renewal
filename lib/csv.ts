import type { ClientInput, ClientRecord } from "@/lib/types";
import { validateClient } from "@/lib/validators";

const HEADER_MAP: Record<string, keyof ClientInput | "policyStartRaw" | "policyEndRaw" | "premiumRaw"> = {
  客戶姓名: "name",
  姓名: "name",
  客戶: "name",
  電話或LINE: "contact",
  電話LINE: "contact",
  電話或line: "contact",
  電話: "contact",
  LINE: "contact",
  line: "contact",
  聯絡方式: "contact",
  車牌: "plate",
  車號: "plate",
  車型: "carModel",
  車款: "carModel",
  保險公司: "insurer",
  產險公司: "insurer",
  保單號碼: "policyNumber",
  保單號: "policyNumber",
  起保日: "policyStartRaw",
  生效日: "policyStartRaw",
  到期日: "policyEndRaw",
  保單到期日: "policyEndRaw",
  保障內容: "coverageNotes",
  險種: "coverageNotes",
  保費: "premiumRaw",
};

type RawField =
  | "name"
  | "contact"
  | "plate"
  | "carModel"
  | "insurer"
  | "policyNumber"
  | "policyStartRaw"
  | "policyEndRaw"
  | "coverageNotes"
  | "premiumRaw";

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      cell = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      continue;
    }
    cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

function headerKey(value: string): string {
  return value.replace(/^\uFEFF/, "").replace(/\s+/g, "").trim();
}

export function parseClientCsv(text: string): {
  rows: ClientInput[];
  errors: { line: number; message: string }[];
} {
  const table = parseCsv(text);
  if (table.length === 0) {
    return { rows: [], errors: [{ line: 1, message: "檔案是空的。" }] };
  }

  const headers = table[0].map(headerKey);
  const columns = headers.map(
    (header) => (HEADER_MAP[header] ?? HEADER_MAP[header.toLowerCase()]) as RawField | undefined,
  );
  const present = new Set(columns.filter(Boolean));
  if (!present.has("name") || !present.has("plate") || !present.has("policyEndRaw")) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message: "標題列需要包含客戶姓名、車牌、到期日。可下載範例 CSV 對照。",
        },
      ],
    };
  }

  const rows: ClientInput[] = [];
  const errors: { line: number; message: string }[] = [];

  for (let index = 1; index < table.length; index += 1) {
    const line = index + 1;
    const cells = table[index];
    const raw: Record<RawField, string> = {
      name: "",
      contact: "",
      plate: "",
      carModel: "",
      insurer: "",
      policyNumber: "",
      policyStartRaw: "",
      policyEndRaw: "",
      coverageNotes: "",
      premiumRaw: "",
    };
    columns.forEach((column, cellIndex) => {
      if (!column) return;
      raw[column] = cells[cellIndex] ?? "";
    });
    if (Object.values(raw).every((value) => value.trim() === "")) continue;

    const parsed = validateClient({
      name: raw.name,
      contact: raw.contact,
      plate: raw.plate,
      carModel: raw.carModel,
      insurer: raw.insurer,
      policyNumber: raw.policyNumber,
      policyStart: raw.policyStartRaw,
      policyEnd: raw.policyEndRaw,
      coverageNotes: raw.coverageNotes,
      premium: raw.premiumRaw,
    });
    if (!parsed.ok) {
      errors.push({ line, message: Object.values(parsed.fieldErrors).join(" ") });
      continue;
    }
    rows.push(parsed.value);
  }

  if (rows.length === 0 && errors.length === 0) {
    errors.push({ line: 2, message: "沒有可匯入的客戶資料。" });
  }
  return { rows, errors };
}

function csvCell(value: string): string {
  let safe = value;
  if (/^[=+\-@]/.test(safe)) safe = `'${safe}`;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function clientsToCsv(clients: ClientRecord[]): string {
  const header = [
    "客戶姓名",
    "電話或LINE",
    "車牌",
    "車型",
    "保險公司",
    "保單號碼",
    "起保日",
    "到期日",
    "保障內容",
    "保費",
  ];
  const lines = clients.map((client) =>
    [
      client.name,
      client.contact,
      client.plate,
      client.carModel,
      client.insurer,
      client.policyNumber,
      client.policyStart ?? "",
      client.policyEnd,
      client.coverageNotes,
      client.premium === null ? "" : String(client.premium),
    ]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`;
}
