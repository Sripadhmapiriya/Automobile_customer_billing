import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, query, queryOne } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const settings = await queryOne(`SELECT * FROM shop_settings WHERE id = 1`);
  const users = await query(
    `SELECT id, name, email, role, active, created_at FROM users ORDER BY id ASC`
  );
  const auditLogs = await query(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40`
  );

  return NextResponse.json({ settings, users, auditLogs });
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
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

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('settings', 1, 'update', $1, $2)`,
    [`Updated shop profile (${shop_name})`, user.name]
  );

  return NextResponse.json({ settings: updated });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { name, email, password, role } = await req.json();
  if (!name || !email || !password || String(password).length < 6) {
    return NextResponse.json(
      { error: "Name, valid email, and password (min 6 chars) are required" },
      { status: 400 }
    );
  }

  const created = await queryOne<{ id: number }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, active`,
    [
      String(name).trim(),
      String(email).trim().toLowerCase(),
      hashPassword(String(password)),
      role === "owner" ? "owner" : "staff",
    ]
  );

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('user', $1, 'create', $2, $3)`,
    [created?.id || null, `Created ${role} user ${email}`, user.name]
  );

  return NextResponse.json({ user: created }, { status: 201 });
}

// Update user role or active status
export async function PUT(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const { id, role, active } = await req.json();
  if (!id) return NextResponse.json({ error: "User ID required" }, { status: 400 });
  if (Number(id) === user.id && (active === false || (role && role !== "owner"))) {
    return NextResponse.json({ error: "You cannot disable or demote your own account" }, { status: 400 });
  }

  const updated = await queryOne(
    `UPDATE users
     SET role = COALESCE($1, role), active = COALESCE($2, active)
     WHERE id = $3
     RETURNING id, name, email, role, active`,
    [role ? (role === "owner" ? "owner" : "staff") : null, active !== undefined ? Boolean(active) : null, Number(id)]
  );

  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('user', $1, 'update', $2, $3)`,
    [Number(id), `Updated role=${role ?? "unchanged"}, active=${active ?? "unchanged"}`, user.name]
  );

  return NextResponse.json({ user: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "Not permitted: Owner access required" }, { status: 403 });
  }

  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("userId");
  if (!id) return NextResponse.json({ error: "User ID required" }, { status: 400 });
  if (Number(id) === user.id) {
    return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
  }

  await query(`DELETE FROM users WHERE id = $1`, [Number(id)]);
  await query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name) VALUES ('user', $1, 'delete', $2, $3)`,
    [Number(id), `Deleted user #${id}`, user.name]
  );

  return NextResponse.json({ ok: true });
}
