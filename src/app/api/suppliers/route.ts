import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getPoolInstance, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/validation";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();

  const suppliers = await query(`
    SELECT
      s.*,
      COALESCE((SELECT SUM(sp.total_cost) FROM stock_purchases sp WHERE sp.supplier_id = s.id), 0)::numeric(10,2) AS total_purchased,
      COALESCE((SELECT SUM(sp.paid_amount) FROM stock_purchases sp WHERE sp.supplier_id = s.id), 0)::numeric(10,2) AS total_paid,
      COALESCE((SELECT SUM(sp.balance_amount) FROM stock_purchases sp WHERE sp.supplier_id = s.id), 0)::numeric(10,2) AS total_payable
    FROM suppliers s
    ORDER BY total_payable DESC, s.name ASC
  `);

  const creditPurchases = await query(`
    SELECT sp.*, p.name AS part_name, p.sku
    FROM stock_purchases sp
    JOIN spare_parts p ON p.id = sp.part_id
    WHERE sp.balance_amount > 0
    ORDER BY sp.created_at DESC
    LIMIT 40
  `);

  const payments = await query(`
    SELECT spm.*, s.name AS supplier_name
    FROM supplier_payments spm
    JOIN suppliers s ON s.id = spm.supplier_id
    ORDER BY spm.created_at DESC
    LIMIT 30
  `);

  return NextResponse.json({ suppliers, creditPurchases, payments });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { name, phone, gstin, address } = await req.json();

  if (!name || !String(name).trim()) {
    return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
  }
  if (phone && String(phone).trim() && !isValidPhone(phone)) {
    return NextResponse.json({ error: "Phone must be 10 digits" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO suppliers (name, phone, gstin, address) VALUES ($1, $2, $3, $4) RETURNING *`,
    [
      String(name).trim(),
      phone ? normalizePhone(phone) : "",
      (gstin || "").trim().toUpperCase(),
      address || "",
    ]
  );

  return NextResponse.json({ supplier: created }, { status: 201 });
}

// Pay supplier credit balance
export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { purchase_id, amount, payment_mode = "cash", notes = "" } = await req.json();
  const payAmt = Number(amount || 0);

  if (!purchase_id || payAmt <= 0) {
    return NextResponse.json({ error: "Purchase ID and positive amount required" }, { status: 400 });
  }

  const pool = await getPoolInstance();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const purRes = await client.query<{
      id: number;
      supplier_id: number | null;
      paid_amount: string;
      balance_amount: string;
    }>(
      `SELECT id, supplier_id, paid_amount, balance_amount FROM stock_purchases WHERE id = $1 FOR UPDATE`,
      [Number(purchase_id)]
    );
    const pur = purRes.rows[0];
    if (!pur) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Purchase entry not found" }, { status: 404 });
    }

    const curBal = Number(pur.balance_amount);
    if (payAmt > curBal) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: `Amount exceeds supplier balance of ₹${curBal}` },
        { status: 400 }
      );
    }

    const newPaid = Number((Number(pur.paid_amount) + payAmt).toFixed(2));
    const newBal = Number((curBal - payAmt).toFixed(2));
    const newStatus = newBal <= 0 ? "paid" : "partial";

    await client.query(
      `UPDATE stock_purchases SET paid_amount = $1, balance_amount = $2, payment_status = $3 WHERE id = $4`,
      [newPaid, newBal, newStatus, pur.id]
    );

    if (pur.supplier_id) {
      await client.query(
        `INSERT INTO supplier_payments (supplier_id, purchase_id, amount, payment_mode, notes, paid_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [pur.supplier_id, pur.id, payAmt, payment_mode, notes || "Credit settlement", user.name]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name)
       VALUES ('supplier_payment', $1, 'pay', $2, $3)`,
      [pur.id, `Paid ₹${payAmt} via ${payment_mode}`, user.name]
    );

    await client.query("COMMIT");
    return NextResponse.json({ ok: true, balance_amount: newBal, payment_status: newStatus });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Supplier payment error:", err);
    return NextResponse.json({ error: "Failed to record supplier payment" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Supplier ID required" }, { status: 400 });

  await query(`DELETE FROM suppliers WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
