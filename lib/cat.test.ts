// Motor adaptativo y banco: integridad + simulación de alumnos con nivel real conocido.
// Ejecutar: npm test (junto con api-v1.test.ts)
import assert from "node:assert/strict";
import { buildPool, initState, nextItem, applyAnswer, isDone, buildProfile, levelFromTheta, sublevelFromTheta, eap, B, MAX_ITEMS } from "./adaptiveEngine";
import { mezclar } from "./banco";
import { BANCO_CV, acepta, normalizar, TAREAS_ESCRITAS, TAREAS_ORALES } from "./bancoCV";

// ---- Integridad del banco
const pool = buildPool();
const ids = pool.map((i) => i.id);
assert.equal(new Set(ids).size, ids.length, "ids únicos en todo el banco");
for (const it of pool) {
  if (it.accept) {
    assert.ok(it.accept.length > 0 && it.answer === -1, `abierta con respuestas válidas en ${it.id}`);
    continue;
  }
  const opts = (it.q as { options: string[] }).options;
  assert.ok(it.answer >= 0 && it.answer < opts.length, `respuesta válida en ${it.id}`);
  assert.equal(new Set(opts).size, opts.length, `opciones sin duplicar en ${it.id}`);
}

// ---- Banco de Carlos V (test web del 26/10): 61 de gramática (11 en C2), 12 de lectura, 9 de audición
assert.equal(BANCO_CV.filter((q) => q.skill === "gramatica").length, 61);
assert.equal(BANCO_CV.filter((q) => q.skill === "lectora").length, 12);
assert.equal(BANCO_CV.filter((q) => q.skill === "auditiva").length, 9);
for (const lvl of ["A1", "A2", "B1", "B2", "C1"] as const) assert.equal(BANCO_CV.filter((q) => q.skill === "gramatica" && q.level === lvl).length, 10, `10 de gramática en ${lvl}`);
assert.ok(acepta(["A María no le gusta la pizza"], "a maría no le gusta la pizza."), "sin mayúsculas ni punto final");
assert.ok(acepta(["la que", "la cual"], "  La   cual "), "alternativas de la hoja");
assert.ok(!acepta(["más"], "mas"), "las tildes cuentan");
assert.equal(normalizar("«Si tuviera más dinero, me compraría…»"), "si tuviera más dinero me compraría…");
for (const lvl of ["A1", "A2", "B1", "B2", "C1", "C2"] as const) {
  assert.ok(TAREAS_ESCRITAS[lvl].length > 0 && TAREAS_ORALES[lvl].length > 0, `tareas de expresión en ${lvl}`);
  for (const t of TAREAS_ORALES[lvl]) assert.ok(t.segundos[0] < t.segundos[1], `tiempos de grabación de ${t.id}`);
}
for (const lvl of ["A1", "A2", "B1", "B2", "C1", "C2"] as const) {
  assert.ok(pool.some((i) => i.skill === "gramatica" && i.b === B[lvl]), `gramática en ${lvl}`);
  assert.ok(pool.some((i) => i.skill === "lectora" && i.b === B[lvl]), `lectora en ${lvl}`);
}
assert.deepEqual(mezclar(1001, "a", ["b", "c", "d"]), mezclar(1001, "a", ["b", "c", "d"]), "mezcla determinista");
const posiciones = new Set(pool.filter((i) => i.id >= 1000).map((i) => i.answer));
assert.ok(posiciones.size >= 3, "la correcta no cae siempre en la misma posición");
for (const kind of ["img", "listen", "video"] as const) {
  const items = pool.filter((i) => i.kind === kind);
  const enCero = items.filter((i) => i.answer === 0).length;
  assert.ok(enCero <= Math.ceil(items.length / 2), `${kind}: la correcta no va casi siempre primera (${enCero}/${items.length})`);
}

// ---- Escala
assert.equal(levelFromTheta(-3), "A1");
assert.equal(levelFromTheta(-1.9), "A2");
assert.equal(levelFromTheta(0.2), "B2");
assert.equal(levelFromTheta(3), "C2");
assert.equal(sublevelFromTheta(-1.7), "A2.1");
assert.equal(sublevelFromTheta(-1.2), "A2.2");
const e = eap([{ b: 0, correct: true }, { b: 1, correct: false }], 0, 1.2);
assert.ok(e.se < 1.2 && Math.abs(e.theta) < 1, "EAP reduce la incertidumbre");

// ---- Simulación: alumnos con θ real, responden según Rasch
let seed = 42;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const N = 400;
let exactos = 0, cercanos = 0, totalItems = 0;
for (let k = 0; k < N; k++) {
  const real = -3 + 6 * rnd();
  let st = initState(real + (rnd() - 0.5), "vivir_trabajar"); // nivel declarado con ruido
  for (;;) {
    const it = nextItem(st, MAX_ITEMS, rnd);
    if (!it) break;
    const acierta = rnd() < 1 / (1 + Math.exp(-(real - it.b)));
    st = applyAnswer(st, it, it.accept ? (acierta ? it.accept[0] : "x") : acierta ? it.answer : (it.answer + 1) % 4);
    if (isDone(st)) break;
  }
  const p = buildProfile(st);
  const iReal = ["A1", "A2", "B1", "B2", "C1", "C2"].indexOf(levelFromTheta(real));
  const iEst = ["A1", "A2", "B1", "B2", "C1", "C2"].indexOf(p.global);
  if (iReal === iEst) exactos++;
  if (Math.abs(iReal - iEst) <= 1) cercanos++;
  totalItems += p.items;
}
const pExacto = exactos / N, pCerca = cercanos / N, media = totalItems / N;
console.log(`cat: nivel exacto ${(pExacto * 100).toFixed(0)} %, ±1 nivel ${(pCerca * 100).toFixed(0)} %, ${media.toFixed(1)} ítems de media`);
assert.ok(pCerca >= 0.9, "acierta el nivel ±1 en al menos el 90 %");
assert.ok(pExacto >= 0.55, "acierta el nivel exacto en al menos el 55 %");
assert.ok(media <= MAX_ITEMS, "no supera el máximo de ítems");

// ---- Sin repetir entre intentos
const primero: number[] = [];
let st = initState(0, "turista");
for (let i = 0; i < 20; i++) {
  const it = nextItem(st, MAX_ITEMS, rnd)!;
  primero.push(it.id);
  st = applyAnswer(st, it, it.accept ? it.accept[0] : it.answer);
}
const segundo = initState(0, "turista", primero);
assert.ok(segundo.items.every((it) => !primero.includes(it.id)), "el segundo intento no repite ítems");

// ---- La correcta cambia de posición entre apariciones y sigue siendo la misma opción
{
  const pos = new Set<number>();
  for (let k = 0; k < 40; k++) {
    const it = nextItem(initState(0, "turista"), MAX_ITEMS, rnd)!;
    if (it.accept) continue;
    const orig = pool.find((p) => p.id === it.id)!;
    const opts = (x: typeof it) => (x.q as { options: string[] }).options;
    assert.equal(opts(it)[it.answer], opts(orig)[orig.answer], `misma correcta tras barajar ${it.id}`);
    pos.add(it.answer);
  }
  assert.ok(pos.size >= 3, "la correcta aparece en distintas posiciones");
}

console.log("cat: banco y motor OK");
