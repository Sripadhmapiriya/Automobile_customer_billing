import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const mechanicId = req.nextUrl.searchParams.get("mechanicId");

  const mechanics = await query(`
    SELECT
      m.*,
      (SELECT COUNT(*)::int FROM job_cards jc WHERE jc.assigned_mechanic_id = m.id) AS jobs_count,
      (SELECT COALESCE(SUM(jcp.qty), 0)::int FROM job_card_parts jcp WHERE jcp.mechanic_id = m.id) AS parts_issued_count
    FROM mechanics m
    ORDER BY m.active DESC, m.name ASC
  `);

  const logsParams: unknown[] = [];
  let logsWhere = "";
  if (mechanicId && mechanicId !== "all") {
    logsParams.push(Number(mechanicId));
    logsWhere = `WHERE jcp.mechanic_id = $1`;
  }

  const partsLog = await query(
    `SELECT
       jcp.id,
       jcp.part_name,
       jcp.qty,
       jcp.unit_price,
       jcp.mechanic_id,
       jcp.mechanic_name,
       jcp.notes,
       jcp.created_at,
       jc.job_no,
       jc.vehicle_no,
       jc.customer_name
     FROM job_card_parts jcp
     JOIN job_cards jc ON jc.id = jcp.job_card_id
     ${logsWhere}
     ORDER BY jcp.created_at DESC
     LIMIT 100`,
    logsParams
  );

  return NextResponse.json({ mechanics, partsLog });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { name, phone, specialty } = await req.json();

  if (!name || !String(name).trim()) {
    return NextResponse.json({ error: "Mechanic name is required" }, { status: 400 });
  }
  if (phone && !isValidPhone(phone)) {
    return NextResponse.json({ error: "Phone number must be exactly 10 digits" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO mechanics (name, phone, specialty) VALUES ($1, $2, $3) RETURNING *`,
    [String(name).trim(), phone ? normalizePhone(phone) : "", specialty || "General Service"]
  );

  return NextResponse.json({ mechanic: created }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id, name, phone, specialty, active } = await req.json();
  if (!id || !name || !String(name).trim()) {
    return NextResponse.json({ error: "Mechanic ID and name are required" }, { status: 400 });
  }
  if (phone && !isValidPhone(phone)) {
    return NextResponse.json({ error: "Phone number must be exactly 10 digits" }, { status: 400 });
  }

  const updated = await queryOne(
    `UPDATE mechanics
     SET name = $1, phone = $2, specialty = $3, active = COALESCE($4, active)
     WHERE id = $5
     RETURNING *`,
    [
      String(name).trim(),
      phone ? normalizePhone(phone) : "",
      specialty || "General Service",
      active !== undefined ? Boolean(active) : null,
      Number(id),
    ]
  );

  return NextResponse.json({ mechanic: updated });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id, active } = await req.json();
  const updated = await queryOne(
    `UPDATE mechanics SET active = $1 WHERE id = $2 RETURNING *`,
    [Boolean(active), Number(id)]
  );
  return NextResponse.json({ mechanic: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Mechanic ID required" }, { status: 400 });

  await query(`DELETE FROM mechanics WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
