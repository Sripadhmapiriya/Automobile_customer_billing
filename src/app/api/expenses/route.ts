import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const expenses = await query(
    `SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC LIMIT 60`
  );
  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { title, category, amount, notes, expense_date } = await req.json();

  if (!title || !String(title).trim() || !amount || Number(amount) <= 0) {
    return NextResponse.json({ error: "Title and positive amount are required" }, { status: 400 });
  }

  const created = await queryOne<{ id: number }>(
    `INSERT INTO expenses (title, category, amount, notes, expense_date, created_by)
     VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6)
     RETURNING *`,
    [String(title).trim(), category || "Petty Cash", Number(amount), notes || "", expense_date || null, user.name]
  );

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('expense', $1, 'create', $2, $3)`,
    [created?.id || null, `${title}: ₹${amount}`, user.name]
  );

  return NextResponse.json({ expense: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { id, title, category, amount, notes } = await req.json();
  if (!id || !title || !amount || Number(amount) <= 0) {
    return NextResponse.json({ error: "Valid ID, title, and positive amount required" }, { status: 400 });
  }

  const updated = await queryOne(
    `UPDATE expenses SET title = $1, category = $2, amount = $3, notes = $4 WHERE id = $5 RETURNING *`,
    [String(title).trim(), category || "Petty Cash", Number(amount), notes || "", Number(id)]
  );
  if (!updated) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('expense', $1, 'edit', $2, $3)`,
    [Number(id), `Updated to ${title}: ₹${amount}`, user.name]
  );

  return NextResponse.json({ expense: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Expense ID required" }, { status: 400 });

  const deleted = await queryOne<{ title: string; amount: string }>(
    `DELETE FROM expenses WHERE id = $1 RETURNING title, amount`,
    [Number(id)]
  );
  if (!deleted) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('expense', $1, 'delete', $2, $3)`,
    [Number(id), `Deleted ${deleted.title}: ₹${deleted.amount}`, user.name]
  );

  return NextResponse.json({ ok: true });
}
