// Reglas de la integración con Zoho. Ejecutar: npm run test:zoho
import assert from "node:assert/strict";
import { esComercial, partirNombre, filasConNuevoTest, nivelMcer, cambiosLead } from "./zoho.ts";

// B2B: Persona con presupuesto de grupo → sin información comercial.
assert.equal(esComercial("Contacts", { ID_presupuesto_grupo: "PG-123" }), false);
assert.equal(esComercial("Contacts", { ID_presupuesto_grupo: null }), true);
assert.equal(esComercial("Leads", { Canal: "B2B" }), false);
assert.equal(esComercial("Leads", { Canal: "B2C" }), true);

// Last_Name siempre relleno.
assert.deepEqual(partirNombre("Ana", "López"), { First_Name: "Ana", Last_Name: "López" });
assert.deepEqual(partirNombre("Ana María López"), { First_Name: "Ana", Last_Name: "María López" });
assert.deepEqual(partirNombre("Ana"), { First_Name: "Ana", Last_Name: "Ana" });
assert.equal(partirNombre("", "").Last_Name, "Sin apellidos");

// Subformulario: se conservan las filas existentes (solo id) y se añade la nueva.
const cert = { id: "1", Idioma: "Inglés", Nivel_idioma: "C1", Certificaci_n_oficial: true };
const b1 = { id: "2", Idioma: "Español", Nivel_idioma: "B1", Fecha_test_evaluaci_n: "2026-09-02" };
const nueva = { Idioma: "Español", Nivel_idioma: "B2", Fecha_test_evaluaci_n: "2026-09-30" };
assert.deepEqual(filasConNuevoTest([cert, b1], nueva), [{ id: "1" }, { id: "2" }, nueva]);
assert.deepEqual(filasConNuevoTest([], nueva), [nueva]);
// El mismo test dos veces (p. ej. /api/leads y /api/profile a la vez) no duplica.
assert.equal(filasConNuevoTest([{ id: "3", ...nueva }], nueva), null);

// Lead existente: sin apellidos explícitos no se tocan los nombres (no pisar "Gómez" con "Luis").
assert.deepEqual(cambiosLead({ email: "x", name: "Luis" }), {});
assert.deepEqual(cambiosLead({ email: "x", name: "Luis", lastName: "Gómez", country: "Francia" }), { Last_Name: "Gómez", First_Name: "Luis", Pais_actual: "Francia" });

assert.equal(nivelMcer("b1+"), "B1");
assert.equal(nivelMcer("C2"), "C2");
assert.equal(nivelMcer(""), null);
assert.equal(nivelMcer("?"), null);

console.log("zoho: reglas OK");
