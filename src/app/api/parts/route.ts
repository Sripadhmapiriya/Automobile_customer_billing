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
  const { sku, hsn_code, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service } = body;

  if (!sku || !String(sku).trim() || !name || !String(name).trim()) {
    return NextResponse.json({ error: "SKU and part name are required" }, { status: 400 });
  }

  const buy = Number(buy_price || 0);
  const sell = Number(sell_price || 0);
  const stock = Number(stock_qty || 0);
  const thresh = Number(low_stock_threshold ?? 5);

  if (buy < 0 || sell < 0 || stock < 0 || thresh < 0) {
    return NextResponse.json(
      { error: "Prices, stock quantity, and alert threshold cannot be negative" },
      { status: 400 }
    );
  }

  try {
    const created = await queryOne(
      `INSERT INTO spare_parts (sku, hsn_code, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        String(sku).trim().toUpperCase(),
        (hsn_code || (Boolean(is_service) ? "9987" : "8714")).trim(),
        String(name).trim(),
        category || "General",
        buy,
        sell,
        Number(gst_rate ?? 18),
        Boolean(is_service) ? 999 : stock,
        Boolean(is_service) ? 0 : thresh,
        Boolean(is_service),
      ]
    );

    return NextResponse.json({ part: created }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { error: `SKU "${String(sku).trim().toUpperCase()}" already exists` },
        { status: 409 }
      );
    }
    throw err;
  }
}

// Edit part details
export async function PUT(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const body = await req.json();
  const { id, sku, hsn_code, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold } = body;
  if (!id || !sku || !name) {
    return NextResponse.json({ error: "ID, SKU, and name are required" }, { status: 400 });
  }

  const buy = Number(buy_price || 0);
  const sell = Number(sell_price || 0);
  const stock = Number(stock_qty ?? 0);
  const thresh = Number(low_stock_threshold ?? 5);

  if (buy < 0 || sell < 0 || stock < 0 || thresh < 0) {
    return NextResponse.json(
      { error: "Prices, stock quantity, and alert threshold cannot be negative" },
      { status: 400 }
    );
  }

  const updated = await queryOne(
    `UPDATE spare_parts
     SET sku = $1, hsn_code = COALESCE($2, hsn_code), name = $3, category = $4, buy_price = $5, sell_price = $6, gst_rate = $7,
         stock_qty = CASE WHEN is_service THEN stock_qty ELSE $8 END,
         low_stock_threshold = CASE WHEN is_service THEN 0 ELSE $9 END
     WHERE id = $10
     RETURNING *`,
    [
      String(sku).trim().toUpperCase(),
      hsn_code ? String(hsn_code).trim() : null,
      String(name).trim(),
      category || "General",
      buy,
      sell,
      Number(gst_rate ?? 18),
      stock,
      thresh,
      Number(id),
    ]
  );

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('part', $1, 'edit', $2, $3)`,
    [Number(id), `Updated ${name} (Sell ₹${sell}, Stock ${stock})`, user.name]
  );

  return NextResponse.json({ part: updated });
}

// Stock-In Purchase Entry (supports Credit / Accounts Payable)
export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { part_id, qty, supplier_id, supplier_name, unit_cost, paid_amount, notes } = await req.json();

  if (!part_id || !qty || Number(qty) <= 0 || Number(unit_cost || 0) < 0) {
    return NextResponse.json({ error: "Positive quantity and non-negative unit cost required" }, { status: 400 });
  }

  const totalCost = Number((Number(qty) * Number(unit_cost || 0)).toFixed(2));
  const paidNum =
    paid_amount !== undefined && paid_amount !== null && paid_amount !== ""
      ? Number(paid_amount)
      : totalCost;

  if (paidNum < 0 || paidNum > totalCost) {
    return NextResponse.json(
      { error: "Paid amount must be between ₹0 and total purchase cost" },
      { status: 400 }
    );
  }

  const balanceNum = Number((totalCost - paidNum).toFixed(2));
  const payStatus = balanceNum <= 0 ? "paid" : paidNum > 0 ? "partial" : "credit";

  let resolvedSupplierName = supplier_name || "";
  if (supplier_id && !resolvedSupplierName) {
    const sup = await queryOne<{ name: string }>(`SELECT name FROM suppliers WHERE id = $1`, [
      Number(supplier_id),
    ]);
    if (sup) resolvedSupplierName = sup.name;
  }

  await query(
    `UPDATE spare_parts
     SET stock_qty = stock_qty + $1,
         buy_price = CASE WHEN $2 > 0 THEN $2 ELSE buy_price END
     WHERE id = $3`,
    [Number(qty), Number(unit_cost || 0), Number(part_id)]
  );

  const purchase = await queryOne(
    `INSERT INTO stock_purchases (part_id, supplier_id, supplier_name, qty, unit_cost, total_cost, paid_amount, balance_amount, payment_status, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      Number(part_id),
      supplier_id ? Number(supplier_id) : null,
      resolvedSupplierName,
      Number(qty),
      Number(unit_cost || 0),
      totalCost,
      paidNum,
      balanceNum,
      payStatus,
      notes || "",
    ]
  );

  return NextResponse.json({ purchase });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Part ID required" }, { status: 400 });

  const deleted = await queryOne<{ name: string }>(
    `DELETE FROM spare_parts WHERE id = $1 RETURNING name`,
    [Number(id)]
  );
  if (!deleted) return NextResponse.json({ error: "Part not found" }, { status: 404 });

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('part', $1, 'delete', $2, $3)`,
    [Number(id), `Deleted part ${deleted.name}`, user.name]
  );

  return NextResponse.json({ ok: true });
}
