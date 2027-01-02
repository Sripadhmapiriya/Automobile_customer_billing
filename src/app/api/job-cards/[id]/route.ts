import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

const STATUS_ORDER: Record<string, number> = {
  waiting: 0,
  in_progress: 1,
  ready: 2,
  delivered: 3,
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id } = await params;
  const body = await req.json();

  const existing = await queryOne<{ status: string }>(
    `SELECT status FROM job_cards WHERE id = $1`,
    [Number(id)]
  );
  if (!existing) {
    return NextResponse.json({ error: "Job card not found" }, { status: 404 });
  }

  if (body.status) {
    const curRank = STATUS_ORDER[existing.status] ?? 0;
    const nextRank = STATUS_ORDER[body.status] ?? 0;
    if (nextRank < curRank) {
      return NextResponse.json(
        { error: `Job status cannot move backwards (${existing.status} → ${body.status})` },
        { status: 400 }
      );
    }
  }

  const updated = await queryOne(
    `UPDATE job_cards
     SET
       status = COALESCE($1, status),
       assigned_mechanic_id = COALESCE($2, assigned_mechanic_id),
       approx_quote = COALESCE($3, approx_quote),
       delivery_signature = COALESCE($4, delivery_signature),
       damage_photos = COALESCE($5::jsonb, damage_photos),
       updated_at = NOW()
     WHERE id = $6
     RETURNING *`,
    [
      body.status ?? null,
      body.assigned_mechanic_id !== undefined ? body.assigned_mechanic_id : null,
      body.approx_quote !== undefined ? Number(body.approx_quote) : null,
      body.delivery_signature !== undefined ? body.delivery_signature : null,
      body.damage_photos !== undefined ? JSON.stringify(body.damage_photos.slice(0, 4)) : null,
      Number(id),
    ]
  );

  return NextResponse.json({ job: updated });
}

// Issue a spare part or labour item to a Job Card, tracking which Mechanic requested it
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id } = await params;
  const { part_id, qty, mechanic_id, notes } = await req.json();

  const jobRow = await queryOne<{ status: string }>(
    `SELECT status FROM job_cards WHERE id = $1`,
    [Number(id)]
  );
  if (!jobRow) {
    return NextResponse.json({ error: "Job card not found" }, { status: 404 });
  }
  if (jobRow.status === "delivered") {
    return NextResponse.json(
      { error: "Cannot issue parts to a delivered job card" },
      { status: 400 }
    );
  }

  if (!part_id || !qty || Number(qty) <= 0) {
    return NextResponse.json({ error: "Part and valid quantity are required" }, { status: 400 });
  }

  const part = await queryOne<{
    id: number;
    name: string;
    sell_price: string;
    gst_rate: string;
    stock_qty: number;
    is_service: boolean;
  }>(`SELECT * FROM spare_parts WHERE id = $1`, [Number(part_id)]);

  if (!part) {
    return NextResponse.json({ error: "Spare part not found" }, { status: 404 });
  }

  if (!part.is_service && part.stock_qty < Number(qty)) {
    return NextResponse.json(
      { error: `Only ${part.stock_qty} units available in stock` },
      { status: 400 }
    );
  }

  let mechanicName = "General";
  if (mechanic_id) {
    const mech = await queryOne<{ name: string }>(
      `SELECT name FROM mechanics WHERE id = $1`,
      [Number(mechanic_id)]
    );
    if (mech) mechanicName = mech.name;
  }

  if (!part.is_service) {
    await query(
      `UPDATE spare_parts SET stock_qty = GREATEST(0, stock_qty - $1) WHERE id = $2`,
      [Number(qty), part.id]
    );
  }

  const inserted = await queryOne(
    `INSERT INTO job_card_parts (job_card_id, part_id, part_name, qty, unit_price, gst_rate, mechanic_id, mechanic_name, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      Number(id),
      part.id,
      part.name,
      Number(qty),
      Number(part.sell_price),
      Number(part.gst_rate),
      mechanic_id ? Number(mechanic_id) : null,
      mechanicName,
      notes || "",
    ]
  );

  // Move job card to in_progress if it was waiting
  await query(
    `UPDATE job_cards SET status = CASE WHEN status = 'waiting' THEN 'in_progress' ELSE status END, updated_at = NOW() WHERE id = $1`,
    [Number(id)]
  );

  return NextResponse.json({ item: inserted }, { status: 201 });
}
