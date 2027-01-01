import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";

  const params: unknown[] = [];
  let where = "";
  if (q) {
    params.push(`%${q}%`);
    where = `WHERE c.name ILIKE $1 OR c.phone ILIKE $1 OR c.vehicle_no ILIKE $1 OR c.vehicle_model ILIKE $1`;
  }

  const customers = await query(
    `SELECT
       c.*,
       (SELECT COUNT(*)::int FROM job_cards jc WHERE jc.vehicle_no = c.vehicle_no) AS visits_count,
       (SELECT COALESCE(SUM(b.grand_total), 0)::numeric(10,2) FROM bills b WHERE b.vehicle_no = c.vehicle_no AND b.status = 'paid') AS total_spent,
       (SELECT MAX(jc.created_at) FROM job_cards jc WHERE jc.vehicle_no = c.vehicle_no) AS last_visit
     FROM customers c
     ${where}
     ORDER BY c.created_at DESC`,
    params
  );

  const dueReminders = await query(`
    SELECT jc.id, jc.job_no, jc.customer_name, jc.customer_phone, jc.vehicle_no, jc.vehicle_model, jc.next_service_date, jc.next_service_km
    FROM job_cards jc
    WHERE jc.next_service_date IS NOT NULL
      AND jc.next_service_date <= CURRENT_DATE + INTERVAL '14 days'
    ORDER BY jc.next_service_date ASC
    LIMIT 30
  `);

  const history = q
    ? await query(
        `SELECT b.id, b.bill_no, b.customer_name, b.customer_phone, b.vehicle_no, b.vehicle_model, b.grand_total, b.payment_mode, b.created_at
         FROM bills b
         WHERE b.status = 'paid' AND (b.vehicle_no ILIKE $1 OR b.customer_phone ILIKE $1 OR b.customer_name ILIKE $1)
         ORDER BY b.created_at DESC
         LIMIT 30`,
        [`%${q}%`]
      )
    : [];

  return NextResponse.json({ customers, dueReminders, history });
}
