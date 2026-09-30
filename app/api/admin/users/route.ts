import { NextResponse } from "next/server";
import { listUsers } from "@/lib/db";
import { requireRole, publicUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const admin = await requireRole(req, ["admin", "superadmin"]);
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const users = await listUsers();
  return NextResponse.json({ users: users.map(publicUser) });
}
