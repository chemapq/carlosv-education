// Gestor de grupos contra Postgres en memoria (PGlite). Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { reiniciarEsquema } from "./grupos/esquema";
import {
  actualizarPrograma, altasAbiertas, anadirPersona, anadirPlazo, anadirRequisito, bajaPersona, crearPrograma, csvPrograma, estadoParticipantes,
  guardarSalud, leerLineas, listarProgramas, pagoManual, personaPorId, personaPorToken, personasDeCuenta, programaPorClave, programaPublico,
  purgarPrograma, regenerarEnlace, registrarDocumento, renovarClave, revisarDocumento, saludDelGrupo,
} from "./grupos/datos";
import { altaStaff, registrar } from "./grupos/cuentas";
import { listarParticipantesZoho, listarProgramasZoho, vincularProgramaZoho } from "./grupos/api-zoho";
import { createUser, getUserByEmail } from "./db";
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

  // Cuentas: clave de inscripción, registro de alumno y familia, alta de profesor por CVE.
  const año = new Date().getFullYear();
  const v = await crearPrograma({ nombre: "Viaje cuentas", colegio: "Colegio C" });
  assert.match(v.clave_alta!, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(await programaPorClave(v.clave_alta!), null, "en borrador no admite registros");
  await actualizarPrograma(v.id, { estado: "abierto" });
  assert.equal((await programaPorClave(v.clave_alta!.toLowerCase().replace("-", " ")))?.id, v.id, "la clave admite minúsculas y espacios");
  const base = { clave: v.clave_alta!, password: "una-clave-larga", consentimiento: true };

  const adulta = await registrar({ ...base, tipo: "alumno", nombre: "Mary Jones", email: "mary@x.test", nacimiento: "1990-05-01" });
  assert.equal(adulta.user.role, "grupo");
  assert.deepEqual((await personasDeCuenta(adulta.user.id)).map((x) => [x.rol, x.menor]), [["participante", false]]);
  await assert.rejects(registrar({ ...base, tipo: "alumno", nombre: "Peque", email: "peque@x.test", nacimiento: `${año - 16}-01-01` }), /menor_registra_familia/);
  await assert.rejects(registrar({ ...base, tipo: "alumno", nombre: "Otra", email: "mary@x.test", nacimiento: "1990-05-01" }), /email_existe/);
  await assert.rejects(registrar({ ...base, tipo: "alumno", nombre: "Corta", email: "c@x.test", password: "corta", nacimiento: "1990-05-01" }), /clave_corta/);
  await assert.rejects(registrar({ ...base, clave: "AAAA-AAAA", tipo: "alumno", nombre: "X", email: "x@x.test", nacimiento: "1990-05-01" }), /clave_no_valida/);

  // Familia: su ficha apunta al hijo; el hijo de 15 años tiene su propio acceso.
  const fam = await registrar({ ...base, tipo: "familia", nombre: "Laura Pérez", email: "laura@x.test", hijo: { nombre: "Pablo Pérez", nacimiento: `${año - 15}-01-01`, email: "pablo@x.test", password: "otra-clave-larga" } });
  const [pf] = await personasDeCuenta(fam.user.id);
  assert.equal(pf.rol, "familia");
  const hijo = await getUserByEmail("pablo@x.test");
  const [ph] = await personasDeCuenta(hijo!.id);
  assert.equal(ph.rol, "participante");
  assert.equal(ph.menor, true);
  assert.equal(pf.participante_id, ph.id);
  // Un segundo hijo con la sesión ya abierta; menor de 14 no puede tener acceso propio.
  await assert.rejects(registrar({ ...base, tipo: "familia", nombre: "Laura", email: "", password: "", hijo: { nombre: "Bebé", nacimiento: `${año - 10}-01-01`, email: "bebe@x.test", password: "otra-clave-larga" } }, fam.user), /hijo_sin_cuenta_propia/);
  await registrar({ ...base, tipo: "familia", nombre: "", email: "", password: "", hijo: { nombre: "Lucía Pérez", nacimiento: `${año - 10}-01-01` } }, fam.user);
  assert.equal((await personasDeCuenta(fam.user.id)).length, 2, "una familia, dos hijos");

  // Revisión de awakelab#339: el registro no une papeles a cuentas ajenas ni deja cuentas a medias.
  await assert.rejects(registrar({ ...base, tipo: "familia", nombre: "Intruso", email: "intruso@x.test", hijo: { nombre: "Falso", nacimiento: `${año - 16}-01-01`, email: "mary@x.test", password: "otra-clave-larga" } }), /email_existe/);
  assert.equal(await getUserByEmail("intruso@x.test"), null, "la familia rechazada no deja cuenta");
  assert.equal((await personasDeCuenta(adulta.user.id)).length, 1, "a la cuenta de Mary no se le añade nada");
  await assert.rejects(registrar({ ...base, tipo: "alumno", nombre: "Menor", email: "menor@x.test", nacimiento: `${año - 12}-01-01` }), /menor_registra_familia/);
  assert.equal(await getUserByEmail("menor@x.test"), null, "el menor rechazado no deja cuenta");
  await assert.rejects(registrar({ ...base, tipo: "familia", nombre: "Otra", email: "otra@x.test", hijo: { nombre: "Peque", nacimiento: `${año - 10}-01-01`, email: "peque2@x.test", password: "otra-clave-larga" } }), /hijo_sin_cuenta_propia/);
  assert.equal(await getUserByEmail("otra@x.test"), null);

  // Profesor: lo da de alta CVE; en un segundo viaje reutiliza su cuenta; un email de otra cuenta no vale.
  const pr = await altaStaff(v.id, { rol: "profesor", nombre: "Ms. Brown", email: "brown@x.test", password: "provisional-123" });
  assert.equal(pr.ya_tenia_cuenta, false);
  const v2 = await crearPrograma({ nombre: "Segundo viaje", colegio: "Colegio C" });
  assert.equal((await altaStaff(v2.id, { rol: "directivo", nombre: "Ms. Brown", email: "brown@x.test" })).ya_tenia_cuenta, true);
  assert.equal((await personasDeCuenta((await getUserByEmail("brown@x.test"))!.id)).length, 2);
  await assert.rejects(altaStaff(v.id, { rol: "participante", nombre: "X", email: "y@x.test", password: "provisional-123" }), /rol/);
  await createUser({ email: "alumno-test@x.test", name: "A", role: "student", salt: "s", hash: "h", consent: true });
  await assert.rejects(altaStaff(v.id, { rol: "profesor", nombre: "A", email: "alumno-test@x.test", password: "provisional-123" }), /email_otra_cuenta/);

  // Clave nueva: la anterior deja de valer. Altas cerradas: tampoco admite registros.
  const nueva = await renovarClave(v.id);
  assert.equal(await programaPorClave(v.clave_alta!), null);
  assert.equal((await programaPorClave(nueva!))?.id, v.id);
  await actualizarPrograma(v.id, { cierre_altas: "2000-01-01" });
  assert.equal(await programaPorClave(nueva!), null);

  // API para Zoho: programas, ID de Zoho y participantes (leads) con contacto de la familia y sin salud.
  const progs = await listarProgramasZoho(null, 100, 0, "https://cve.test");
  const pv = progs.find((x) => x.id === v.id)!;
  assert.equal(pv.clave_inscripcion, nueva);
  assert.equal(pv.url_registro, "https://cve.test/grupos/registro");
  assert.equal(await vincularProgramaZoho("no-es-uuid", "Z1"), null);
  assert.equal((await vincularProgramaZoho(v.id, "ZOHO-77"))?.id_zoho, "ZOHO-77");
  const leads = await listarParticipantesZoho(null, "ZOHO-77", 100, 0);
  assert.deepEqual(leads.map((x) => x.nombre).sort(), ["Lucía Pérez", "Mary Jones", "Pablo Pérez"]);
  const pablo = leads.find((x) => x.nombre === "Pablo Pérez")!;
  assert.equal(pablo.menor, true);
  assert.equal(pablo.email, "pablo@x.test");
  assert.equal(pablo.con_cuenta, true);
  assert.equal(pablo.familia?.email, "laura@x.test");
  assert.equal(pablo.familia?.nombre, "Laura Pérez");
  assert.equal(pablo.semaforo !== null, true);
  const lucia = leads.find((x) => x.nombre === "Lucía Pérez")!;
  assert.equal(lucia.email, null, "menor sin acceso propio: el contacto es la familia");
  assert.equal(lucia.familia?.email, "laura@x.test");
  for (const k of ["alergias", "medicacion", "dieta", "salud"]) assert.ok(!(k in lucia), `sin ${k}`);
  assert.equal((await listarParticipantesZoho(null, v.id, 100, 0)).length, 3, "filtra también por nuestro id");
  const tras = new Date(Date.now() + 1000);
  assert.equal((await listarParticipantesZoho(new Date(Date.now() + 60_000), null, 100, 0)).length, 0);
  await new Promise((r) => setTimeout(r, 1100));
  await bajaPersona(v.id, lucia.id);
  const cambios = await listarParticipantesZoho(tras, null, 100, 0);
  assert.deepEqual(cambios.map((x) => [x.nombre, x.baja, x.semaforo]), [["Lucía Pérez", true, null]], "la baja vuelve a salir en ?desde=");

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
