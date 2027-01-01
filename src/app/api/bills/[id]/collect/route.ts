import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getPoolInstance } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id } = await params;
  const { amount, payment_mode = "cash", notes = "" } = await req.json();

  const payAmount = Number(amount || 0);
  if (payAmount <= 0) {
    return NextResponse.json({ error: "Payment amount must be greater than ₹0" }, { status: 400 });
  }

  const pool = await getPoolInstance();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const billRes = await client.query<{
      id: number;
      bill_no: string;
      status: string;
      paid_amount: string;
      balance_amount: string;
    }>(
      `SELECT id, bill_no, status, paid_amount, balance_amount FROM bills WHERE id = $1 FOR UPDATE`,
      [Number(id)]
    );
    const bill = billRes.rows[0];
    if (!bill) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }
    if (bill.status === "void") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Cannot collect payment on a voided bill" }, { status: 400 });
    }

    const currentBal = Number(bill.balance_amount);
    if (currentBal <= 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Bill has no pending balance" }, { status: 400 });
    }
    if (payAmount > currentBal) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: `Amount exceeds pending balance of ₹${currentBal}` },
        { status: 400 }
      );
    }

    const newPaid = Number((Number(bill.paid_amount) + payAmount).toFixed(2));
    const newBal = Number((currentBal - payAmount).toFixed(2));
    const newStatus = newBal <= 0 ? "paid" : "partial";

    await client.query(
      `INSERT INTO due_payments (bill_id, amount, payment_mode, notes, received_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [bill.id, payAmount.toFixed(2), payment_mode, notes || "Due collection", user.name]
    );

    const updated = await client.query(
      `UPDATE bills SET paid_amount = $1, balance_amount = $2, status = $3 WHERE id = $4 RETURNING *`,
      [newPaid.toFixed(2), newBal.toFixed(2), newStatus, bill.id]
    );

    await client.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name)
       VALUES ('bill', $1, 'collect_due', $2, $3)`,
      [bill.id, `Collected ₹${payAmount} on ${bill.bill_no} via ${payment_mode}`, user.name]
    );

    await client.query("COMMIT");
    return NextResponse.json({ bill: updated.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Collect payment error:", err);
    return NextResponse.json({ error: "Failed to collect payment" }, { status: 500 });
  } finally {
    client.release();
  }
}
