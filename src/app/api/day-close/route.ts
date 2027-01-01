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
  const closings = await query(`SELECT * FROM day_closings ORDER BY closing_date DESC LIMIT 30`);
  return NextResponse.json({ closings });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { notes } = await req.json().catch(() => ({ notes: "" }));

  const totals = await queryOne<{
    cash: string;
    upi: string;
    card: string;
    cnt: number;
  }>(`
    SELECT
      COALESCE(SUM(CASE WHEN payment_mode = 'cash' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS cash,
      COALESCE(SUM(CASE WHEN payment_mode = 'upi' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS upi,
      COALESCE(SUM(CASE WHEN payment_mode = 'card' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS card,
      COUNT(*)::int AS cnt
    FROM bills
    WHERE status IN ('paid', 'partial', 'due') AND DATE(created_at) = CURRENT_DATE
  `);

  const exp = await queryOne<{ total: string }>(`
    SELECT COALESCE(SUM(amount), 0)::numeric(10,2) AS total
    FROM expenses
    WHERE expense_date = CURRENT_DATE
  `);

  const cash = Number(totals?.cash || 0);
  const upi = Number(totals?.upi || 0);
  const card = Number(totals?.card || 0);
  const expensesTotal = Number(exp?.total || 0);
  const netCash = cash - expensesTotal;

  const closing = await queryOne(
    `INSERT INTO day_closings (closing_date, cash_total, upi_total, card_total, expenses_total, net_cash, bills_count, notes, closed_by)
     VALUES (CURRENT_DATE, $1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (closing_date)
     DO UPDATE SET
       cash_total = EXCLUDED.cash_total,
       upi_total = EXCLUDED.upi_total,
       card_total = EXCLUDED.card_total,
       expenses_total = EXCLUDED.expenses_total,
       net_cash = EXCLUDED.net_cash,
       bills_count = EXCLUDED.bills_count,
       notes = EXCLUDED.notes,
       closed_by = EXCLUDED.closed_by
     RETURNING *`,
    [cash, upi, card, expensesTotal, netCash, totals?.cnt || 0, notes || "", user.name]
  );

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('day_close', $1, 'close', $2, $3)`,
    [closing?.id || null, `Net cash: ₹${netCash}`, user.name]
  );

  return NextResponse.json({ closing }, { status: 201 });
}
