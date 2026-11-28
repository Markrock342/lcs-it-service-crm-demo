// CSV / Excel helpers (SheetJS loaded on demand to keep the main bundle small)
export async function readSheet(file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  // CSV: decode as UTF-8 text first so Thai characters survive (Excel files are parsed as binary)
  const wb = /\.csv$/i.test(file.name) ? XLSX.read(new TextDecoder("utf-8").decode(buf).replace(/^\uFEFF/, ""), { type: "string" }) : XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: "" });
  const headers = (aoa[0] ?? []).map((h) => String(h).trim()).filter(Boolean);
  const rows = aoa
    .slice(1)
    .filter((r) => r.some((c) => String(c).trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? "").trim()])));
  return { headers, rows };
}

export async function downloadXLSX(filename: string, rows: (string | number | null | undefined)[][], sheet = "Sheet1") {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheet);
  XLSX.writeFile(wb, filename);
}
