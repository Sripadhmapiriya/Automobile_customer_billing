import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const category = req.nextUrl.searchParams.get("category") || "all";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length} OR category ILIKE $${params.length})`);
  }
  if (category && category !== "all") {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const parts = await query(
    `SELECT * FROM spare_parts ${whereClause} ORDER BY is_service ASC, name ASC`,
    params
  );

  const purchases = await query(`
    SELECT sp.*, p.name AS part_name, p.sku
    FROM stock_purchases sp
    JOIN spare_parts p ON p.id = sp.part_id
    ORDER BY sp.created_at DESC
    LIMIT 30
  `);

  return NextResponse.json({ parts, purchases });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const body = await req.json();
  const { sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service } = body;

  if (!sku || !name) {
    return NextResponse.json({ error: "SKU and part name are required" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO spare_parts (sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      sku.trim().toUpperCase(),
      name.trim(),
      category || "General",
      Number(buy_price || 0),
      Number(sell_price || 0),
      Number(gst_rate ?? 18),
      Boolean(is_service) ? 999 : Number(stock_qty || 0),
      Boolean(is_service) ? 0 : Number(low_stock_threshold ?? 5),
      Boolean(is_service),
    ]
  );

  return NextResponse.json({ part: created }, { status: 201 });
}

// Stock-In Purchase Entry
export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { part_id, qty, supplier_name, unit_cost, notes } = await req.json();

  if (!part_id || !qty || Number(qty) <= 0) {
    return NextResponse.json({ error: "Part and positive quantity required" }, { status: 400 });
  }

  await query(
    `UPDATE spare_parts
     SET stock_qty = stock_qty + $1,
         buy_price = CASE WHEN $2 > 0 THEN $2 ELSE buy_price END
     WHERE id = $3`,
    [Number(qty), Number(unit_cost || 0), Number(part_id)]
  );

  const purchase = await queryOne(
    `INSERT INTO stock_purchases (part_id, supplier_name, qty, unit_cost, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [Number(part_id), supplier_name || "", Number(qty), Number(unit_cost || 0), notes || ""]
  );

  return NextResponse.json({ purchase });
}
