import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const status = req.nextUrl.searchParams.get("status") || "all";

  const where = status !== "all" ? `WHERE b.status = $1` : "";
  const params = status !== "all" ? [status] : [];

  const bills = await query(
    `SELECT b.*,
       COALESCE(
         (SELECT json_agg(bi) FROM bill_items bi WHERE bi.bill_id = b.id),
         '[]'::json
       ) AS items
     FROM bills b
     ${where}
     ORDER BY b.created_at DESC
     LIMIT 60`,
    params
  );

  return NextResponse.json({ bills });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const body = await req.json();

  const {
    job_card_id,
    customer_name,
    customer_phone,
    vehicle_no,
    vehicle_model,
    is_gst = true,
    discount_amount = 0,
    payment_mode = "cash",
    status = "paid",
    whatsapp_sent = false,
    items = [],
    held_bill_id,
  } = body;

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Add at least one item to the bill" }, { status: 400 });
  }

  let subtotal = 0;
  let gstTotal = 0;

  const computedItems = items.map(
    (item: {
      part_id?: number | null;
      item_name: string;
      qty: number;
      unit_price: number;
      gst_rate: number;
      mechanic_id?: number | null;
      mechanic_name?: string;
      from_job_card?: boolean;
    }) => {
      const qty = Math.max(1, Number(item.qty || 1));
      const price = Math.max(0, Number(item.unit_price || 0));
      const rate = is_gst ? Math.max(0, Number(item.gst_rate || 0)) : 0;
      const base = qty * price;
      const gstAmt = Number(((base * rate) / 100).toFixed(2));
      const lineTotal = Number((base + gstAmt).toFixed(2));
      subtotal += base;
      gstTotal += gstAmt;
      return {
        ...item,
        qty,
        unit_price: price,
        gst_rate: rate,
        gst_amount: gstAmt,
        line_total: lineTotal,
      };
    }
  );

  const discount = Math.max(0, Number(discount_amount || 0));
  const grandTotal = Math.max(0, Number((subtotal + gstTotal - discount).toFixed(2)));

  // If resuming a held bill, delete the old held record first
  if (held_bill_id) {
    await query(`DELETE FROM bills WHERE id = $1 AND status = 'held'`, [Number(held_bill_id)]);
  }

  const countRow = await queryOne<{ next_num: number }>(
    `SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM bills`
  );
  const billNo = `MK-2027-${String(countRow?.next_num || 1).padStart(4, "0")}`;

  const createdBill = await queryOne<{ id: number; bill_no: string }>(
    `INSERT INTO bills (
       bill_no, job_card_id, customer_name, customer_phone, vehicle_no, vehicle_model,
       is_gst, subtotal, gst_total, discount_amount, grand_total, payment_mode, status, whatsapp_sent, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING *`,
    [
      billNo,
      job_card_id ? Number(job_card_id) : null,
      customer_name || "Walk-in Customer",
      customer_phone || "",
      (vehicle_no || "").toUpperCase(),
      vehicle_model || "",
      Boolean(is_gst),
      subtotal.toFixed(2),
      gstTotal.toFixed(2),
      discount.toFixed(2),
      grandTotal.toFixed(2),
      payment_mode,
      status,
      Boolean(whatsapp_sent),
      user.name,
    ]
  );

  if (!createdBill) {
    return NextResponse.json({ error: "Failed to save bill" }, { status: 500 });
  }

  for (const it of computedItems) {
    await query(
      `INSERT INTO bill_items (bill_id, part_id, item_name, qty, unit_price, gst_rate, gst_amount, line_total, mechanic_id, mechanic_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        createdBill.id,
        it.part_id || null,
        it.item_name,
        it.qty,
        it.unit_price,
        it.gst_rate,
        it.gst_amount,
        it.line_total,
        it.mechanic_id || null,
        it.mechanic_name || "",
      ]
    );

    // Deduct stock only for paid direct counter items (not already deducted on job card)
    if (status === "paid" && it.part_id && !it.from_job_card) {
      await query(
        `UPDATE spare_parts
         SET stock_qty = CASE WHEN is_service THEN stock_qty ELSE GREATEST(0, stock_qty - $1) END
         WHERE id = $2`,
        [it.qty, it.part_id]
      );
    }
  }

  // Upsert customer if phone & vehicle_no provided
  if (status === "paid" && vehicle_no && customer_phone) {
    await query(
      `INSERT INTO customers (name, phone, vehicle_no, vehicle_model)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (vehicle_no) DO NOTHING`,
      [customer_name || "Customer", customer_phone, vehicle_no.toUpperCase(), vehicle_model || ""]
    );
  }

  // Mark Job Card as delivered when paid
  if (status === "paid" && job_card_id) {
    await query(
      `UPDATE job_cards SET status = 'delivered', updated_at = NOW() WHERE id = $1`,
      [Number(job_card_id)]
    );
  }

  return NextResponse.json({ bill: createdBill }, { status: 201 });
}
