// Gestor de grupos contra Postgres en memoria (PGlite). Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { reiniciarEsquema } from "./grupos/esquema";
import {
  actualizarPrograma, altasAbiertas, anadirPersona, anadirPlazo, anadirRequisito, bajaPersona, crearPrograma, csvPrograma, estadoParticipantes,
  guardarSalud, leerLineas, listarProgramas, pagoManual, personaPorId, personaPorToken, programaPublico, purgarPrograma, regenerarEnlace,
  registrarDocumento, revisarDocumento, saludDelGrupo,
} from "./grupos/datos";
import { tipoReal } from "./grupos/ficheros";
import { firmarDatos, leerFirmado } from "./auth";

usarBaseDePrueba();
reiniciarEsquema();

(async () => {
  // Programa y landing pública (solo con landing_publica, y sin alojamiento).
  const p = await crearPrograma({ nombre: "Madrid Spring Trip 2027", colegio: "Lincoln High School", fecha_inicio: "2027-03-10", fecha_fin: "2027-03-20" });
  assert.match(p.codigo, /^madrid-spring-trip-2027-[0-9a-f]{4}$/);
  await assert.rejects(crearPrograma({ nombre: "Sin colegio" }), /faltan_datos/);
  assert.equal(await programaPublico(p.codigo), null, "sin publicar no se ve");
  await actualizarPrograma(p.id, { landing_publica: true, alojamiento: "Hotel X", descripcion: "Una semana en Madrid" });
  const pub = await programaPublico(p.codigo);
  assert.equal(pub?.descripcion, "Una semana en Madrid");
  assert.ok(!("alojamiento" in pub!), "el alojamiento no sale en la landing pública");

  // Personas: el participante menor trae su acceso de familia; el enlace se guarda como hash.
  const prof = await anadirPersona(p.id, { rol: "profesor", nombre: "Ms. Smith", email: "smith@lincoln.test" });
  const ana = await anadirPersona(p.id, { rol: "participante", nombre: "Ana García", menor: true });
  assert.ok(ana.familia, "menor = acceso de familia");
  assert.equal(ana.familia!.persona.participante_id, ana.persona.id);
  const [fila] = await query(`select token_hash from g_personas where id = $1`, [ana.persona.id]);
  assert.notEqual(fila.token_hash, ana.token, "no se guarda el token en claro");
  assert.equal((await personaPorToken(ana.token))?.id, ana.persona.id);
  assert.equal(await personaPorToken("token-que-no-existe-aaaaaaaa"), null);
  await assert.rejects(anadirPersona(p.id, { rol: "participante", nombre: "X", email: "no-es-email" }), /email/);

  // Nuevo enlace: el viejo deja de valer.
  const nuevo = await regenerarEnlace(p.id, ana.persona.id);
  assert.equal(await personaPorToken(ana.token), null);
  assert.equal((await personaPorToken(nuevo!))?.id, ana.persona.id);

  // Alta masiva.
  const lineas = leerLineas("Luis Pérez; ; sí\nMary Jones; mary@x.test; no\n\n  ");
  assert.deepEqual(lineas, [
    { nombre: "Luis Pérez", email: null, menor: true },
    { nombre: "Mary Jones", email: "mary@x.test", menor: false },
  ]);
  const luis = await anadirPersona(p.id, { rol: "participante", ...lineas[0] });
  const mary = await anadirPersona(p.id, { rol: "participante", ...lineas[1] });
  assert.equal(mary.familia, undefined, "adulto sin acceso de familia");

  // Requisitos y plazos → semáforo.
  const pasaporte = await anadirRequisito(p.id, { nombre: "Pasaporte", fecha_limite: "2000-01-01" });
  await anadirRequisito(p.id, { nombre: "Foto", obligatorio: false });
  const reserva = await anadirPlazo(p.id, { concepto: "Reserva", importe: 300, vence: "2000-01-01" });
  await anadirPlazo(p.id, { concepto: "Resto", importe: 900, vence: "2999-01-01" });
  await assert.rejects(anadirPlazo(p.id, { concepto: "Gratis", importe: 0 }), /faltan_datos/);

  let est = await estadoParticipantes(p.id);
  assert.equal(est.length, 3);
  const anaE = est.find((e) => e.id === ana.persona.id)!;
  assert.equal(anaE.semaforo, "rojo", "pasaporte y reserva vencidos");
  assert.equal(anaE.docs.obligatorios, 1);
  assert.equal(anaE.pagos.total, 1200);
  assert.equal(anaE.pagos.vencido, 300);
  assert.ok(anaE.pendientes.includes("doc:Pasaporte") && anaE.pendientes.includes("salud"));

  // Documento subido → validado; cobro manual; salud con consentimiento.
  const doc = await registrarDocumento({ participante_id: ana.persona.id, requisito_id: pasaporte.id, fichero: "x.pdf", nombre: "pass.pdf", mime: "application/pdf", bytes: 10, subido_por: ana.persona.id });
  const otro = await crearPrograma({ nombre: "Otro", colegio: "Otro colegio" });
  assert.equal(await revisarDocumento(otro.id, doc.id, "validado", null, "CVE"), false, "no se valida desde otro programa");
  assert.equal(await revisarDocumento(p.id, doc.id, "validado", null, "CVE"), true);
  await pagoManual(p.id, ana.persona.id, reserva.id, 300, "transferencia", "CVE");
  await pagoManual(p.id, ana.persona.id, reserva.id + 1, 900, null, "CVE");
  await assert.rejects(guardarSalud(ana.persona.id, { alergias: "Frutos secos" }, "x"), /consentimiento/);
  await guardarSalud(ana.persona.id, { alergias: "Frutos secos", consentimiento: true }, ana.familia!.persona.id);
  est = await estadoParticipantes(p.id);
  assert.equal(est.find((e) => e.id === ana.persona.id)!.semaforo, "verde");
  assert.equal(est.find((e) => e.id === luis.persona.id)!.semaforo, "rojo");

  // El profesor ve solo la salud consentida.
  const sg = await saludDelGrupo(p.id);
  assert.equal(sg.length, 1);
  assert.equal(sg[0].alergias, "Frutos secos");

  // CSV sin datos de salud y sin fórmulas ejecutables.
  await anadirPersona(p.id, { rol: "participante", nombre: "=HYPERLINK(\"http://x\")" });
  const csv = await csvPrograma(p.id);
  assert.ok(csv.includes("Ana García") && !csv.includes("Frutos secos"));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`), "la fórmula queda como texto");

  // Un enlace nuevo cambia el hash al que va atada la cookie (las sesiones viejas caen).
  const antes = (await personaPorId(mary.persona.id))!.token_hash;
  await regenerarEnlace(p.id, mary.persona.id);
  assert.notEqual((await personaPorId(mary.persona.id))!.token_hash, antes);

  // Altas: abiertas sin fecha de cierre; cerradas al pasar la fecha.
  assert.equal(altasAbiertas((await actualizarPrograma(p.id, { cierre_altas: "2999-01-01" }))!), true);
  assert.equal(altasAbiertas((await actualizarPrograma(p.id, { cierre_altas: "2000-01-01" }))!), false);

  // Baja: pierde el acceso él y su familia.
  await bajaPersona(p.id, luis.persona.id);
  assert.equal(await personaPorToken(luis.token), null);
  assert.equal(await personaPorToken(luis.familia!.token), null);

  // Archivar corta los accesos; purgar borra documentos y salud.
  assert.equal(await purgarPrograma(p.id), false, "solo archivados");
  await actualizarPrograma(p.id, { estado: "archivado" });
  assert.equal(await personaPorId(prof.persona.id), null, "programa archivado: sin acceso");
  assert.equal(await purgarPrograma(p.id), true);
  const [{ n }] = await query(`select count(*)::int as n from g_documentos d join g_personas x on x.id = d.participante_id where x.programa_id = $1`, [p.id]);
  assert.equal(n, 0);
  assert.equal((await saludDelGrupo(p.id)).length, 0);
  assert.equal((await listarProgramas())[0].nombre, "Otro", "los archivados al final");

  // Cookie firmada y tipos de fichero por su contenido.
  const tok = firmarDatos({ pid: "abc" }, 60);
  assert.equal(leerFirmado<{ pid: string }>(tok)?.pid, "abc");
  assert.equal(leerFirmado(tok.slice(0, -2) + "xx"), null, "firma alterada");
  assert.equal(tipoReal(Buffer.from("%PDF-1.7 ...")), "application/pdf");
  assert.equal(tipoReal(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(tipoReal(Buffer.from("<html>")), null);

  console.log("grupos: gestor OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
