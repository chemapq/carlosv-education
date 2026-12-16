import { NextResponse, after } from "next/server";
import { createUser, getUserByEmail } from "@/lib/db";
import { makeHash, setSessionCookie, publicUser, seedSuperadmin } from "@/lib/auth";
import { esMenor } from "@/lib/edad";
import { SEXOS } from "@/lib/paises";
import { sincronizarConZohoSinFallar } from "@/lib/zohoCola";
import { grupoActivo, programaPorEnlace } from "@/lib/grupos/datos";
import { marcarCanal } from "@/lib/api-v1";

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
  if (esMenor(b.birthDate)) return NextResponse.json({ error: "menor" }, { status: 400 });
  if (await getUserByEmail(email)) return NextResponse.json({ error: "email_exists" }, { status: 409 });

  // Datos que necesita Zoho (Last_Name, Pais_actual, Date_of_Birth): van en profile y salen por /api/v1/alumnos.
  const extra = { lastName: str(b.lastName), country: str(b.country), originCountry: str(b.originCountry), sexo: SEXOS.find((s) => s === b.sex), birthDate: str(b.birthDate) };

  // Entró con el enlace de un grupo (16/12/2026): viene con ese grupo aunque el formulario no lo pregunte.
  // El enlace se comprueba aquí, como en /api/leads; uno que no vale se ignora.
  const grupo = grupoActivo() && b.grupo ? await programaPorEnlace(b.grupo).catch(() => null) : null;
  const conGrupo = !!grupo || b.profile?.fromAgency === true;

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
    profile: { ...b.profile, ...extra, ...(grupo ? { fromAgency: true, grupo: grupo.codigo } : {}) },
    result: b.result,
  });

  // En la web, B2B (sin cursos ni pago), con Zoho o sin él; como el test con el enlace del grupo.
  if (grupo) await marcarCanal(email, "B2B", grupo.presupuesto);

  // Zoho: busca en Personas y Leads y crea o actualiza su ficha (lib/zoho.ts).
  // Con grupo o agencia, el lead nuevo va como B2B (Carlos V, 14/12) y, con enlace, con el grupo en la descripción.
  after(() =>
    sincronizarConZohoSinFallar({
      email,
      nombre: str(b.name) ?? null,
      apellidos: extra.lastName ?? null,
      telefono: str(b.phone) ?? null,
      fecha_nacimiento: extra.birthDate ?? null,
      pais: extra.country ?? null,
      nacionalidad: extra.originCountry ?? null,
      sexo: extra.sexo ?? null,
      con_grupo: conGrupo,
      grupo: grupo ? { codigo: grupo.codigo, nombre: grupo.nombre, colegio: grupo.colegio, presupuesto: grupo.presupuesto } : null,
    })
  );

  const res = NextResponse.json({ user: publicUser(user) });
  setSessionCookie(res, user);
  return res;
}
