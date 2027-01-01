import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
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
  const rawQ = req.nextUrl.searchParams.get("q")?.trim() || "";
  const compactQ = rawQ.replace(/[^a-zA-Z0-9]/g, "");

  const params: unknown[] = [];
  let where = "";
  if (rawQ) {
    params.push(`%${rawQ}%`, `%${compactQ || rawQ}%`);
    where = `WHERE c.name ILIKE $1
       OR REPLACE(c.phone, ' ', '') ILIKE $2
       OR REPLACE(c.vehicle_no, ' ', '') ILIKE $2
       OR c.vehicle_model ILIKE $1`;
  }

  const customers = await query(
    `SELECT
       c.*,
       (
         SELECT COUNT(*)::int FROM bills b
         WHERE b.status IN ('paid', 'partial', 'due')
           AND (
             (c.vehicle_no != '' AND REPLACE(UPPER(b.vehicle_no), ' ', '') = REPLACE(UPPER(c.vehicle_no), ' ', ''))
             OR (c.phone != '' AND REPLACE(b.customer_phone, ' ', '') = REPLACE(c.phone, ' ', ''))
           )
       ) AS visits_count,
       (
         SELECT COALESCE(SUM(b.grand_total), 0)::numeric(10,2) FROM bills b
         WHERE b.status IN ('paid', 'partial', 'due')
           AND (
             (c.vehicle_no != '' AND REPLACE(UPPER(b.vehicle_no), ' ', '') = REPLACE(UPPER(c.vehicle_no), ' ', ''))
             OR (c.phone != '' AND REPLACE(b.customer_phone, ' ', '') = REPLACE(c.phone, ' ', ''))
           )
       ) AS total_spent,
       (
         SELECT COALESCE(SUM(b.balance_amount), 0)::numeric(10,2) FROM bills b
         WHERE b.status IN ('partial', 'due')
           AND (
             (c.vehicle_no != '' AND REPLACE(UPPER(b.vehicle_no), ' ', '') = REPLACE(UPPER(c.vehicle_no), ' ', ''))
             OR (c.phone != '' AND REPLACE(b.customer_phone, ' ', '') = REPLACE(c.phone, ' ', ''))
           )
       ) AS due_balance
     FROM customers c
     ${where}
     ORDER BY c.created_at DESC`,
    params
  );

  const dueBills = await query(`
    SELECT id, bill_no, customer_name, customer_phone, vehicle_no, vehicle_model,
           grand_total, paid_amount, balance_amount, status, created_at
    FROM bills
    WHERE status IN ('partial', 'due') AND balance_amount > 0
    ORDER BY created_at DESC
    LIMIT 40
  `);

  const dueReminders = await query(`
    SELECT jc.id, jc.job_no, jc.customer_name, jc.customer_phone, jc.vehicle_no, jc.vehicle_model, jc.next_service_date, jc.next_service_km
    FROM job_cards jc
    WHERE jc.next_service_date IS NOT NULL
      AND jc.next_service_date <= CURRENT_DATE + INTERVAL '14 days'
    ORDER BY jc.next_service_date ASC
    LIMIT 30
  `);

  const history = rawQ
    ? await query(
        `SELECT b.id, b.bill_no, b.customer_name, b.customer_phone, b.vehicle_no, b.vehicle_model,
                b.grand_total, b.paid_amount, b.balance_amount, b.payment_mode, b.status, b.created_at
         FROM bills b
         WHERE b.status != 'held'
           AND (
             REPLACE(UPPER(b.vehicle_no), ' ', '') ILIKE $2
             OR REPLACE(b.customer_phone, ' ', '') ILIKE $2
             OR b.customer_name ILIKE $1
             OR b.bill_no ILIKE $1
           )
         ORDER BY b.created_at DESC
         LIMIT 30`,
        [`%${rawQ}%`, `%${compactQ || rawQ}%`]
      )
    : [];

  return NextResponse.json({ customers, dueBills, dueReminders, history });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id, name, phone, vehicle_no, vehicle_model } = await req.json();
  if (!id || !name || !phone || !vehicle_no) {
    return NextResponse.json({ error: "ID, name, phone, and vehicle number required" }, { status: 400 });
  }
  if (!isValidPhone(phone)) {
    return NextResponse.json({ error: "Mobile number must be exactly 10 digits" }, { status: 400 });
  }
  if (!isValidVehicleNo(vehicle_no)) {
    return NextResponse.json({ error: "Invalid vehicle number format" }, { status: 400 });
  }

  const updated = await queryOne(
    `UPDATE customers SET name = $1, phone = $2, vehicle_no = $3, vehicle_model = $4 WHERE id = $5 RETURNING *`,
    [String(name).trim(), normalizePhone(phone), normalizeVehicleNo(vehicle_no), vehicle_model || "", Number(id)]
  );
  return NextResponse.json({ customer: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Customer ID required" }, { status: 400 });

  await query(`DELETE FROM customers WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
