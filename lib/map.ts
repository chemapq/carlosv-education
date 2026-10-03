// Cliente de MAP Habilidades (MindColab): habilidades ESCO desde un CV y brecha frente
// a una ocupación de destino. Solo servidor: la clave nunca llega al navegador.
//
// Variables (en el .env del servidor):
//   MAP_ACTIVO=1         enciende el diagnóstico (apagado hasta firmar el DPA con MindColab)
//   MAP_API_KEY=mhk_…    clave del partner
//   MAP_EMPRESA_ID=…     empresa «Carlos V» en MAP (separada de Refactika y Hoppers)
//   MAP_BASE_URL         opcional, por defecto https://api.map.mindcolab.com
//   MAP_TAXONOMY_ID      opcional; si falta se toma la ESCO en español activa

import { query } from "./pg";
import { ocupacion } from "./ocupaciones";

const BASE = () => (process.env.MAP_BASE_URL || "https://api.map.mindcolab.com").replace(/\/+$/, "");

export const mapActivo = () => process.env.MAP_ACTIVO === "1" && !!process.env.MAP_API_KEY && !!process.env.MAP_EMPRESA_ID;

export class MapError extends Error {
  constructor(public status: number, public detalle: string) {
    super(`MAP ${status}: ${detalle}`);
  }
}

type Opciones = { method?: string; json?: unknown; form?: FormData; empresa?: boolean; timeout?: number };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Llamada al motor. Reintenta 429/502/503/504 con espera creciente (el contrato pide backoff). */
export async function llamar<T = unknown>(path: string, o: Opciones = {}): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${process.env.MAP_API_KEY}` };
  if (o.empresa !== false) headers["X-Empresa-Id"] = String(process.env.MAP_EMPRESA_ID);
  if (o.json !== undefined) headers["Content-Type"] = "application/json";
  for (let intento = 0; ; intento++) {
    const r = await fetch(BASE() + path, {
      method: o.method ?? "GET",
      headers,
      body: o.form ?? (o.json !== undefined ? JSON.stringify(o.json) : undefined),
      signal: AbortSignal.timeout(o.timeout ?? 60_000),
    });
    if (r.ok) return (r.status === 204 ? null : await r.json()) as T;
    if ([429, 502, 503, 504].includes(r.status) && intento < 3) {
      await espera(1000 * 3 ** intento);
      continue;
    }
    const cuerpo = await r.text().catch(() => "");
    throw new MapError(r.status, cuerpo.slice(0, 300));
  }
}

let taxonomia: number | null = null;
/** Taxonomía ESCO en español activa (o MAP_TAXONOMY_ID). */
export async function taxonomyId(): Promise<number> {
  if (process.env.MAP_TAXONOMY_ID) return Number(process.env.MAP_TAXONOMY_ID);
  if (taxonomia) return taxonomia;
  const ts = await llamar<{ id: number; name: string; language: string; is_active: boolean }[]>("/api/v1/taxonomies/");
  const t = ts.find((x) => /esco/i.test(x.name) && /^es/i.test(x.language ?? "")) ?? ts[0];
  if (!t) throw new MapError(500, "sin taxonomía activa");
  return (taxonomia = t.id);
}

export const FORMATOS = [".pdf", ".docx", ".doc", ".txt"];
export const MAX_BYTES = 5 * 1024 * 1024; // ponytail: límite propio; MAP no publica el suyo

/** Sube un CV a extraer. Devuelve el job_id (la extracción tarda de 2 a 6 minutos). */
export async function extraerCV(fichero: Blob, nombre: string): Promise<number> {
  const f = new FormData();
  f.append("file", fichero, nombre);
  f.append("doc_kind", "cv");
  f.append("taxonomy_id", String(await taxonomyId()));
  const r = await llamar<{ job_id: number }>("/api/v1/extract/", { method: "POST", form: f, timeout: 120_000 });
  return r.job_id;
}

export type Habilidad = { codigo: string; nombre: string; estado: string; nivel: string; evidencia: string; citada: boolean; confianza: number };
export async function estadoExtraccion(jobId: number): Promise<{ estado: string; habilidades: Habilidad[] }> {
  const p = await llamar<{
    status: string;
    skills: { skill_code: string; skill_name_es: string; status: string; expertise_level: string; evidence_text?: string; evidence_kind?: string; confidence_score?: number }[];
  }>(`/api/v1/extract/${jobId}/`);
  return {
    estado: p.status,
    habilidades: (p.skills ?? []).map((s) => ({
      codigo: s.skill_code,
      nombre: s.skill_name_es,
      estado: s.status,
      nivel: s.expertise_level,
      evidencia: s.evidence_text ?? "",
      citada: s.evidence_kind === "cited" && !!s.evidence_text,
      confianza: s.confidence_score ?? 0,
    })),
  };
}

const NIVELES_MAP = new Set(["bajo", "medio", "alto"]);
const ORIGENES = new Set(["doc_cited", "doc_occ_suggested", "market", "occupation_essential", "occupation_optional", "semantic", "user_act"]);

/** Perfil objetivo de una ocupación: se crea en MAP la primera vez y se guarda su id. */
export async function targetDe(key: string): Promise<number> {
  const [hecho] = await query<{ target_id: number }>(`select target_id from map_targets where ocupacion = $1`, [key]);
  if (hecho) return hecho.target_id;
  const oc = ocupacion(key);
  if (!oc) throw new MapError(400, "ocupación desconocida");
  const tax = await taxonomyId();
  const encontradas = await llamar<{ code: string; name_es: string }[] | { results: { code: string; name_es: string }[] }>(
    `/api/v1/occupations/?q=${encodeURIComponent(oc.esco)}&taxonomy_id=${tax}`
  );
  const lista = Array.isArray(encontradas) ? encontradas : encontradas.results ?? [];
  // Solo la ocupación exacta: la primera fila puede ser otra («camarero de pisos» para «camarero»).
  const occ = lista.find((o) => o.name_es === oc.esco);
  if (!occ) throw new MapError(404, `sin ocupación ESCO exacta «${oc.esco}»`);
  const borrador = await llamar<{ items: { skill_code: string; level?: string; top_provenance?: string }[] }>("/api/v1/targets/draft/resolve/", {
    method: "POST",
    json: { taxonomy_id: tax, occupation_code: occ.code, user_acts: [] },
    timeout: 180_000,
  });
  const items = (borrador.items ?? [])
    .filter((x) => x.skill_code)
    .map((x) => ({
      skill_code: x.skill_code,
      required_level: NIVELES_MAP.has(x.level ?? "") ? x.level : "medio",
      origin: ORIGENES.has(x.top_provenance ?? "") ? x.top_provenance : "occupation_essential",
    }));
  if (!items.length) throw new MapError(500, `la ocupación «${occ.name_es}» no trae habilidades`);
  const t = await llamar<{ id: number }>("/api/v1/targets/", {
    method: "POST",
    json: {
      name: `Carlos V · ${oc.label.es}`,
      taxonomy_id: tax,
      items,
      built_from: { v: 1, occupation: { code: occ.code, label: occ.name_es }, market: false, documents: [], freetext: [], manual_count: 0, template: null },
    },
  });
  await query(`insert into map_targets (ocupacion, target_id, code, nombre) values ($1, $2, $3, $4) on conflict (ocupacion) do nothing`, [key, t.id, occ.code, occ.name_es]);
  return t.id;
}

export type Brecha = { cobertura: number | null; tiene: string[]; faltan: string[]; total: number };
type ItemBrecha = { skill_code: string; skill_name_es: string; status: string };

/**
 * Brecha del CV (job_id) frente al perfil objetivo, resumida para mostrar y para Zoho.
 * Sin la entrevista guiada de MAP casi nada queda «comprobado» (sin_evidencia / por_confirmar),
 * así que la cobertura se estima cruzando las habilidades del puesto con las que MAP
 * encontró en el CV (estado «tiene», citadas o deducidas). Es una estimación, y así se presenta.
 */
export async function brecha(targetId: number, jobId: number, codigosCV: Set<string>): Promise<Brecha> {
  const g = await llamar<{ items: ItemBrecha[] }>("/api/v1/gaps/", { method: "POST", json: { target_id: targetId, supply_id: jobId } });
  return resumenBrecha(g.items ?? [], codigosCV);
}

export function resumenBrecha(items: ItemBrecha[], codigosCV: Set<string>): Brecha {
  const tiene = items.filter((x) => x.status === "cumple" || x.status === "excede" || codigosCV.has(x.skill_code));
  const faltan = items.filter((x) => !tiene.includes(x));
  return {
    cobertura: items.length ? Math.round((100 * tiene.length) / items.length) : null,
    tiene: tiene.map((x) => x.skill_name_es).slice(0, 12),
    faltan: faltan.map((x) => x.skill_name_es).slice(0, 12),
    total: items.length,
  };
}

/**
 * Borrado en MAP (derecho de supresión). Devuelve true solo si MAP confirma el borrado.
 * El endpoint del contrato responde 404 para extracciones de CV (prueba del 3/10): un 404
 * NO es «ya borrado». Lo que MAP no confirma queda en map_purgas para pedírselo a MindColab.
 */
export async function borrarEnMap(jobId: number): Promise<boolean> {
  try {
    await llamar(`/api/v1/individuals/${jobId}/delete/`, { method: "DELETE" });
    return true;
  } catch (e) {
    await anotarPurga(jobId, e instanceof MapError ? `${e.status} ${e.detalle}` : String(e));
    return false;
  }
}

export async function anotarPurga(jobId: number, motivo: string) {
  await query(`insert into map_purgas (job_id, motivo) values ($1, $2) on conflict (job_id) do nothing`, [jobId, motivo.slice(0, 300)]);
}
