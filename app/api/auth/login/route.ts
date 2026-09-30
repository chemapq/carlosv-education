import { NextResponse } from "next/server";
import { getUserByEmail } from "@/lib/db";
import { verifyPassword, setSessionCookie, publicUser, seedSuperadmin } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  await seedSuperadmin();
  const b = await req.json().catch(() => ({}));
  const email = (b.email || "").trim().toLowerCase();
  const password = b.password || "";

  const user = await getUserByEmail(email);
  if (!user || !verifyPassword(password, user.salt, user.hash)) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  const res = NextResponse.json({ user: publicUser(user) });
  setSessionCookie(res, user);
  return res;
}
