import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { csvText } = await req.json();
  if (!csvText || typeof csvText !== "string") {
    return NextResponse.json({ error: "CSV content is required" }, { status: 400 });
  }

  const { rows } = parseCsv(csvText);
  if (rows.length === 0) {
    return NextResponse.json({ error: "No data rows found in CSV" }, { status: 400 });
  }

  let imported = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNum = i + 2;
    const sku = (r.sku || "").trim().toUpperCase();
    const name = (r.name || "").trim();

    if (!sku || !name) {
      errors.push(`Row ${rowNum}: SKU and name are required`);
      continue;
    }

    const buy = Number(r.buy_price || 0);
    const sell = Number(r.sell_price || 0);
    const gst = Number(r.gst_rate ?? 18);
    const stock = Number(r.stock_qty || 0);
    const thresh = Number(r.low_stock_threshold ?? 5);
    const isService = ["true", "yes", "1"].includes((r.is_service || "").toLowerCase());

    if (buy < 0 || sell < 0 || stock < 0 || thresh < 0 || Number.isNaN(sell)) {
      errors.push(`Row ${rowNum} (${sku}): Invalid negative or non-numeric price/stock`);
      continue;
    }

    await query(
      `INSERT INTO spare_parts (sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (sku)
       DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         buy_price = EXCLUDED.buy_price,
         sell_price = EXCLUDED.sell_price,
         gst_rate = EXCLUDED.gst_rate,
         stock_qty = EXCLUDED.stock_qty,
         low_stock_threshold = EXCLUDED.low_stock_threshold,
         is_service = EXCLUDED.is_service`,
      [
        sku,
        name,
        r.category || "General",
        buy,
        sell,
        gst,
        isService ? 999 : stock,
        isService ? 0 : thresh,
        isService,
      ]
    );
    imported++;
  }

  return NextResponse.json({ imported, skipped: errors.length, errors });
}
