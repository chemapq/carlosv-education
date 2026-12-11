// ============================================================
// API v1 para Zoho (arquitectura acordada con Leo y Paco, 1/10/2026):
// Zoho consulta a demanda los alumnos y su histórico de niveles, y nos marca
// quién es B2B. Nosotros no escribimos en Zoho.
// Auth: cabecera "Authorization: Bearer <ZOHO_API_KEY>". Contrato: /api/v1/openapi.json
// ============================================================

import { createHash, timingSafeEqual } from "crypto";
import { query } from "./pg";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Clave correcta. Sin ZOHO_API_KEY configurada la API está cerrada. */
export function autorizado(req: Request): boolean {
  const clave = process.env.ZOHO_API_KEY;
  if (!clave) return false;
  const dada = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(hash(dada), hash(clave));
}

export const noAutorizado = () => Response.json({ error: "unauthorized" }, { status: 401 });

// Fecha ISO de ?desde= (null si no viene; error si viene mal).
export function leerDesde(url: URL): Date | null | "invalida" {
  const d = url.searchParams.get("desde");
  if (!d) return null;
  const f = new Date(d);
  return isNaN(+f) ? "invalida" : f;
}

export function paginacion(url: URL) {
  const limite = Math.min(500, Math.max(1, Number(url.searchParams.get("limite")) || 100));
  const pagina = Math.max(1, Number(url.searchParams.get("pagina")) || 1);
  return { limite, offset: (pagina - 1) * limite, pagina };
}

// Alumno = cualquier email que se registró o dejó sus datos en el test.
// Los datos de la cuenta mandan sobre los del último lead.
const ALUMNOS = `
with l as (
  -- Por email, el último valor no vacío de cada campo (el lead del resultado no repite apellidos ni país).
  select lower(email) as email,
         (array_agg(name order by ts desc) filter (where name is not null))[1] as name,
         (array_agg(last_name order by ts desc) filter (where last_name is not null))[1] as last_name,
         (array_agg(phone order by ts desc) filter (where phone is not null))[1] as phone,
         (array_agg(country order by ts desc) filter (where country is not null))[1] as country,
         (array_agg(birth_date order by ts desc) filter (where birth_date is not null))[1] as birth_date,
         (array_agg(from_agency order by ts desc) filter (where from_agency is not null))[1] as from_agency,
         (array_agg(group_reason order by ts desc) filter (where group_reason is not null))[1] as group_reason,
         (array_agg(grupo order by ts desc) filter (where grupo is not null))[1] as grupo,
         (array_agg(arrival_planned order by ts desc) filter (where arrival_planned is not null))[1] as arrival_planned,
         (array_agg(arrival_date order by ts desc) filter (where arrival_date is not null))[1] as arrival_date,
         (array_agg(utm order by ts desc) filter (where utm is not null))[1] as utm,
         (array_agg(origin_country order by ts desc) filter (where origin_country is not null))[1] as origin_country,
         (array_agg(sexo order by ts desc) filter (where sexo is not null))[1] as sexo,
         max(ts) as ts
  from leads where email is not null and email <> '' group by lower(email)
), base as (
  select coalesce(u.email, l.email) as email,
         coalesce(nullif(u.name, ''), l.name) as nombre,
         coalesce(u.profile->>'lastName', l.last_name) as apellidos,
         coalesce(nullif(u.phone, ''), l.phone) as telefono,
         coalesce(u.profile->>'country', l.country) as pais,
         coalesce(u.profile->>'originCountry', l.origin_country) as nacionalidad,
         coalesce(u.profile->>'sexo', l.sexo) as sexo,
         coalesce(u.profile->>'birthDate', l.birth_date) as fecha_nacimiento,
         u.profile->>'objective' as objetivo,
         u.profile->>'perfil' as perfil,
         coalesce((u.profile->>'fromAgency')::boolean, l.from_agency) as viene_con_grupo,
         coalesce(u.profile->>'groupReason', l.group_reason) as motivo_grupo,
         l.grupo as grupo_enlace,
         coalesce((u.profile->>'arrivalPlanned')::boolean, l.arrival_planned) as llegada_espana,
         coalesce(u.profile->>'arrivalDate', l.arrival_date) as fecha_llegada,
         l.utm as origen,
         u.id is not null as registrado,
         greatest(u.created_at, l.ts) as actualizado
  from (select * from users where role = 'student') u
  full join l on u.email = l.email
)
select b.*, c.canal, c.id_presupuesto_grupo,
       e.nivel as ultimo_nivel, e.created_at as ultima_evaluacion
from base b
left join crm_canal c on c.email = b.email
left join lateral (select nivel, created_at from evaluaciones where lower(email) = b.email order by created_at desc limit 1) e on true
`;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v ?? null);
const alumno = (r: Record<string, unknown>) => ({
  email: r.email,
  nombre: r.nombre ?? null,
  apellidos: r.apellidos ?? null,
  telefono: r.telefono ?? null,
  pais: r.pais ?? null, // país de residencia
  nacionalidad: r.nacionalidad ?? null,
  sexo: r.sexo ?? null,
  pais_origen: r.nacionalidad ?? null, // obsoleto desde el 11/11: mismo valor que nacionalidad, para no romper a quien ya lo lea
  fecha_nacimiento: r.fecha_nacimiento ?? null,
  objetivo: r.objetivo ?? null,
  perfil: r.perfil ?? null,
  viene_con_grupo: r.viene_con_grupo ?? null,
  motivo_grupo: r.motivo_grupo ?? null,
  grupo_enlace: r.grupo_enlace ?? null,
  llegada_espana: r.llegada_espana ?? null,
  fecha_llegada: r.fecha_llegada ?? null,
  origen: r.origen ?? null, // utm_* del enlace (QR del aula, campaña)
  registrado: r.registrado,
  canal: r.canal ?? null,
  id_presupuesto_grupo: r.id_presupuesto_grupo ?? null,
  ultimo_nivel: r.ultimo_nivel ?? null,
  ultima_evaluacion: iso(r.ultima_evaluacion),
  actualizado: iso(r.actualizado),
});

export async function listarAlumnos(desde: Date | null, limite: number, offset: number) {
  // "Actualizado" incluye su último test: un alumno con un test nuevo vuelve a aparecer en ?desde=.
  const rows = await query(
    `select * from (${ALUMNOS}) a
     where $1::timestamptz is null or greatest(a.actualizado, a.ultima_evaluacion) >= $1
     order by greatest(a.actualizado, a.ultima_evaluacion) asc nulls first, a.email limit $2 offset $3`,
    [desde, limite, offset]
  );
  return rows.map(alumno);
}

const evaluacion = (r: Record<string, unknown>) => ({
  id: r.id,
  email: r.email ?? null,
  id_zoho: r.id_zoho ?? null,
  idioma: r.idioma,
  nivel: r.nivel,
  tipo: r.tipo,
  verificado: r.verificado,
  detalle: r.detalle ?? null,
  // Fase 2 (expresión): la IA propone (nivel_ia) y un profesor valida; hasta entonces estado «pendiente».
  validacion: (r.detalle as { validacion?: { estado?: string } } | null)?.validacion?.estado ?? null,
  nivel_ia: (r.detalle as { nivel_ia?: string } | null)?.nivel_ia ?? null,
  fecha: iso(r.created_at),
  actualizado: iso(r.updated_at ?? r.created_at),
});

export async function verAlumno(email: string) {
  const e = email.trim().toLowerCase();
  const [a] = await query(`select * from (${ALUMNOS}) a where a.email = $1`, [e]);
  if (!a) return null;
  const evs = await query(`select * from evaluaciones where lower(email) = $1 order by created_at asc`, [e]);
  // Diagnóstico profesional (MAP): solo el resumen; el CV nunca sale de MAP.
  const dps = await query(`select ocupacion, resumen, updated_at from diagnosticos where lower(email) = $1 and estado = 'completed' order by updated_at asc`, [e]);
  return {
    ...alumno(a),
    evaluaciones: evs.map(evaluacion),
    diagnosticos_profesionales: dps.map((d) => {
      const r = (d.resumen ?? {}) as { cobertura?: number | null; tiene?: string[]; faltan?: string[] };
      return { ocupacion: d.ocupacion, cobertura: r.cobertura ?? null, tiene: r.tiene ?? [], faltan: r.faltan ?? [], fecha: iso(d.updated_at) };
    }),
  };
}

export async function listarEvaluaciones(desde: Date | null, limite: number, offset: number) {
  const rows = await query(
    `select * from evaluaciones where $1::timestamptz is null or coalesce(updated_at, created_at) >= $1
     order by coalesce(updated_at, created_at) asc, id limit $2 offset $3`,
    [desde, limite, offset]
  );
  return rows.map(evaluacion);
}

/** Entrada A: resultados de un ID de ficha de Zoho, del más reciente al más antiguo. */
export async function resultadosPorIdZoho(id: string) {
  const rows = await query(`select * from evaluaciones where id_zoho = $1 order by created_at desc`, [id]);
  return rows.map(evaluacion);
}

export async function marcarCanal(email: string, canal: "B2B" | "B2C", idPresupuestoGrupo: string | null) {
  const [r] = await query(
    `insert into crm_canal (email, canal, id_presupuesto_grupo, updated_at) values ($1, $2, $3, now())
     on conflict (email) do update set canal = excluded.canal, id_presupuesto_grupo = excluded.id_presupuesto_grupo, updated_at = now()
     returning *`,
    [email.trim().toLowerCase(), canal, idPresupuestoGrupo]
  );
  return { email: r.email, canal: r.canal, id_presupuesto_grupo: r.id_presupuesto_grupo, actualizado: iso(r.updated_at) };
}
