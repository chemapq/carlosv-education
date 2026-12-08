// ============================================================
// Gestor de grupos — cuentas (4/12, provisional; ver docs/GESTOR_GRUPOS.md, «Cuentas y roles»).
//  · Una sola base de usuarios: users. Las cuentas del gestor llevan role 'grupo' (no son alumnos del test
//    ni salen en la API de Zoho); su papel en cada viaje es g_personas.rol.
//  · Alumno (mayor de edad) y familia se registran solos con la clave de inscripción del programa.
//  · Profesor y directivo: los da de alta CVE (admin o superadmin) con una contraseña provisional.
//  · Administradores: solo el superadmin (/api/admin/create-admin, sin cambios).
// ============================================================

import { createUser, getUserByEmail, type User } from "../db";
import { makeHash } from "../auth";
import { edad } from "../edad";
import { anadirPersona, programaPorClave, vincular, type Programa } from "./datos";

export const MAYORIA = 18; // por debajo, el alumno lo registra su familia
export const EDAD_CUENTA_PROPIA = 14; // LOPDGDD art. 7: desde 14 puede tener su propio acceso
export const CLAVE_MINIMA = 10;

const txt = (v: unknown, n = 160) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : "");
const emailValido = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

class ErrorCuenta extends Error {}
const fallo = (codigo: string): never => {
  throw new ErrorCuenta(codigo);
};

/** Comprueba, sin crear nada, que se puede abrir una cuenta nueva con ese email y esa contraseña. */
async function validarNueva(email: string, password: unknown) {
  if (!emailValido(email)) fallo("email");
  if (await getUserByEmail(email)) fallo("email_existe");
  if (typeof password !== "string" || password.length < CLAVE_MINIMA) fallo("clave_corta");
}

function crearCuenta(email: string, nombre: string, password: string): Promise<User> {
  const { salt, hash } = makeHash(password);
  return createUser({ email, name: nombre, role: "grupo", salt, hash, consent: true });
}

/**
 * Solo para altas que hace CVE: si el email ya es una cuenta del gestor, se reutiliza (un profesor con dos viajes);
 * si es de otro tipo (alumno del test, admin), se rechaza. El registro público nunca reutiliza cuentas ajenas.
 */
async function cuentaGrupo(email: string, nombre: string, password?: string): Promise<User> {
  if (!emailValido(email)) fallo("email");
  const ya = await getUserByEmail(email);
  if (ya) return ya.role === "grupo" ? ya : fallo("email_otra_cuenta");
  if (!password || password.length < CLAVE_MINIMA) fallo("clave_corta");
  return crearCuenta(email, nombre, password!);
}

type Registro = {
  clave: string;
  tipo: "alumno" | "familia";
  nombre: string; // quien se registra (alumno, o el padre/madre/tutor)
  email: string;
  password: string;
  nacimiento?: string; // del alumno (tipo alumno)
  consentimiento: boolean;
  hijo?: { nombre: string; nacimiento: string; email?: string; password?: string }; // tipo familia
};

/**
 * Registro de alumno o familia. `sesion` es la cuenta con la que ya se ha entrado (familia que añade
 * otro hijo): entonces no se piden email ni contraseña.
 * Primero se valida todo y después se crea: un registro rechazado no deja cuentas a medias.
 * Las cuentas nuevas lo son de verdad: nunca se une un papel a una cuenta ajena que ya existe.
 */
export async function registrar(b: Registro, sesion?: User | null): Promise<{ user: User; programa: Programa }> {
  // ---- Validación (sin escribir nada) ----
  if (!b.consentimiento) fallo("consentimiento");
  const prog = await programaPorClave(b.clave);
  if (!prog) fallo("clave_no_valida");
  if (sesion && sesion.role !== "grupo") fallo("email_otra_cuenta");
  const nombre = txt(b.nombre) || txt(sesion?.name);
  if (!nombre) fallo("faltan_datos");
  const email = sesion?.email ?? txt(b.email, 200).toLowerCase();
  // Sin sesión, el email no puede ser de una cuenta que ya existe: quien la tenga entra primero y luego se registra.
  if (!sesion) await validarNueva(email, b.password);

  if (b.tipo === "alumno") {
    const a = edad(b.nacimiento);
    if (a === null) fallo("nacimiento");
    if (a! < MAYORIA) fallo("menor_registra_familia");
    const user = sesion ?? (await crearCuenta(email, nombre, b.password));
    const r = await anadirPersona(prog!.id, { rol: "participante", nombre, email });
    await vincular(r.persona.id, user.id);
    return { user, programa: prog! };
  }

  if (b.tipo !== "familia" || !b.hijo) fallo("faltan_datos");
  const hijo = txt(b.hijo!.nombre);
  const a = edad(b.hijo!.nacimiento);
  if (!hijo || a === null) fallo("faltan_datos");
  const menor = a! < MAYORIA;
  // Acceso propio del hijo: opcional, solo desde 14 años y siempre con una cuenta nueva.
  const emailHijo = txt(b.hijo!.email, 200).toLowerCase();
  if (emailHijo) {
    if (a! < EDAD_CUENTA_PROPIA) fallo("hijo_sin_cuenta_propia");
    if (emailHijo === email) fallo("email_hijo_igual");
    await validarNueva(emailHijo, b.hijo!.password);
  }

  // ---- Altas ----
  // ponytail: sin transacción; tras validar solo puede fallar la base (o una carrera con el mismo email).
  const user = sesion ?? (await crearCuenta(email, nombre, b.password));
  const cuentaHijo = emailHijo ? await crearCuenta(emailHijo, hijo, b.hijo!.password!) : null;
  // anadirPersona crea la ficha de familia de un menor; si es mayor de edad la creamos aquí.
  const r = await anadirPersona(prog!.id, { rol: "participante", nombre: hijo, email: emailHijo || null, menor });
  const familia = r.familia?.persona ?? (await anadirPersona(prog!.id, { rol: "familia", nombre: `Familia de ${hijo}`, participante_id: r.persona.id })).persona;
  await vincular(familia.id, user.id);
  if (cuentaHijo) await vincular(r.persona.id, cuentaHijo.id);
  return { user, programa: prog! };
}

/** CVE da de alta a un profesor o directivo con cuenta (contraseña provisional, o la cuenta que ya tenga). */
export async function altaStaff(pid: string, d: { rol: string; nombre: string; email: string; password?: string }) {
  if (d.rol !== "profesor" && d.rol !== "directivo") fallo("rol");
  const nombre = txt(d.nombre);
  if (!nombre) fallo("faltan_datos");
  const email = txt(d.email, 200).toLowerCase();
  const yaTenia = !!(await getUserByEmail(email));
  const user = await cuentaGrupo(email, nombre, d.password);
  const r = await anadirPersona(pid, { rol: d.rol as "profesor", nombre, email });
  await vincular(r.persona.id, user.id);
  return { persona: r.persona, ya_tenia_cuenta: yaTenia }; // si ya la tenía, entra con su contraseña de siempre
}

export const esErrorCuenta = (e: unknown): e is Error => e instanceof ErrorCuenta;
