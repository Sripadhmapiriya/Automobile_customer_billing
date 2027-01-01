import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ensureDatabase } from "@/lib/db";

export async function GET() {
  await ensureDatabase();
  const user = await getSession();
  if (!user) {
    return NextResponse.json(
      { user: null },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "no-store" } }
  );
}
