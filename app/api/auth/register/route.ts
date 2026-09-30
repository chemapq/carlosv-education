import { NextResponse, after } from "next/server";
import { createUser, getUserByEmail } from "@/lib/db";
import { makeHash, setSessionCookie, publicUser, seedSuperadmin } from "@/lib/auth";
import { identificar, sincronizar } from "@/lib/zoho";

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : undefined);

export const runtime = "nodejs";

export async function POST(req: Request) {
  await seedSuperadmin();
  const b = await req.json().catch(() => ({}));
  const email = (b.email || "").trim().toLowerCase();
  const password = b.password || "";

  if (!email.includes("@") || email.length < 5) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  if (String(password).length < 6) return NextResponse.json({ error: "weak_password" }, { status: 400 });
  if (!b.consent) return NextResponse.json({ error: "consent_required" }, { status: 400 });
  if (await getUserByEmail(email)) return NextResponse.json({ error: "email_exists" }, { status: 409 });

  // Datos que pide Zoho (Last_Name, Pais_actual, Date_of_Birth): van en profile (jsonb), sin migración.
  const extra = { lastName: str(b.lastName), country: str(b.country), birthDate: str(b.birthDate) };

  const { salt, hash } = makeHash(password);
  const user = await createUser({
    email,
    name: b.name || "",
    phone: b.phone || "",
    lang: b.lang || "es",
    role: "student",
    salt,
    hash,
    consent: true,
    profile: { ...b.profile, ...extra },
    result: b.result,
  });

  after(() => sincronizar("alta", email, () => identificar({ email, name: user.name, phone: user.phone, ...extra })));

  const res = NextResponse.json({ user: publicUser(user) });
  setSessionCookie(res, user);
  return res;
}
