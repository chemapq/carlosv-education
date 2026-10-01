// Calibración Rasch del banco con respuestas reales (tabla adaptive_runs).
// Estima la dificultad b de cada ítem con ≥ MIN_RESP respuestas, manteniendo fijo el θ
// de cada intento (estimación conjunta en una pasada; con muestras pequeñas basta).
// Escribe lib/calibracion.json ({ id: b }); el motor lo usa en lugar del b a priori del nivel.
// Uso (en el servidor o con acceso a la base):
//   DATABASE_URL=postgres://… npx tsx scripts/calibrar-banco.ts
// Recomendación (Linacre): ~30 respuestas dan ±1 logit; 100–150, ±0,5.
import { writeFileSync } from "node:fs";
import { query } from "../lib/pg";

const MIN_RESP = 30;

type Fila = { theta: number; responses: { id: number; b: number; correct: boolean }[] };

(async () => {
  const intentos = await query<Fila>(
    `select avg_theta::float as theta, responses from adaptive_runs where avg_theta is not null and responses is not null`
  );
  const porItem = new Map<number, { theta: number; ok: boolean }[]>();
  for (const it of intentos) for (const r of it.responses) {
    if (!porItem.has(r.id)) porItem.set(r.id, []);
    porItem.get(r.id)!.push({ theta: it.theta, ok: r.correct });
  }
  const salida: Record<number, number> = {};
  for (const [id, rs] of porItem) {
    if (rs.length < MIN_RESP) continue;
    // Máxima verosimilitud de b con θ conocidos (Newton-Raphson, acotado a ±4 logit).
    let b = 0;
    for (let k = 0; k < 30; k++) {
      let g = 0, h = 0;
      for (const r of rs) {
        const p = 1 / (1 + Math.exp(-(r.theta - b)));
        g += p - (r.ok ? 1 : 0);
        h += p * (1 - p);
      }
      const paso = -g / Math.max(h, 1e-6);
      b = Math.max(-4, Math.min(4, b - paso));
      if (Math.abs(paso) < 1e-4) break;
    }
    salida[id] = Math.round(b * 100) / 100;
  }
  writeFileSync(new URL("../lib/calibracion.json", import.meta.url), JSON.stringify(salida, null, 2) + "\n");
  console.log(`${intentos.length} intentos · ${porItem.size} ítems vistos · ${Object.keys(salida).length} calibrados (≥ ${MIN_RESP} respuestas)`);
  process.exit(0);
})();
