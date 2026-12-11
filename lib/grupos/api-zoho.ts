// ============================================================
// Gestor de grupos — API v1 para Zoho (/api/v1/grupos), con la misma arquitectura que el evaluador
// (lib/api-v1.ts): Zoho consulta a demanda con ?desde= y la misma clave (ZOHO_API_KEY). Además la app escribe en Zoho
// presupuestos, personas y cobros (lib/grupos/zoho.ts).
// Lo único que Zoho escribe es el ID de su ficha en cada programa (decisión 1).
// Nunca salen datos de salud ni ficheros: solo si la salud está completada.
// ============================================================

import { query } from "../pg";
import { asegurarEsquema } from "./esquema";
import { estadoParticipantes, type Estado } from "./datos";
import { avisarZoho } from "./zoho";

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : (v as string | null) ?? null);
const dia = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : (v as string | null) ?? null);
const UUID = /^[0-9a-f-]{36}$/i;

export async function listarProgramasZoho(desde: Date | null, limite: number, offset: number, origen: string) {
  await asegurarEsquema();
  const rows = await query(
    `select p.*, (select count(*)::int from g_personas x where x.programa_id = p.id and x.rol = 'participante' and x.activo) as participantes
     from g_programas p where $1::timestamptz is null or p.updated_at >= $1
     order by p.updated_at, p.id limit $2 offset $3`,
    [desde, limite, offset]
  );
  return rows.map((r) => ({
    id: r.id,
    id_zoho: r.id_zoho ?? null,
    codigo: r.codigo,
    nombre: r.nombre,
    colegio: r.colegio,
    destino: r.destino,
    fecha_inicio: dia(r.fecha_inicio),
    fecha_fin: dia(r.fecha_fin),
    cierre_altas: dia(r.cierre_altas),
    estado: r.estado,
    participantes: r.participantes,
    clave_inscripcion: r.clave_alta ?? null,
    url_registro: `${origen}/grupos/registro`,
    url_landing: r.landing_publica ? `${origen}/programa/${r.codigo}` : null,
    creado: iso(r.created_at),
    actualizado: iso(r.updated_at),
  }));
}

/** Zoho guarda en el programa el ID de su ficha (oportunidad o presupuesto de grupo). */
export async function vincularProgramaZoho(id: string, idZoho: string | null) {
  await asegurarEsquema();
  if (!UUID.test(id)) return null;
  const [r] = await query(`update g_programas set id_zoho = $1, updated_at = now() where id = $2 returning id, id_zoho, updated_at`, [idZoho, id]);
  if (r) await avisarZoho("programa", r.id);
  return r ? { id: r.id, id_zoho: r.id_zoho, actualizado: iso(r.updated_at) } : null;
}

// Participante = el lead. Cambia («actualizado») con su alta o baja, su cuenta, la de su familia,
// cada documento subido o revisado, cada pago y la ficha de salud.
const PARTICIPANTES = `
select x.id, x.programa_id, p.id_zoho as programa_id_zoho, p.nombre as programa, x.nombre, x.menor, x.activo, x.created_at,
       coalesce(x.email, u.email) as email, u.id is not null as con_cuenta,
       coalesce(fu.name, f.nombre) as familia_nombre, coalesce(f.email, fu.email) as familia_email, fu.id is not null as familia_con_cuenta,
       greatest(x.updated_at, f.updated_at,
         (select max(greatest(d.created_at, d.revisado_at)) from g_documentos d where d.participante_id = x.id),
         (select max(pg.pagado_at) from pagos pg where pg.producto = 'grupo_plazo' and pg.estado = 'pagado' and pg.detalle->>'participante' = x.id::text),
         (select s.updated_at from g_salud s where s.participante_id = x.id)) as actualizado
from g_personas x
join g_programas p on p.id = x.programa_id
left join users u on u.id = x.user_id
left join lateral (select * from g_personas f where f.participante_id = x.id and f.rol = 'familia' order by f.created_at limit 1) f on true
left join users fu on fu.id = f.user_id
where x.rol = 'participante'
`;

export async function listarParticipantesZoho(desde: Date | null, programa: string | null, limite: number, offset: number) {
  await asegurarEsquema();
  // ?programa= admite nuestro id o el ID de Zoho.
  const rows = await query(
    `select * from (${PARTICIPANTES}) a
     where ($1::timestamptz is null or a.actualizado >= $1)
       and ($2::text is null or a.programa_id::text = $2 or a.programa_id_zoho = $2)
     order by a.actualizado, a.id limit $3 offset $4`,
    [desde, programa, limite, offset]
  );
  // Semáforo, pendientes, documentos y pagos: el mismo cálculo que ve CVE, una vez por programa.
  const estados = new Map<string, Estado>();
  for (const pid of new Set(rows.filter((r) => r.activo).map((r) => r.programa_id as string)))
    for (const e of await estadoParticipantes(pid)) estados.set(e.id, e);
  return rows.map((r) => {
    const e = estados.get(r.id);
    return {
      id: r.id,
      programa_id: r.programa_id,
      programa_id_zoho: r.programa_id_zoho ?? null,
      programa: r.programa,
      nombre: r.nombre,
      email: r.email ?? null,
      menor: r.menor,
      con_cuenta: r.con_cuenta,
      familia: r.familia_nombre || r.familia_email ? { nombre: r.familia_nombre ?? null, email: r.familia_email ?? null, con_cuenta: r.familia_con_cuenta } : null,
      baja: !r.activo,
      semaforo: e?.semaforo ?? null,
      pendientes: e?.pendientes ?? [],
      documentos: e ? { obligatorios: e.docs.obligatorios, validados: e.docs.validados, pendientes_de_revisar: e.docs.subidos, rechazados: e.docs.rechazados, vencidos: e.docs.vencidos } : null,
      pagos: e ? { total: e.pagos.total, pagado: e.pagos.pagado, vencido: e.pagos.vencido, moneda: "EUR" } : null,
      salud_completada: e ? e.salud.completa && e.salud.consentimiento : null,
      alta: iso(r.created_at),
      actualizado: iso(r.actualizado),
    };
  });
}
