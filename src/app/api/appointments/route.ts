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
  const date = req.nextUrl.searchParams.get("date");

  const appointments = date
    ? await query(
        `SELECT * FROM appointments WHERE appointment_date = $1::date ORDER BY time_slot ASC, created_at ASC`,
        [date]
      )
    : await query(
        `SELECT * FROM appointments WHERE appointment_date >= CURRENT_DATE ORDER BY appointment_date ASC, time_slot ASC LIMIT 60`
      );

  return NextResponse.json({ appointments });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const {
    customer_name,
    customer_phone,
    vehicle_no,
    vehicle_model,
    appointment_date,
    time_slot,
    service_type,
    notes,
  } = await req.json();

  if (!customer_name || !customer_phone || !vehicle_no || !appointment_date) {
    return NextResponse.json(
      { error: "Customer name, phone, vehicle number, and date are required" },
      { status: 400 }
    );
  }
  if (!isValidPhone(customer_phone)) {
    return NextResponse.json({ error: "Mobile number must be 10 digits" }, { status: 400 });
  }
  if (!isValidVehicleNo(vehicle_no)) {
    return NextResponse.json({ error: "Invalid vehicle number format" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO appointments (
       customer_name, customer_phone, vehicle_no, vehicle_model,
       appointment_date, time_slot, service_type, notes, created_by
     )
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9)
     RETURNING *`,
    [
      String(customer_name).trim(),
      normalizePhone(customer_phone),
      normalizeVehicleNo(vehicle_no),
      vehicle_model || "",
      appointment_date,
      time_slot || "10:00 AM",
      service_type || "General Service",
      notes || "",
      user.name,
    ]
  );

  return NextResponse.json({ appointment: created }, { status: 201 });
}

// Check-in (creates a Job Card) or cancel appointment
export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id, action } = await req.json();
  if (!id) return NextResponse.json({ error: "Appointment ID required" }, { status: 400 });

  const appt = await queryOne<{
    id: number;
    customer_name: string;
    customer_phone: string;
    vehicle_no: string;
    vehicle_model: string;
    service_type: string;
    notes: string;
    status: string;
  }>(`SELECT * FROM appointments WHERE id = $1`, [Number(id)]);

  if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });

  if (action === "cancel") {
    const updated = await queryOne(
      `UPDATE appointments SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [appt.id]
    );
    return NextResponse.json({ appointment: updated });
  }

  if (action === "check_in") {
    if (appt.status === "checked_in") {
      return NextResponse.json({ error: "Already checked in" }, { status: 400 });
    }

    const cust = await queryOne<{ id: number }>(
      `INSERT INTO customers (name, phone, vehicle_no, vehicle_model)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (vehicle_no)
       DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone
       RETURNING id`,
      [appt.customer_name, appt.customer_phone, appt.vehicle_no, appt.vehicle_model]
    );

    const countRow = await queryOne<{ next_num: number }>(
      `SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM job_cards`
    );
    const jobNo = `MK-JC-${countRow?.next_num || 1001}`;

    const jc = await queryOne<{ id: number; job_no: string }>(
      `INSERT INTO job_cards (
         job_no, customer_id, customer_name, customer_phone, vehicle_no, vehicle_model,
         complaint, status, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'waiting', $8)
       RETURNING *`,
      [
        jobNo,
        cust?.id || null,
        appt.customer_name,
        appt.customer_phone,
        appt.vehicle_no,
        appt.vehicle_model,
        `${appt.service_type}${appt.notes ? ` · ${appt.notes}` : ""}`,
        user.name,
      ]
    );

    const updated = await queryOne(
      `UPDATE appointments SET status = 'checked_in', job_card_id = $1 WHERE id = $2 RETURNING *`,
      [jc?.id || null, appt.id]
    );

    return NextResponse.json({ appointment: updated, job: jc });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
