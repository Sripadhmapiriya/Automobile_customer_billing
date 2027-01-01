import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await ensureDatabase();
  const settings = await queryOne(`SELECT * FROM shop_settings WHERE id = 1`);
  const users =
    user.role === "owner"
      ? await query(`SELECT id, name, email, role, active, created_at FROM users ORDER BY id ASC`)
      : [];

  return NextResponse.json({ settings, users });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user || user.role !== "owner") {
    return NextResponse.json({ error: "Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { shop_name, tagline, address, phone, gstin, invoice_footer, logo_url } = await req.json();

  const updated = await queryOne(
    `UPDATE shop_settings
     SET shop_name = $1, tagline = $2, address = $3, phone = $4, gstin = $5, invoice_footer = $6, logo_url = COALESCE($7, logo_url), updated_at = NOW()
     WHERE id = 1
     RETURNING *`,
    [shop_name, tagline, address, phone, gstin, invoice_footer, logo_url ?? null]
  );

  return NextResponse.json({ settings: updated });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user || user.role !== "owner") {
    return NextResponse.json({ error: "Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { name, email, password, role } = await req.json();
  if (!name || !email || !password) {
    return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, active`,
    [name.trim(), email.trim().toLowerCase(), hashPassword(password), role === "owner" ? "owner" : "staff"]
  );

  return NextResponse.json({ user: created }, { status: 201 });
}
