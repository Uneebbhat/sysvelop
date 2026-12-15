// Reads the first sheet of an Excel workbook (.xlsx) and returns it as CSV text, so the upload goes
// through the same checks as a CSV. Runs in the browser; no dependency (a .xlsx is a zip of XML).
// No path aliases or Next.js imports: the unit tests run this file directly.
import { MAX_ROWS } from "./csv.ts";

// shortcut: values only (no date or number formatting), which is enough for names and emails.
const MAX_UNZIPPED = 20 * 1024 * 1024;
const BROKEN = "This Excel file can't be read. Save it again as .xlsx or CSV.";

type Entry = { method: number; size: number; offset: number };

function zipEntries(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error(BROKEN);

  const entries = new Map<string, Entry>();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    entries.set(name, { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

async function unzip(bytes: Uint8Array, { method, size, offset }: Entry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
  const data = bytes.slice(start, start + size);
  if (method === 0) return new TextDecoder().decode(data);
  if (method !== 8) throw new Error(BROKEN);

  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (let total = 0; ; ) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.length;
    if (total > MAX_UNZIPPED) throw new Error("This Excel file is too large once opened.");
    text += decoder.decode(value, { stream: true });
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (all, name: string) => {
    if (name[0] !== "#") return ENTITIES[name] ?? all;
    const code = name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

// Some writers prefix every tag ("x:row"), so each pattern allows one.
const elements = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, "g"))].map((m) => ({
    attributes: m[1] ?? "",
    inner: m[2] ?? "",
  }));
const attribute = (attributes: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1];
/** All the text runs of a string, without the phonetic guides Excel adds for some languages. */
const textOf = (xml: string) =>
  elements(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t")
    .map((t) => decode(t.inner))
    .join("");

const column = (reference: string) => [...reference.replace(/\d+$/, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

const quote = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export async function xlsxToCsv(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const entries = zipEntries(bytes);
  const read = async (name: string) => {
    const entry = entries.get(name);
    return entry ? unzip(bytes, entry) : "";
  };

  // The first sheet in the workbook's order, which isn't always sheet1.xml.
  const first = elements(await read("xl/workbook.xml"), "sheet")[0];
  const id = first && attribute(first.attributes, "r:id");
  const relation = elements(await read("xl/_rels/workbook.xml.rels"), "Relationship").find((r) => attribute(r.attributes, "Id") === id);
  const target = relation && attribute(relation.attributes, "Target");
  const sheet = target ? await read(target.startsWith("/") ? target.slice(1) : `xl/${target}`) : "";
  if (!sheet) throw new Error(BROKEN);

  const shared = elements(await read("xl/sharedStrings.xml"), "si").map((si) => textOf(si.inner));
  const rows: string[][] = [];
  elements(sheet, "row").forEach((row) => {
    const cells: string[] = [];
    for (const cell of elements(row.inner, "c")) {
      const type = attribute(cell.attributes, "t");
      const raw = elements(cell.inner, "v")[0]?.inner ?? "";
      const value = type === "s" ? (shared[Number(raw)] ?? "") : type === "inlineStr" ? textOf(cell.inner) : decode(raw);
      const reference = attribute(cell.attributes, "r");
      const index = reference ? column(reference) : cells.length;
      if (value && index >= 0 && index < 200) cells[index] = value;
    }
    // Rows that only carry formatting are skipped; gaps keep the spreadsheet's row numbers.
    if (!cells.length) return;
    const number = Number(attribute(row.attributes, "r")) || rows.length + 1;
    if (number > MAX_ROWS + 1) throw new Error(`The sheet goes past ${MAX_ROWS} rows. Split it.`);
    rows[number - 1] = cells;
  });

  return Array.from(rows, (cells = []) => Array.from(cells, (c) => quote(c ?? "")).join(",")).join("\n");
}
