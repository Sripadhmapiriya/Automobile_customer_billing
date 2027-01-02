import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getPoolInstance, query } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  isValidPhone,
  isValidVehicleNo,
  normalizePhone,
  normalizeVehicleNo,
} from "@/lib/validation";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const status = req.nextUrl.searchParams.get("status") || "all";

  const where = status !== "all" ? `WHERE b.status = $1` : `WHERE b.status != 'held'`;
  const params = status !== "all" ? [status] : [];

  const bills = await query(
    `SELECT b.*,
       COALESCE(
         (SELECT json_agg(bi ORDER BY bi.id ASC) FROM bill_items bi WHERE bi.bill_id = b.id),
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
    paid_amount,
    payment_mode = "cash",
    status = "paid",
    whatsapp_sent = false,
    items = [],
    held_bill_id,
  } = body;

  const isHeld = status === "held";

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Add at least one item to the bill" }, { status: 400 });
  }

  const cleanPhone = customer_phone ? normalizePhone(customer_phone) : "";
  const cleanVeh = vehicle_no ? normalizeVehicleNo(vehicle_no) : "";

  if (!isHeld) {
    if (customer_phone && !isValidPhone(customer_phone)) {
      return NextResponse.json(
        { error: "Mobile number must be exactly 10 digits" },
        { status: 400 }
      );
    }
    if (vehicle_no && !isValidVehicleNo(vehicle_no)) {
      return NextResponse.json(
        { error: "Invalid vehicle number format (e.g. TN09CD4521)" },
        { status: 400 }
      );
    }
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
        from_job_card: Boolean(item.from_job_card),
      };
    }
  );

  const discount = Number(discount_amount || 0);
  if (!isHeld && (discount < 0 || discount > subtotal + gstTotal)) {
    return NextResponse.json(
      { error: "Discount must be between ₹0 and the bill total" },
      { status: 400 }
    );
  }

  const grandTotal = Number((subtotal + gstTotal - Math.max(0, discount)).toFixed(2));
  const paidNum =
    paid_amount !== undefined && paid_amount !== null && paid_amount !== ""
      ? Number(paid_amount)
      : grandTotal;

  if (!isHeld && (paidNum < 0 || paidNum > grandTotal)) {
    return NextResponse.json(
      { error: "Amount received must be between ₹0 and the Grand Total" },
      { status: 400 }
    );
  }

  const balanceNum = Number((grandTotal - paidNum).toFixed(2));
  if (!isHeld && balanceNum > 0 && !isValidPhone(customer_phone || "")) {
    return NextResponse.json(
      { error: "Valid 10-digit customer mobile number is required for Due / Part-Payment bills" },
      { status: 400 }
    );
  }

  const finalStatus = isHeld
    ? "held"
    : balanceNum <= 0
    ? "paid"
    : paidNum > 0
    ? "partial"
    : "due";

  const pool = await getPoolInstance();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Remove old held bill if converting/re-saving
    if (held_bill_id) {
      await client.query(`DELETE FROM bills WHERE id = $1 AND status = 'held'`, [
        Number(held_bill_id),
      ]);
    }

    // Check & deduct stock ONLY on finalized bills for direct counter items (never on held or job-card items)
    if (!isHeld) {
      for (const it of computedItems) {
        if (it.part_id && !it.from_job_card) {
          const partRes = await client.query<{
            stock_qty: number;
            is_service: boolean;
            name: string;
          }>(
            `SELECT stock_qty, is_service, name FROM spare_parts WHERE id = $1 FOR UPDATE`,
            [it.part_id]
          );
          const partRow = partRes.rows[0];
          if (partRow && !partRow.is_service) {
            if (partRow.stock_qty < it.qty) {
              await client.query("ROLLBACK");
              return NextResponse.json(
                {
                  error: `Insufficient stock for ${partRow.name} (only ${partRow.stock_qty} left)`,
                },
                { status: 400 }
              );
            }
            await client.query(
              `UPDATE spare_parts SET stock_qty = stock_qty - $1 WHERE id = $2`,
              [it.qty, it.part_id]
            );
          }
        }
      }
    }

    // Gapless invoice number ONLY for finalized bills; temporary ref for held bills
    let billNo: string;
    if (isHeld) {
      billNo = `HOLD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    } else {
      const seqRes = await client.query<{ next_num: number }>(`
        SELECT COALESCE(MAX(CAST(SPLIT_PART(bill_no, '-', 3) AS INTEGER)), 0) + 1 AS next_num
        FROM bills
        WHERE bill_no ~ '^MK-2027-[0-9]+$'
      `);
      billNo = `MK-2027-${String(seqRes.rows[0]?.next_num || 1).padStart(4, "0")}`;
    }

    const billRes = await client.query(
      `INSERT INTO bills (
         bill_no, job_card_id, customer_name, customer_phone, vehicle_no, vehicle_model,
         is_gst, subtotal, gst_total, discount_amount, grand_total, paid_amount, balance_amount,
         payment_mode, status, whatsapp_sent, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING *`,
      [
        billNo,
        job_card_id ? Number(job_card_id) : null,
        (customer_name || "Walk-in Customer").trim(),
        cleanPhone,
        cleanVeh,
        vehicle_model || "",
        Boolean(is_gst),
        subtotal.toFixed(2),
        gstTotal.toFixed(2),
        Math.max(0, discount).toFixed(2),
        grandTotal.toFixed(2),
        isHeld ? "0.00" : paidNum.toFixed(2),
        isHeld ? "0.00" : balanceNum.toFixed(2),
        payment_mode,
        finalStatus,
        Boolean(whatsapp_sent),
        user.name,
      ]
    );
    const createdBill = billRes.rows[0];

    for (const it of computedItems) {
      let hsn = "8714";
      if (it.part_id) {
        const pRes = await client.query<{ hsn_code: string }>(
          `SELECT hsn_code FROM spare_parts WHERE id = $1`,
          [it.part_id]
        );
        if (pRes.rows[0]?.hsn_code) hsn = pRes.rows[0].hsn_code;
      }
      await client.query(
        `INSERT INTO bill_items (bill_id, part_id, hsn_code, item_name, qty, unit_price, gst_rate, gst_amount, line_total, mechanic_id, mechanic_name, from_job_card)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          createdBill.id,
          it.part_id || null,
          hsn,
          it.item_name,
          it.qty,
          it.unit_price,
          it.gst_rate,
          it.gst_amount,
          it.line_total,
          it.mechanic_id || null,
          it.mechanic_name || "",
          it.from_job_card,
        ]
      );
    }

    if (!isHeld && paidNum > 0) {
      await client.query(
        `INSERT INTO due_payments (bill_id, amount, payment_mode, notes, received_by)
         VALUES ($1, $2, $3, 'Initial bill payment', $4)`,
        [createdBill.id, paidNum.toFixed(2), payment_mode, user.name]
      );
    }

    // Upsert customer if vehicle_no & valid 10-digit phone
    if (!isHeld && cleanVeh && cleanPhone) {
      await client.query(
        `INSERT INTO customers (name, phone, vehicle_no, vehicle_model)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (vehicle_no)
         DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone,
           vehicle_model = COALESCE(NULLIF(EXCLUDED.vehicle_model, ''), customers.vehicle_model)`,
        [(customer_name || "Customer").trim(), cleanPhone, cleanVeh, vehicle_model || ""]
      );
    }

    if (!isHeld && job_card_id) {
      await client.query(
        `UPDATE job_cards SET status = 'delivered', updated_at = NOW() WHERE id = $1`,
        [Number(job_card_id)]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json({ bill: createdBill }, { status: 201 });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Bill create error:", err);
    return NextResponse.json({ error: "Failed to save bill" }, { status: 500 });
  } finally {
    client.release();
  }
}

// Delete a held bill when restored or discarded
export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const heldId = req.nextUrl.searchParams.get("heldId");
  if (!heldId) {
    return NextResponse.json({ error: "heldId is required" }, { status: 400 });
  }

  await query(`DELETE FROM bills WHERE id = $1 AND status = 'held'`, [Number(heldId)]);
  return NextResponse.json({ ok: true });
}
