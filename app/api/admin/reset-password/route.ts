import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getUserById, updateUser } from "@/lib/db";
import { requireRole, makeHash } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const admin = await requireRole(req, ["admin", "superadmin"]);
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const b = await req.json().catch(() => ({}));
  const target = await getUserById(b.userId || "");
  if (!target) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Un admin no puede resetear a un superadmin
  if (target.role === "superadmin" && admin.role !== "superadmin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const newPw =
    typeof b.newPassword === "string" && b.newPassword.length >= 6
      ? b.newPassword
      : "CV-" + randomBytes(4).toString("hex");
  const { salt, hash } = makeHash(newPw);
  await updateUser(target.id, { salt, hash });
  return NextResponse.json({ ok: true, tempPassword: newPw });
}
