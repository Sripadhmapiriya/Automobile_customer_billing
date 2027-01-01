export function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "");
  // Prevent Excel formula injection
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\r\n");
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines: string[][] = [];
  let curRow: string[] = [];
  let curCell = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        curCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        curCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        curRow.push(curCell.trim());
        curCell = "";
      } else if (ch === "\r" && clean[i + 1] === "\n") {
        curRow.push(curCell.trim());
        lines.push(curRow);
        curRow = [];
        curCell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        curRow.push(curCell.trim());
        lines.push(curRow);
        curRow = [];
        curCell = "";
      } else {
        curCell += ch;
      }
    }
  }
  if (curCell.length > 0 || curRow.length > 0) {
    curRow.push(curCell.trim());
    lines.push(curRow);
  }

  const nonEmpty = lines.filter((r) => r.some((c) => c !== ""));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const headers = nonEmpty[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const rows = nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    return obj;
  });

  return { headers, rows };
}
