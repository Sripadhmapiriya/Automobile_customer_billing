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
  const status = req.nextUrl.searchParams.get("status") || "all";
  const search = req.nextUrl.searchParams.get("q")?.trim() || "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`jc.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(jc.job_no ILIKE $${params.length} OR jc.customer_name ILIKE $${params.length} OR jc.customer_phone ILIKE $${params.length} OR jc.vehicle_no ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const jobs = await query(
    `SELECT
       jc.*,
       m.name AS mechanic_name,
       COALESCE(
         (SELECT json_agg(jcp ORDER BY jcp.created_at ASC)
          FROM job_card_parts jcp
          WHERE jcp.job_card_id = jc.id),
         '[]'::json
       ) AS parts
     FROM job_cards jc
     LEFT JOIN mechanics m ON m.id = jc.assigned_mechanic_id
     ${whereClause}
     ORDER BY jc.created_at DESC`,
    params
  );

  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const body = await req.json();

  const {
    customer_name,
    customer_phone,
    vehicle_no,
    vehicle_model,
    km_reading,
    fuel_level,
    intake_checklist,
    damage_photos,
    intake_signature,
    body_damage,
    complaint,
    approx_quote,
    assigned_mechanic_id,
    next_service_days,
  } = body;

  if (!customer_name || !customer_phone || !vehicle_no || !complaint) {
    return NextResponse.json(
      { error: "Customer name, phone, vehicle number, and complaint are required" },
      { status: 400 }
    );
  }

  if (!isValidPhone(customer_phone)) {
    return NextResponse.json(
      { error: "Mobile number must be exactly 10 digits" },
      { status: 400 }
    );
  }

  if (!isValidVehicleNo(vehicle_no)) {
    return NextResponse.json(
      { error: "Invalid vehicle number format (e.g. TN09CD4521)" },
      { status: 400 }
    );
  }

  const km = Number(km_reading || 0);
  const quote = Number(approx_quote || 0);
  if (km < 0 || quote < 0) {
    return NextResponse.json(
      { error: "KM reading and approximate quote cannot be negative" },
      { status: 400 }
    );
  }

  const cleanPhone = normalizePhone(customer_phone);
  const cleanVehicle = normalizeVehicleNo(vehicle_no);

  const customer = await queryOne<{ id: number }>(
    `INSERT INTO customers (name, phone, vehicle_no, vehicle_model)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (vehicle_no)
     DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone,
       vehicle_model = COALESCE(NULLIF(EXCLUDED.vehicle_model, ''), customers.vehicle_model)
     RETURNING id`,
    [String(customer_name).trim(), cleanPhone, cleanVehicle, vehicle_model || ""]
  );

  const countRow = await queryOne<{ next_num: number }>(
    `SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM job_cards`
  );
  const jobNo = `MK-JC-${countRow?.next_num || 1001}`;

  const days = Number(next_service_days || 90);

  const created = await queryOne(
    `INSERT INTO job_cards (
       job_no, customer_id, customer_name, customer_phone, vehicle_no, vehicle_model,
       km_reading, fuel_level, intake_checklist, damage_photos, intake_signature,
       body_damage, complaint, approx_quote, status, assigned_mechanic_id,
       next_service_date, next_service_km, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, $14, 'waiting', $15, CURRENT_DATE + ($16 || ' days')::interval, $17, $18)
     RETURNING *`,
    [
      jobNo,
      customer?.id || null,
      String(customer_name).trim(),
      cleanPhone,
      cleanVehicle,
      vehicle_model || "",
      km,
      fuel_level || "Half",
      JSON.stringify(intake_checklist || {}),
      JSON.stringify(Array.isArray(damage_photos) ? damage_photos.slice(0, 4) : []),
      intake_signature || "",
      body_damage || "",
      String(complaint).trim(),
      quote,
      assigned_mechanic_id ? Number(assigned_mechanic_id) : null,
      days,
      km > 0 ? km + 3000 : 0,
      user.name,
    ]
  );

  return NextResponse.json({ job: created }, { status: 201 });
}
