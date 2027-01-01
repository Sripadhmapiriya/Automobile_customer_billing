import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const range = req.nextUrl.searchParams.get("range") || "days";
  const isOwner = user.role === "owner";

  const todayStats = await queryOne<{
    sales: string;
    bills_count: number;
    avg_bill: string;
    cash_total: string;
    upi_total: string;
    card_total: string;
  }>(`
    SELECT
      COALESCE(SUM(grand_total), 0)::numeric(10,2) AS sales,
      COUNT(*)::int AS bills_count,
      COALESCE(AVG(grand_total), 0)::numeric(10,2) AS avg_bill,
      COALESCE(SUM(CASE WHEN payment_mode = 'cash' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS cash_total,
      COALESCE(SUM(CASE WHEN payment_mode = 'upi' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS upi_total,
      COALESCE(SUM(CASE WHEN payment_mode = 'card' THEN paid_amount ELSE 0 END), 0)::numeric(10,2) AS card_total
    FROM bills
    WHERE status IN ('paid', 'partial', 'due') AND DATE(created_at) = CURRENT_DATE
  `);

  const todayDueCollected = await queryOne<{
    cash: string;
    upi: string;
    card: string;
  }>(`
    SELECT
      COALESCE(SUM(CASE WHEN dp.payment_mode = 'cash' THEN dp.amount ELSE 0 END), 0)::numeric(10,2) AS cash,
      COALESCE(SUM(CASE WHEN dp.payment_mode = 'upi' THEN dp.amount ELSE 0 END), 0)::numeric(10,2) AS upi,
      COALESCE(SUM(CASE WHEN dp.payment_mode = 'card' THEN dp.amount ELSE 0 END), 0)::numeric(10,2) AS card
    FROM due_payments dp
    JOIN bills b ON b.id = dp.bill_id
    WHERE DATE(dp.created_at) = CURRENT_DATE AND DATE(b.created_at) < CURRENT_DATE AND b.status != 'void'
  `);

  const pendingDues = await queryOne<{ total: string; count: number }>(`
    SELECT COALESCE(SUM(balance_amount), 0)::numeric(10,2) AS total, COUNT(*)::int AS count
    FROM bills
    WHERE status IN ('partial', 'due') AND balance_amount > 0
  `);

  const todayExpenses = isOwner
    ? await queryOne<{ total: string }>(`
        SELECT COALESCE(SUM(amount), 0)::numeric(10,2) AS total
        FROM expenses
        WHERE expense_date = CURRENT_DATE
      `)
    : null;

  const todayClosed = isOwner
    ? await queryOne<{ id: number; net_cash: string }>(
        `SELECT id, net_cash FROM day_closings WHERE closing_date = CURRENT_DATE`
      )
    : null;

  const jobCounts = await queryOne<{
    waiting: number;
    in_progress: number;
    ready: number;
    delivered_today: number;
  }>(`
    SELECT
      COUNT(*) FILTER (WHERE status = 'waiting')::int AS waiting,
      COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
      COUNT(*) FILTER (WHERE status = 'ready')::int AS ready,
      COUNT(*) FILTER (WHERE status = 'delivered' AND DATE(updated_at) = CURRENT_DATE)::int AS delivered_today
    FROM job_cards
  `);

  const lowStockParts = await query<{
    id: number;
    name: string;
    category: string;
    stock_qty: number;
    low_stock_threshold: number;
  }>(`
    SELECT id, name, category, stock_qty, low_stock_threshold
    FROM spare_parts
    WHERE is_service = FALSE AND stock_qty <= low_stock_threshold
    ORDER BY stock_qty ASC
    LIMIT 10
  `);

  const dueCount = await queryOne<{ cnt: number }>(`
    SELECT COUNT(*)::int AS cnt
    FROM job_cards
    WHERE next_service_date IS NOT NULL
      AND next_service_date <= CURRENT_DATE + INTERVAL '7 days'
  `);

  const topParts = await query<{
    item_name: string;
    total_qty: number;
    total_amount: string;
  }>(`
    SELECT
      bi.item_name,
      SUM(bi.qty)::int AS total_qty,
      SUM(bi.line_total)::numeric(10,2) AS total_amount
    FROM bill_items bi
    JOIN bills b ON b.id = bi.bill_id
    WHERE b.status IN ('paid', 'partial', 'due')
      AND b.created_at >= NOW() - INTERVAL '7 days'
    GROUP BY bi.item_name
    ORDER BY total_qty DESC, total_amount DESC
    LIMIT 4
  `);

  let chartRows: { label: string; total: number }[] = [];
  if (range === "weeks") {
    const rows = await query<{ label: string; total: string }>(`
      SELECT
        TO_CHAR(DATE_TRUNC('week', d), 'DD Mon') AS label,
        COALESCE(SUM(b.grand_total), 0)::numeric(10,2) AS total
      FROM generate_series(
        DATE_TRUNC('week', CURRENT_DATE) - INTERVAL '7 weeks',
        DATE_TRUNC('week', CURRENT_DATE),
        INTERVAL '1 week'
      ) d
      LEFT JOIN bills b
        ON DATE_TRUNC('week', b.created_at) = d AND b.status IN ('paid', 'partial', 'due')
      GROUP BY d
      ORDER BY d ASC
    `);
    chartRows = rows.map((r) => ({ label: r.label, total: Number(r.total) }));
  } else if (range === "months") {
    const rows = await query<{ label: string; total: string }>(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', d), 'Mon') AS label,
        COALESCE(SUM(b.grand_total), 0)::numeric(10,2) AS total
      FROM generate_series(
        DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
        DATE_TRUNC('month', CURRENT_DATE),
        INTERVAL '1 month'
      ) d
      LEFT JOIN bills b
        ON DATE_TRUNC('month', b.created_at) = d AND b.status IN ('paid', 'partial', 'due')
      GROUP BY d
      ORDER BY d ASC
    `);
    chartRows = rows.map((r) => ({ label: r.label, total: Number(r.total) }));
  } else {
    const rows = await query<{ label: string; total: string }>(`
      SELECT
        CASE WHEN d::date = CURRENT_DATE THEN 'Today' ELSE TO_CHAR(d, 'DD') END AS label,
        COALESCE(SUM(b.grand_total), 0)::numeric(10,2) AS total
      FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') d
      LEFT JOIN bills b
        ON DATE(b.created_at) = d::date AND b.status IN ('paid', 'partial', 'due')
      GROUP BY d
      ORDER BY d ASC
    `);
    chartRows = rows.map((r) => ({ label: r.label, total: Number(r.total) }));
  }

  return NextResponse.json({
    role: user.role,
    today: {
      sales: Number(todayStats?.sales || 0),
      billsCount: todayStats?.bills_count || 0,
      avgBill: Number(todayStats?.avg_bill || 0),
      cash: Number(todayStats?.cash_total || 0) + Number(todayDueCollected?.cash || 0),
      upi: Number(todayStats?.upi_total || 0) + Number(todayDueCollected?.upi || 0),
      card: Number(todayStats?.card_total || 0) + Number(todayDueCollected?.card || 0),
      expenses: isOwner ? Number(todayExpenses?.total || 0) : null,
      closed: isOwner ? Boolean(todayClosed) : false,
    },
    pendingDues: {
      total: Number(pendingDues?.total || 0),
      count: pendingDues?.count || 0,
    },
    jobs: jobCounts || { waiting: 0, in_progress: 0, ready: 0, delivered_today: 0 },
    lowStockParts,
    dueServiceCount: dueCount?.cnt || 0,
    topParts: topParts.map((p) => ({
      name: p.item_name,
      qty: p.total_qty,
      amount: Number(p.total_amount),
    })),
    chart: chartRows,
  });
}
