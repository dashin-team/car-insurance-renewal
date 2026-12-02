import { linesFromTextItems, parseFubonText, tightenOcrText, type IntakeDraft } from "@/lib/car-intake";
import { readSpreadsheet } from "@/lib/car-excel";

const PDF_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

export type IntakeFileResult = {
  rows: IntakeDraft[];
  raw: string;
  samples: number;
};

export function fileKind(file: File): "" | "image" | "pdf" | "csv" | "excel" {
  const name = String(file?.name || "").toLowerCase();
  const type = String(file?.type || "").toLowerCase();
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|heic)$/.test(name)) return "image";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".csv") || type.includes("csv")) return "csv";
  if (/\.xlsx?$/.test(name) || type.includes("sheet") || type.includes("excel")) return "excel";
  return "";
}

type OcrProgress = { ratio: number; label: string };
type OcrHooks = { onProgress?: (progress: OcrProgress) => void };

type OcrWorker = {
  recognize: (image: Blob) => Promise<{ data?: { text?: string } }>;
  terminate: () => Promise<unknown>;
};

let workerPromise: Promise<OcrWorker> | null = null;

async function preprocessForOcr(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, bitmap.width * 2);
  canvas.height = Math.max(1, bitmap.height * 2);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close?.();
    return blob;
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const value = gray > 168 ? 255 : 0;
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
  }
  ctx.putImageData(image, 0, 0);
  bitmap.close?.();
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return out || blob;
}

async function ensureWorker(onProgress: (progress: OcrProgress) => void): Promise<OcrWorker> {
  if (!workerPromise) {
    workerPromise = import("tesseract.js").then(({ createWorker, OEM }) =>
      createWorker("chi_tra+eng", OEM.LSTM_ONLY, {
        logger: (message) => {
          const ratio = Number(message?.progress || 0);
          const label = message?.status === "recognizing text" ? "辨識文字" : "準備辨識";
          onProgress({ ratio, label });
        },
      }),
    );
  }
  const worker = await workerPromise;
  return {
    recognize: async (image: Blob) => {
      const prepared = await preprocessForOcr(image);
      const first = await worker.recognize(prepared);
      if ((first?.data?.text || "").trim()) return first;
      return worker.recognize(image);
    },
    terminate: async () => {
      const current = await workerPromise;
      workerPromise = null;
      await current?.terminate();
    },
  };
}

async function recognize(blob: Blob, hooks: OcrHooks = {}): Promise<{ text: string }> {
  const worker = await ensureWorker(hooks.onProgress || (() => {}));
  const result = await worker.recognize(blob);
  return { text: result?.data?.text || "" };
}

type PdfTextItem = { str?: string; transform?: number[] };

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  return pdfjs;
}

async function pdfRows(file: File, onProgress?: (label: string, ratio: number) => void): Promise<IntakeFileResult> {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const texts: string[] = [];
  const rows: IntakeDraft[] = [];
  for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
    onProgress?.(`讀取 PDF 第 ${pageNo}/${doc.numPages} 頁`, pageNo / doc.numPages);
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const lines = linesFromTextItems(
      (content.items as PdfTextItem[]).map((item) => ({
        str: item.str,
        x: item.transform?.[4] || 0,
        y: item.transform?.[5] || 0,
      })),
    );
    const joined = lines.join("\n");
    const parsed = parseFubonText(joined);
    if (parsed.length) {
      texts.push(joined);
      rows.push(...parsed);
      continue;
    }
    onProgress?.(`第 ${pageNo} 頁沒有文字，改辨識畫面`, 0);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("這台瀏覽器沒有辦法畫出 PDF");
    await page.render({ canvasContext: context, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("PDF 畫面沒有轉成圖片");
    const recognized = await recognize(blob, {
      onProgress: ({ ratio, label }) => onProgress?.(`第 ${pageNo} 頁 ${label}`, ratio),
    });
    texts.push(recognized.text || "");
    rows.push(...parseFubonText(tightenOcrText(recognized.text || "")));
  }
  return { rows, raw: texts.join("\n\n"), samples: 0 };
}

async function imageRows(file: File, onProgress?: (label: string, ratio: number) => void): Promise<IntakeFileResult> {
  const recognized = await recognize(file, {
    onProgress: ({ ratio, label }) => onProgress?.(label, ratio),
  });
  return { rows: parseFubonText(tightenOcrText(recognized.text || "")), raw: recognized.text || "", samples: 0 };
}

export async function readIntakeFile(
  file: File,
  onProgress?: (label: string, ratio: number) => void,
): Promise<IntakeFileResult> {
  const kind = fileKind(file);
  if (!kind) throw new Error(`不支援 ${file.name || "這個檔案"}`);
  if (kind === "excel" || kind === "csv") return readSpreadsheet(file);
  if (kind === "pdf") return pdfRows(file, onProgress);
  return imageRows(file, onProgress);
}
