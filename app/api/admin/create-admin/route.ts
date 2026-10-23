import { NextResponse } from "next/server";
import { createUser, getUserByEmail } from "@/lib/db";
import { requireRole, makeHash, publicUser } from "@/lib/auth";

export const runtime = "nodejs";

// Solo el superadmin crea administradores y docentes (validan la fase 2 en /docente).
export async function POST(req: Request) {
  const su = await requireRole(req, ["superadmin"]);
  if (!su) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const b = await req.json().catch(() => ({}));
  const email = (b.email || "").trim().toLowerCase();
  const password = b.password || "";
  if (!email.includes("@")) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  if (String(password).length < 6) return NextResponse.json({ error: "weak_password" }, { status: 400 });
  if (await getUserByEmail(email)) return NextResponse.json({ error: "email_exists" }, { status: 409 });

  const { salt, hash } = makeHash(password);
  const role = b.role === "superadmin" ? "superadmin" : b.role === "docente" ? "docente" : "admin";
  const user = await createUser({ email, name: b.name || "", role, salt, hash, consent: true });
  return NextResponse.json({ user: publicUser(user) });
}
