// Test por fases (correo de Carlos V, 26/10): reglas de paso, nivel de cada parte y nivel provisional. Ejecutar: npm test
import assert from "node:assert/strict";
import { iniciar, actual, responder, terminado, nivelProvisional, resumen, tramoDePaso, POR_NIVEL, type Estado } from "./testEscalonado";
import type { CVItem } from "./bancoCV";

let seed = 7;
const azar = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const bien = (q: CVItem) => (q.accept ? q.accept[0] : q.answer!);
const mal = (q: CVItem) => (q.accept ? "xxx" : (q.answer! + 1) % 4);

/** Simula un alumno: `acierta(parte, paso, i)` dice si acierta la pregunta i del paso. */
function alumno(acierta: (parte: string, paso: number, i: number) => boolean): Estado {
  let e = iniciar([], azar);
  for (let n = 0; n < 200 && !terminado(e); n++) {
    const q = actual(e)!;
    const i = e.respuestas.filter((r) => r.parte === e.parte && r.tramo === tramoDePaso(e.parte, e.paso)).length;
    e = responder(e, acierta(e.parte, e.paso, i) ? bien(q) : mal(q));
  }
  assert.ok(terminado(e), "el test termina");
  return e;
}

// Lo acierta todo: C2 en todo, 6 niveles × POR_NIVEL de gramática y 3 bloques × 3.
const experto = alumno(() => true);
assert.equal(nivelProvisional(experto), "C2");
assert.deepEqual(resumen(experto).map((x) => [x.destreza, x.nivel, x.preguntas]), [["gramatica", "C2", 6 * POR_NIVEL], ["lectora", "C2", 9], ["auditiva", "C2", 9]]);

// Lo falla todo: A1, y se para en el primer nivel o bloque.
const novato = alumno(() => false);
assert.equal(nivelProvisional(novato), "A1");
assert.deepEqual(resumen(novato).map((x) => x.preguntas), [POR_NIVEL, 3, 3]);

// Gramática hasta B1 (falla B2), lectura pasa A con 3/3 y B con 2/3 (B1), audición solo A con 2/3 (A1) → mediana B1.
const medio = alumno((parte, paso, i) =>
  parte === "gramatica" ? paso <= 2 : parte === "lectora" ? paso === 0 || (paso === 1 && i < 2) : paso === 0 && i < 2
);
assert.deepEqual(resumen(medio).map((x) => x.nivel), ["B1", "B1", "A1"]);
assert.equal(nivelProvisional(medio), "B1");

// La correcta conserva su sitio aunque se barajen las opciones; las preguntas de gramática salen de su nivel.
const e0 = iniciar([], azar);
assert.ok(e0.cola.length === POR_NIVEL && e0.cola.every((q) => q.level === "A1"));
for (const q of e0.cola) if (q.options) assert.ok(q.answer! >= 0 && q.answer! < q.options.length);

console.log("testEscalonado: fases, bloques y nivel provisional OK");
