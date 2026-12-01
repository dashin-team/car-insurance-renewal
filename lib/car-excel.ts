import * as XLSX from "xlsx";
import {
  CAR_TEMPLATE_GUIDE,
  CAR_TEMPLATE_HEADERS,
  CAR_TEMPLATE_SAMPLES,
  CAR_TEMPLATE_SHEET,
  GUIDE_SHEET_NAME,
  pickDataSheet,
  renewalExportStatus,
  slashDate,
  type CarRow,
} from "@/lib/car-renewals";
import { parseSpreadsheetRecords } from "@/lib/car-intake";

const EXPORT_HEADERS = ["姓名", "車牌", "車種", "強制險到期日", "任意險到期日", "續保狀態", "備註"];

export function templateWorkbook(): XLSX.WorkBook {
  const data = XLSX.utils.aoa_to_sheet([CAR_TEMPLATE_HEADERS, ...CAR_TEMPLATE_SAMPLES]);
  data["!cols"] = CAR_TEMPLATE_HEADERS.map((header) => ({ wch: header === "備註" ? 16 : header.length + 4 }));
  const guide = XLSX.utils.aoa_to_sheet(CAR_TEMPLATE_GUIDE);
  guide["!cols"] = [{ wch: 16 }, { wch: 10 }, { wch: 56 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, data, CAR_TEMPLATE_SHEET);
  XLSX.utils.book_append_sheet(book, guide, GUIDE_SHEET_NAME);
  return book;
}

export function exportWorkbook(rows: CarRow[], today: string): XLSX.WorkBook {
  const sorted = rows.slice().sort(
    (a, b) =>
      String(a.name).localeCompare(String(b.name), "zh-Hant") ||
      String(a.plate).localeCompare(String(b.plate), "zh-Hant"),
  );
  const sheet = XLSX.utils.aoa_to_sheet([
    EXPORT_HEADERS,
    ...sorted.map((row) => [
      row.name || "",
      row.plate || "",
      row.car_type || "",
      slashDate(row.ct_date),
      slashDate(row.vo_date),
      renewalExportStatus(row, today),
      row.note || "",
    ]),
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "車險續保");
  return book;
}

export function downloadWorkbook(book: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(book, filename);
}

export function recordsFromWorkbook(book: XLSX.WorkBook): Record<string, unknown>[] {
  const name = pickDataSheet(book.SheetNames, CAR_TEMPLATE_SHEET);
  const sheet = book.Sheets[name];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
}

export async function readSpreadsheet(file: File) {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  const csv = name.endsWith(".csv") || type.includes("csv");
  const book = csv
    ? XLSX.read(await file.text(), { type: "string" })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheetName = pickDataSheet(book.SheetNames, CAR_TEMPLATE_SHEET);
  const sheet = book.Sheets[sheetName];
  if (!sheet) throw new Error("這個檔案沒有讀到資料");
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
  const mapped = parseSpreadsheetRecords(records);
  if (mapped.error) throw new Error(mapped.error);
  return { rows: mapped.rows, raw: "", samples: mapped.samples || 0 };
}
