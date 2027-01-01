import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import {
  isValidPhone,
  isValidVehicleNo,
  normalizePhone,
  normalizeVehicleNo,
} from "@/lib/validation";

const VALID_STATUSES = new Set(["waiting", "in_progress", "ready", "delivered"]);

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

  const mechanics = await query<{ id: number; name: string }>(
    `SELECT id, name FROM mechanics`
  );

  let imported = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNum = i + 2;
    const custName = (r.customer_name || "").trim();
    const phone = r.customer_phone || "";
    const veh = r.vehicle_no || "";
    const complaint = (r.complaint || "").trim();

    if (!custName || !phone || !veh || !complaint) {
      errors.push(`Row ${rowNum}: customer_name, customer_phone, vehicle_no, and complaint are required`);
      continue;
    }
    if (!isValidPhone(phone)) {
      errors.push(`Row ${rowNum} (${custName}): invalid 10-digit phone`);
      continue;
    }
    if (!isValidVehicleNo(veh)) {
      errors.push(`Row ${rowNum} (${custName}): invalid vehicle_no`);
      continue;
    }

    const km = Number(r.km_reading || 0);
    const quote = Number(r.approx_quote || 0);
    if (km < 0 || quote < 0 || Number.isNaN(km) || Number.isNaN(quote)) {
      errors.push(`Row ${rowNum} (${custName}): KM/quote cannot be negative`);
      continue;
    }

    const cleanPhone = normalizePhone(phone);
    const cleanVeh = normalizeVehicleNo(veh);
    const rawStatus = (r.status || "delivered").toLowerCase().replace(/\s+/g, "_");
    const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "delivered";

    const mechMatch = mechanics.find(
      (m) => m.name.toLowerCase() === (r.mechanic_name || "").trim().toLowerCase()
    );

    const customer = await queryOne<{ id: number }>(
      `INSERT INTO customers (name, phone, vehicle_no, vehicle_model)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (vehicle_no)
       DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone,
         vehicle_model = COALESCE(NULLIF(EXCLUDED.vehicle_model, ''), customers.vehicle_model)
       RETURNING id`,
      [custName, cleanPhone, cleanVeh, r.vehicle_model || ""]
    );

    const countRow = await queryOne<{ next_num: number }>(
      `SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM job_cards`
    );
    const jobNo = `MK-JC-${countRow?.next_num || 1001}`;

    const createdAt =
      r.service_date && !Number.isNaN(Date.parse(r.service_date))
        ? new Date(r.service_date).toISOString()
        : null;

    await query(
      `INSERT INTO job_cards (
         job_no, customer_id, customer_name, customer_phone, vehicle_no, vehicle_model,
         km_reading, body_damage, complaint, approx_quote, status, assigned_mechanic_id,
         created_by, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, COALESCE($14::timestamptz, NOW()))`,
      [
        jobNo,
        customer?.id || null,
        custName,
        cleanPhone,
        cleanVeh,
        r.vehicle_model || "",
        km,
        r.body_damage || "",
        complaint,
        quote,
        status,
        mechMatch?.id || null,
        user.name,
        createdAt,
      ]
    );
    imported++;
  }

  return NextResponse.json({ imported, skipped: errors.length, errors });
}
