import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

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

  if (!name) {
    return NextResponse.json({ error: "Mechanic name is required" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO mechanics (name, phone, specialty) VALUES ($1, $2, $3) RETURNING *`,
    [name.trim(), phone || "", specialty || "General Service"]
  );

  return NextResponse.json({ mechanic: created }, { status: 201 });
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
