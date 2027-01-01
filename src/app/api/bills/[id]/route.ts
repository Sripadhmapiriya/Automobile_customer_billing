import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const { id } = await params;

  const bill = await queryOne(`SELECT * FROM bills WHERE id = $1`, [Number(id)]);
  if (!bill) {
    return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  }

  const items = await query(`SELECT * FROM bill_items WHERE bill_id = $1 ORDER BY id ASC`, [
    Number(id),
  ]);
  const settings = await queryOne(`SELECT * FROM shop_settings WHERE id = 1`);

  return NextResponse.json({ bill, items, settings });
}
