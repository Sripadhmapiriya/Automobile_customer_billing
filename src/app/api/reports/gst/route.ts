import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const month = req.nextUrl.searchParams.get("month") || new Date().toISOString().slice(0, 7);
  const format = req.nextUrl.searchParams.get("format") || "json";

  const gstr3b = await queryOne<{
    bills_count: number;
    taxable_value: string;
    total_gst: string;
    non_gst_sales: string;
    grand_total: string;
  }>(
    `SELECT
       COUNT(*)::int AS bills_count,
       COALESCE(SUM(CASE WHEN is_gst THEN subtotal ELSE 0 END), 0)::numeric(10,2) AS taxable_value,
       COALESCE(SUM(CASE WHEN is_gst THEN gst_total ELSE 0 END), 0)::numeric(10,2) AS total_gst,
       COALESCE(SUM(CASE WHEN NOT is_gst THEN grand_total ELSE 0 END), 0)::numeric(10,2) AS non_gst_sales,
       COALESCE(SUM(grand_total), 0)::numeric(10,2) AS grand_total
     FROM bills
     WHERE status IN ('paid', 'partial', 'due')
       AND TO_CHAR(created_at, 'YYYY-MM') = $1`,
    [month]
  );

  const hsnSummary = await query<{
    hsn_code: string;
    gst_rate: string;
    total_qty: number;
    taxable_value: string;
    total_tax: string;
    invoice_value: string;
  }>(
    `SELECT
       COALESCE(NULLIF(bi.hsn_code, ''), p.hsn_code, '8714') AS hsn_code,
       bi.gst_rate::numeric(5,2) AS gst_rate,
       SUM(bi.qty)::int AS total_qty,
       SUM(bi.qty * bi.unit_price)::numeric(10,2) AS taxable_value,
       SUM(bi.gst_amount)::numeric(10,2) AS total_tax,
       SUM(bi.line_total)::numeric(10,2) AS invoice_value
     FROM bill_items bi
     JOIN bills b ON b.id = bi.bill_id
     LEFT JOIN spare_parts p ON p.id = bi.part_id
     WHERE b.status IN ('paid', 'partial', 'due')
       AND b.is_gst = TRUE
       AND TO_CHAR(b.created_at, 'YYYY-MM') = $1
     GROUP BY COALESCE(NULLIF(bi.hsn_code, ''), p.hsn_code, '8714'), bi.gst_rate
     ORDER BY hsn_code ASC, gst_rate ASC`,
    [month]
  );

  if (format === "csv") {
    const csv = toCsv(
      ["Month", "HSN Code", "GST Rate %", "Total Qty", "Taxable Value", "CGST", "SGST", "Total Tax", "Invoice Value"],
      hsnSummary.map((r) => {
        const halfTax = (Number(r.total_tax) / 2).toFixed(2);
        return [
          month,
          r.hsn_code,
          r.gst_rate,
          r.total_qty,
          r.taxable_value,
          halfTax,
          halfTax,
          r.total_tax,
          r.invoice_value,
        ];
      })
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="motokraft-gstr1-hsn-${month}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const totalGst = Number(gstr3b?.total_gst || 0);
  return NextResponse.json({
    month,
    gstr3b: {
      billsCount: gstr3b?.bills_count || 0,
      taxableValue: Number(gstr3b?.taxable_value || 0),
      cgst: Number((totalGst / 2).toFixed(2)),
      sgst: Number((totalGst / 2).toFixed(2)),
      totalGst,
      nonGstSales: Number(gstr3b?.non_gst_sales || 0),
      grandTotal: Number(gstr3b?.grand_total || 0),
    },
    hsnSummary: hsnSummary.map((r) => ({
      hsn_code: r.hsn_code,
      gst_rate: Number(r.gst_rate),
      total_qty: r.total_qty,
      taxable_value: Number(r.taxable_value),
      cgst: Number((Number(r.total_tax) / 2).toFixed(2)),
      sgst: Number((Number(r.total_tax) / 2).toFixed(2)),
      total_tax: Number(r.total_tax),
      invoice_value: Number(r.invoice_value),
    })),
  });
}
