import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, queryOne } from "@/lib/db";
import { SESSION_COOKIE_NAME, signSession, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await ensureDatabase();
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const user = await queryOne<{
      id: number;
      name: string;
      email: string;
      password_hash: string;
      role: "owner" | "staff";
      active: boolean;
    }>(
      "SELECT id, name, email, password_hash, role, active FROM users WHERE LOWER(email) = LOWER($1)",
      [String(email).trim()]
    );

    if (!user || !user.active || !verifyPassword(String(password), user.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = signSession({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    const res = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
