import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getPoolInstance } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json(
      { error: "Not permitted: Only Owner can void a bill" },
      { status: 403 }
    );
  }

  await ensureDatabase();
  const { id } = await params;
  const { reason } = await req.json().catch(() => ({ reason: "" }));

  if (!reason || String(reason).trim().length < 3) {
    return NextResponse.json(
      { error: "A valid reason (min 3 characters) is required to void a bill" },
      { status: 400 }
    );
  }

  const pool = await getPoolInstance();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const billRes = await client.query<{
      id: number;
      bill_no: string;
      status: string;
    }>(`SELECT id, bill_no, status FROM bills WHERE id = $1 FOR UPDATE`, [Number(id)]);
    const bill = billRes.rows[0];
    if (!bill) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }
    if (bill.status === "void") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Bill is already voided" }, { status: 400 });
    }

    // Restore stock for direct-counter items (not job card items which belong to job_card_parts)
    const itemsRes = await client.query<{
      part_id: number | null;
      qty: number;
      from_job_card: boolean;
    }>(`SELECT part_id, qty, from_job_card FROM bill_items WHERE bill_id = $1`, [bill.id]);

    for (const it of itemsRes.rows) {
      if (it.part_id && !it.from_job_card) {
        await client.query(
          `UPDATE spare_parts
           SET stock_qty = CASE WHEN is_service THEN stock_qty ELSE stock_qty + $1 END
           WHERE id = $2`,
          [it.qty, it.part_id]
        );
      }
    }

    const updatedRes = await client.query(
      `UPDATE bills
       SET status = 'void', balance_amount = 0, void_reason = $1, voided_by = $2, voided_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [String(reason).trim(), user.name, bill.id]
    );

    await client.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name)
       VALUES ('bill', $1, 'void', $2, $3)`,
      [bill.id, `Voided ${bill.bill_no}: ${String(reason).trim()}`, user.name]
    );

    await client.query("COMMIT");
    return NextResponse.json({ bill: updatedRes.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Void bill error:", err);
    return NextResponse.json({ error: "Failed to void bill" }, { status: 500 });
  } finally {
    client.release();
  }
}
