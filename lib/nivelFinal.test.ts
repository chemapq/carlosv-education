// Combinación comprensión + expresión. Ejecutar: npm test
import assert from "node:assert/strict";
import { nivelFinal, rubricaHeuristica, type Rubrica } from "./nivelFinal";

const r = (b: number): Rubrica => ({
  adecuacion: { banda: b, evidencia: "" },
  coherencia: { banda: b, evidencia: "" },
  correccion: { banda: b, evidencia: "" },
  alcance: { banda: b, evidencia: "" },
});

// Sin redacción: el nivel final es el de comprensión.
assert.deepEqual(nivelFinal({ thetaComprension: -0.6, nivelComprension: "B1" }).nivel, "B1");
assert.equal(nivelFinal({ thetaComprension: -0.6, nivelComprension: "B1" }).revisar, false);

// Redacción que alcanza el nivel (bandas 2): se mantiene.
const igual = nivelFinal({ thetaComprension: -0.5, nivelComprension: "B1", rubrica: r(2) });
assert.equal(igual.nivel, "B1");
assert.equal(igual.revisar, false);

// Redacción excelente (3): sube ¾ de banda como mucho; solo cruza desde la parte alta del nivel.
assert.equal(nivelFinal({ thetaComprension: -0.5, nivelComprension: "B1", rubrica: r(3) }).nivel, "B1");
assert.equal(nivelFinal({ thetaComprension: -0.1, nivelComprension: "B1", rubrica: r(3) }).nivel, "B2");

// Redacción muy por debajo (0): desde B1 medio baja al borde inferior (B1.1) y pide revisión;
// desde B1 bajo cae a A2.
const bajo = nivelFinal({ thetaComprension: -0.5, nivelComprension: "B1", rubrica: r(0) });
assert.equal(bajo.subnivel, "B1.1");
assert.equal(bajo.revisar, true);
assert.equal(bajo.expresion, "A2");
assert.equal(nivelFinal({ thetaComprension: -0.8, nivelComprension: "B1", rubrica: r(0) }).nivel, "A2");

// Bandas fuera de rango se acotan.
assert.equal(nivelFinal({ thetaComprension: 0.5, nivelComprension: "B2", rubrica: r(9) }).mediaBandas, 3);

// Sin θ guardado se usa el centro de la banda del nivel de comprensión.
assert.equal(nivelFinal({ nivelComprension: "C1", rubrica: r(2) }).nivel, "C1");

// Heurística sin IA: texto de nivel B2 para objetivo B1 → bandas 3.
assert.equal(rubricaHeuristica("B2", "B1").alcance.banda, 3);
assert.equal(rubricaHeuristica("A1", "B2").coherencia.banda, 0);

console.log("nivelFinal: combinación OK");
