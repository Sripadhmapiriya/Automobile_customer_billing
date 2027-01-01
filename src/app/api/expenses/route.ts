import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const expenses = await query(
    `SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC LIMIT 60`
  );
  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { title, category, amount, notes, expense_date } = await req.json();

  if (!title || !amount || Number(amount) <= 0) {
    return NextResponse.json({ error: "Title and valid amount are required" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO expenses (title, category, amount, notes, expense_date, created_by)
     VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6)
     RETURNING *`,
    [title.trim(), category || "Petty Cash", Number(amount), notes || "", expense_date || null, user.name]
  );

  return NextResponse.json({ expense: created }, { status: 201 });
}
