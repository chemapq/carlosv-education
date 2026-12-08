import { NextResponse } from "next/server";
import { apagado } from "@/lib/grupos/acceso";
import { esErrorCuenta, registrar } from "@/lib/grupos/cuentas";
import { currentUser, publicUser, setSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/grupos/registro — alumno (mayor de edad) o familia se registran con la clave de inscripción del programa.
// Con sesión de una cuenta del gestor (familia que añade otro hijo) no se piden email ni contraseña.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const b = await req.json().catch(() => ({}));
  try {
    const { user } = await registrar(b, await currentUser(req));
    const res = NextResponse.json({ user: publicUser(user) });
    setSessionCookie(res, user);
    return res;
  } catch (e) {
    if (esErrorCuenta(e)) return NextResponse.json({ error: e.message }, { status: 400 });
    if ((e as Error).message === "email_exists") return NextResponse.json({ error: "email_existe" }, { status: 400 });
    throw e;
  }
}
