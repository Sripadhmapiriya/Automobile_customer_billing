import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const type = req.nextUrl.searchParams.get("type") || "bills";

  if (type === "expenses" && user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  let csv = "";
  let filename = `motokraft-${type}.csv`;

  if (type === "parts") {
    const rows = await query(
      `SELECT sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service
       FROM spare_parts ORDER BY is_service ASC, name ASC`
    );
    csv = toCsv(
      ["SKU", "Name", "Category", "Buy Price", "Sell Price", "GST %", "Stock Qty", "Low Stock Alert", "Is Service"],
      rows.map((r) => [
        r.sku,
        r.name,
        r.category,
        r.buy_price,
        r.sell_price,
        r.gst_rate,
        r.stock_qty,
        r.low_stock_threshold,
        r.is_service ? "Yes" : "No",
      ])
    );
  } else if (type === "jobs") {
    const rows = await query(`
      SELECT jc.job_no, jc.created_at, jc.customer_name, jc.customer_phone, jc.vehicle_no,
             jc.vehicle_model, jc.km_reading, jc.complaint, jc.approx_quote, jc.status, m.name AS mechanic_name
      FROM job_cards jc
      LEFT JOIN mechanics m ON m.id = jc.assigned_mechanic_id
      ORDER BY jc.created_at DESC
    `);
    csv = toCsv(
      ["Job No", "Date", "Customer", "Phone", "Vehicle No", "Model", "KM", "Complaint", "Approx Quote", "Status", "Mechanic"],
      rows.map((r) => [
        r.job_no,
        new Date(r.created_at).toISOString().slice(0, 10),
        r.customer_name,
        r.customer_phone,
        r.vehicle_no,
        r.vehicle_model,
        r.km_reading,
        r.complaint,
        r.approx_quote,
        r.status,
        r.mechanic_name || "",
      ])
    );
  } else if (type === "expenses") {
    const rows = await query(
      `SELECT expense_date, title, category, amount, notes, created_by FROM expenses ORDER BY expense_date DESC`
    );
    csv = toCsv(
      ["Date", "Title", "Category", "Amount", "Notes", "Created By"],
      rows.map((r) => [
        new Date(r.expense_date).toISOString().slice(0, 10),
        r.title,
        r.category,
        r.amount,
        r.notes,
        r.created_by,
      ])
    );
  } else {
    const rows = await query(`
      SELECT bill_no, created_at, customer_name, customer_phone, vehicle_no,
             is_gst, subtotal, gst_total, discount_amount, grand_total, paid_amount, balance_amount, payment_mode, status
      FROM bills
      WHERE status != 'held'
      ORDER BY created_at DESC
    `);
    csv = toCsv(
      ["Bill No", "Date", "Customer", "Phone", "Vehicle No", "GST Bill", "Subtotal", "GST Total", "Discount", "Grand Total", "Paid", "Balance Due", "Mode", "Status"],
      rows.map((r) => [
        r.bill_no,
        new Date(r.created_at).toISOString().slice(0, 10),
        r.customer_name,
        r.customer_phone,
        r.vehicle_no,
        r.is_gst ? "Yes" : "No",
        r.subtotal,
        r.gst_total,
        r.discount_amount,
        r.grand_total,
        r.paid_amount,
        r.balance_amount,
        r.payment_mode,
        r.status,
      ])
    );
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
