import { NextResponse } from "next/server";
import { deleteUser } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

// Solo superadmin; no puede borrarse a sí mismo.
export async function POST(req: Request) {
  const su = await requireRole(req, ["superadmin"]);
  if (!su) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (!b.userId || b.userId === su.id) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const ok = await deleteUser(b.userId);
  return NextResponse.json({ ok });
}
