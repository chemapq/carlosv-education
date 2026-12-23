# Gestor de grupos · Carlos V

Herramienta para que los colegios que viajan con sus grupos gestionen el programa completo en un solo sitio. Parte del documento funcional de Carlos V (septiembre de 2026) y del plan de `docs/PLAN.md` (apartado 3, unas 330 h).

**Pantallas ocultas (23/12/2026):** a producción sale solo el evaluador. `/admin/grupos`, `/grupos` y `/programa` redirigen y el botón de `/admin` no sale, también en QA. Para volver a enseñarlas: `NEXT_PUBLIC_GESTOR_GRUPOS=1` al compilar. La API y el enlace de grupo del test no cambian: dependen de `GRUPOS_ACTIVO`.

**Estado (6/12/2026):** MVP en QA con cuentas por rol (4/12) y API para Zoho (6/12). Producción no lo tiene: todo el gestor está detrás de `GRUPOS_ACTIVO=1`, que solo está en el `.env` de QA. Sin esa variable las rutas responden 404, las páginas dicen «no disponible» y las tablas `g_*` no se crean.

## Qué hay

| Bloque del plan | Qué hace | Dónde |
| --- | --- | --- |
| G2 Modelo de datos y API | Programas, requisitos, plazos, personas, documentos, salud, agenda y avisos (tablas `g_*`) | `lib/grupos/esquema.ts`, `lib/grupos/datos.ts`, `app/api/admin/grupos`, `app/api/grupos` |
| G3 Landing pública | Información general del viaje en `/programa/<código>`, cuando CVE la publica | `app/programa/[codigo]` |
| G4 Acceso por roles | Cuentas por rol (ver «Cuentas y roles»): CVE con su cuenta de admin; profesor y directivo con la cuenta que les crea CVE; alumno mayor de edad y familia se registran con la clave de inscripción. Los enlaces personales siguen valiendo | `lib/grupos/cuentas.ts`, `lib/grupos/acceso.ts`, `/acceder`, `/grupos/registro`, `/grupos/entrar/<token>` |
| G5 Ficha del participante | Lista de documentos con subida (PDF, JPG o PNG, hasta 10 MB) y estado | `/grupos` |
| G6 Panel del profesor | Semáforo, buscador, filtros, CSV, avisos, altas y bajas hasta la fecha de cierre | `/grupos` |
| G7 Pagos | Plazos por participante; pago con PayPal (ya integrado) o cobro manual que apunta CVE | `/api/grupos/pago`, `pagos` (producto `grupo_plazo`) |
| G8 Avisos y agenda | Avisos en la app (registro de comunicaciones) y agenda del viaje | `/grupos`, `/admin/grupos/<id>` |
| G9 Salud | Alergias, medicación y dieta con consentimiento expreso; en menores, solo la familia | `/api/grupos/salud` |
| Panel de CVE | Programas, clave de inscripción, cuentas de profesores y directivos, personas y enlaces, alta masiva, validación de documentos, plazos, agenda, avisos, archivo y purga | `/admin/grupos` |
| API para Zoho | Programas y participantes (los leads) con `?desde=`, y el ID de Zoho en cada programa. Misma clave y mismo estilo que la API del evaluador | `lib/grupos/api-zoho.ts`, `/api/v1/grupos/*`, contrato en `/api/v1/openapi.json` |

**Fuera del MVP en QA:** conciliación con el ERP, Flywire, envío de correos. Zoho lee por API, pero la integración del lado de Zoho la hace Leo.

## Decisiones provisionales (apartado 13 del documento funcional)

Las tomé para poder construir; cada una se cambia sin rehacer el gestor. **Carlos V tiene que confirmarlas o corregirlas.**

| # | Pregunta | Decisión provisional |
| --- | --- | --- |
| 1 | ¿Zoho o ERP crea el identificador maestro? | Mientras no hay Zoho, CVE crea el programa en el gestor, con un código propio. Hay un campo `id_zoho` para enlazarlo cuando se decida. |
| 2 | ¿Quién da de alta o de baja participantes y hasta cuándo? | CVE siempre. El profesor responsable, hasta la fecha de cierre de altas del programa. El directivo solo consulta. |
| 3 | ¿Cómo acceden las familias de menores? | Cada participante menor tiene un enlace de familia propio, que CVE entrega a los padres. La familia ve lo mismo que el participante y es la única que rellena la salud. |
| 4 | ¿Qué documentos son obligatorios y quién los valida? | Se configuran por programa (obligatorio u opcional, con fecha límite). Los valida o rechaza CVE, con motivo. |
| 5 | ¿Qué información sensible ve el profesor? | El estado de documentos, pagos y salud de cada participante, y las alergias, medicación y dieta consentidas (seguridad en el viaje). No ve los ficheros (pasaportes) ni las observaciones de salud. |
| 6 | ¿La pasarela cobra a CVE? ¿Conciliación con el ERP? | Cobra Carlos V con su PayPal. La conciliación queda fuera del MVP: el CSV y la tabla `pagos` tienen lo necesario. |
| 7 | ¿Pagos parciales, devoluciones y cambios? | Plazos por participante, cada uno pagable aparte. Las devoluciones y cambios los gestiona CVE fuera y apunta los cobros manuales. |
| 8 | ¿Usuarios sin email propio? | El acceso es por enlace personal, sin email ni contraseña; el email es opcional. |
| 9 | ¿Qué de alojamiento y transporte se publica y cuándo? | Nada en la landing pública. En la zona privada, cuando CVE marca «alojamiento visible». La agenda, actividad a actividad. |
| 10 | ¿Qué sigue disponible tras el regreso? | Hasta que CVE archiva el programa (propuesta: 90 días después del regreso). Al archivar se cortan los accesos; la purga borra documentos y salud y deja pagos y nombres. |
| 11 | ¿Idiomas del MVP? | Español e inglés para profesores, participantes y familias; el panel de CVE, en español. |
| 12 | ¿Qué sistema envía emails y guarda el registro? | En el MVP no hay correo: avisos dentro de la app, que quedan como registro. Cuando se decida (Zoho u otro), se añade el envío. |

**Pendiente aparte:** el anexo de datos de salud de menores necesita revisión legal (el texto de consentimiento es provisional).

## Cuentas y roles (4/12/2026, provisional: lo decidió Awakelab para contrastarlo con Carlos V)

Además de los enlaces personales (que siguen funcionando), cada rol puede entrar con su cuenta: email y contraseña en `/acceder`.

| Quién | Cómo consigue la cuenta |
| --- | --- |
| Superadmin | Existe uno; se cambia su contraseña con `sudo carlosv-clave-superadmin qa\|prod` en el servidor. |
| Admin (equipo de Carlos V) | Solo lo crea el superadmin (panel /admin, «Usuarios»). |
| Profesor y directivo | Los da de alta un admin en /admin/grupos/<programa>, «Personas», con una contraseña provisional que cambian en su panel. |
| Alumno mayor de edad | Se registra solo en `/grupos/registro` con la clave de inscripción del programa. |
| Familia | Se registra sola con la misma clave y da de alta a su hijo o hija. Si el hijo tiene 14 años o más, puede tener su propio acceso (opcional). Con la sesión abierta añade más hijos. |

Decisiones tomadas:

1. **Una sola base de usuarios** (`users`). Las cuentas del gestor llevan `role = 'grupo'`: no son alumnos del test, no van al /panel del evaluador ni salen en la API de Zoho. El papel en cada viaje (profesor, directivo, participante, familia) está en `g_personas.rol`, unido a la cuenta por `g_personas.user_id`. Una cuenta puede tener varios papeles (un profesor con dos viajes, una familia con dos hijos): el panel deja elegir cuál se ve.
2. **Clave de inscripción por programa** (`g_programas.clave_alta`, del tipo `ABCD-2345`). CVE la pasa al colegio, que la reparte a alumnos y familias. Solo vale si el programa no está en borrador y las altas siguen abiertas; CVE puede generar otra y la anterior deja de valer. Es distinta del código de la landing pública. Si alguien ajeno se registra con ella, CVE o el profesor lo dan de baja.
3. **Menores**: un alumno menor de 18 no se registra solo, lo registra su familia (así la familia rellena la salud, como en la decisión 3). Desde los 14 años puede tener su propio acceso, que la familia crea en el mismo formulario (LOPDGDD, art. 7). Por debajo de 14, solo entra la familia.
4. **Un email, un tipo de cuenta**: un email que ya es de un alumno del test o de un admin no puede usarse para el gestor.
5. **Contraseñas** de al menos 10 caracteres. Sin correo todavía (decisión 12): si alguien olvida la suya, un admin la restablece en /admin, «Usuarios», o le genera un enlace personal.

Para contrastar con Carlos V: si la clave por programa les vale o prefieren que CVE cargue antes la lista de alumnos y solo esos puedan registrarse; si un alumno de 16 o 17 años debe poder registrarse solo; y si se retiran los enlaces personales cuando todos tengan cuenta.

## Conexión con Zoho (6/12/2026)

Dos sentidos. **Zoho puede consultar nuestra API** (abajo) y, desde el 10/12/2026, **la app escribe en Zoho** (siguiente apartado), como el evaluador. Del lado de Zoho no se llegó a hacer la importación por API, así que la escritura desde la app es la vía principal.

```mermaid
flowchart LR
  A[Alumnos y familias<br/>registro con la clave] -->|alta, documentos, pagos, salud| G[Gestor de grupos<br/>instancia AWS de Awakelab]
  C[CVE · profesor] -->|programas, altas, validaciones| G
  G --> DB[(Postgres)]
  Z[Zoho CRM<br/>Carlos V · Leo] -->|"GET /api/v1/grupos/programas?desde=<br/>GET /api/v1/grupos/participantes?desde="| G
  Z -->|"PUT /api/v1/grupos/programas/{id}/zoho<br/>(ID de su ficha)"| G
  Z -->|"GET /api/v1/pagos?desde=<br/>(producto grupo_plazo)"| G
```

**Acceso:** la misma clave que el evaluador, en la cabecera `Authorization: Bearer <ZOHO_API_KEY>`. Sin clave, 401. Donde el gestor no está activo (hoy, producción), 404. El contrato completo está en `/api/v1/openapi.json`, en la sección «Gestor de grupos».

| Llamada | Para qué |
| --- | --- |
| `GET /api/v1/grupos/programas?desde=` | Viajes nuevos o con cambios: colegio, destino, fechas, estado, número de participantes, clave de inscripción y enlace de registro. |
| `PUT /api/v1/grupos/programas/{id}/zoho` `{"id_zoho": "..."}` | Zoho guarda en el programa el ID de su ficha (oportunidad o presupuesto de grupo). `null` lo quita. |
| `GET /api/v1/grupos/participantes?desde=&programa=` | Los leads: cada participante con su contacto (o el de su familia si es menor), si tiene cuenta, si está de baja, semáforo, lo que le falta, resumen de documentos y de pagos, y si la salud está completada. `programa` admite nuestro id o el ID de Zoho. |
| `GET /api/v1/pagos?desde=` | Cada cobro, uno a uno. Los del gestor llevan `producto = grupo_plazo` y en `detalle` el programa, el participante y el plazo. |

**Cómo importar (recomendado):**
1. Cada cierto tiempo (por ejemplo, cada 15 minutos), pedir `programas` y `participantes` con `?desde=` igual a la mayor fecha `actualizado` recibida la vez anterior, y paginar mientras `hay_mas` sea `true`.
2. Programa nuevo: crear o buscar su ficha en Zoho y guardar el ID con el `PUT`. A partir de ahí, filtrar con `?programa=<ID de Zoho>`.
3. Participante: crear o actualizar el lead por `id`, que no cambia nunca. Si es menor, el contacto es `familia`. Con `baja = true`, cerrar el lead.
4. Pagos: conciliar con `/pagos` por `detalle.participante`.

**Qué nunca sale por la API:** datos de salud (solo `salud_completada`), ficheros, contraseñas, enlaces personales y fechas de nacimiento (el registro solo guarda si es menor).

**Para producción:** activar el gestor (`GRUPOS_ACTIVO=1`) por el flujo de QA. La clave de la API ya existe en producción (`ZOHO_API_KEY`) y es la misma que usa el evaluador.

## Escritura en Zoho (10/12/2026)

`lib/grupos/zoho.ts`, con el mismo cliente, credenciales y entornos que el evaluador (`lib/zoho.ts`; en QA, el sandbox). Sin credenciales `ZOHO_CRM_*` no hace nada.

| En el gestor | En Zoho | Cuándo |
| --- | --- | --- |
| Programa | Presupuesto de grupo (`Quotes`). CVE pone en «Presupuesto de Zoho» el ID del registro o su «ID presupuesto»; la app comprueba que existe y guarda los dos (`g_programas.id_zoho`, `zoho_presupuesto`). Si el programa no tiene fechas, toma `Fecha_de_llegada` y `Fecha_de_finalizacion`. | Al guardar un presupuesto nuevo (panel de CVE o `PUT /api/v1/grupos/programas/{id}/zoho`), o la primera vez que alguien entra con el enlace del presupuesto (`?grupo=<ID del presupuesto>`, campo «Enlace de evaluador»: [ZOHO_ENLACE_EVALUADOR.md](ZOHO_ENLACE_EVALUADOR.md)) |
| Participante | Persona (`Contacts`): `Presupuestos` (lookup), `ID_presupuesto_grupo`, `Canal = B2B`; al crearla, nombre, email y `Lead_Source` = «App Carlos V Education». Nota en la ficha con el viaje. Su email propio queda B2B en la web (sin cursos ni pago). | Alta, enlace renovado, documento revisado |
| Pasaporte, normas | `Escaneado_de_pasaporte`, `Normas_Firmadas` = `true` cuando el documento se valida. Solo se marcan, nunca se desmarcan (un comercial pudo marcarlas a mano). **Provisional:** se reconoce el requisito por su nombre («pasaporte», «normas»). | Documento revisado |
| Familia | Persona con el nombre y email de su cuenta, y una nota en el participante con su nombre e ID. No se usa el campo `Tutor`: en Zoho solo admite Personas con la casilla `Tutor_legal`, que no está en uso, y ninguna Persona de producción lo tiene relleno (revisado el 11/12/2026). | Cuando la familia tiene cuenta |
| Profesor, directivo | Persona con una nota del viaje. **Pendiente (Paco):** si van como `Persona_de_contacto` del presupuesto o `Nombre_responsable` de cada participante. | Alta |
| Baja | Se quitan `Presupuestos` e `ID_presupuesto_grupo` (solo si siguen siendo los de este viaje), etiqueta «Baja grupo» y nota. `Canal` se queda en B2B. Si vuelve (CVE le renueva el enlace), recupera el presupuesto, se le quita la etiqueta y nota «Vuelve al viaje». **Provisional, a confirmar con Paco.** Archivar el programa no es una baja. | Baja, vuelta |
| Cobro de un plazo (PayPal o manual) | Registro en `Cobros`: `Presupuesto`, `Nombre_de_Participante`, `Importe_de_Cobro`, `Fecha_de_Cobro`, `Forma_de_pago_Cobros` (PayPal / Manual), `ID_presupuesto`, `Obs` (viaje, plazo, referencia). Una sola vez por pago (`g_zoho_cobros`): se apunta «enviando» antes de crearlo y, si el envío se cortó a medias, antes de crear otro se busca entre los últimos cobros de Zoho el que lleva su referencia. | Pago cobrado |

**Identificación.** Los menores no tienen email y las familias comparten uno, así que la Persona se busca solo la primera vez y su ID queda en `g_personas.id_zoho`. Cascada: 1) Persona del mismo presupuesto con el mismo nombre (el comercial pudo cargar la lista); 2) mismo email y mismo nombre. Si hay varias posibles, o un lead sin convertir con ese email y nombre, se crea la Persona con la etiqueta «Posible duplicado» y las coincidencias en `Description` (opción B, como el evaluador).

**Nombre y apellidos.** El gestor tiene un solo campo de nombre: con 3 palabras o más, las dos últimas van a `Last_Name` («Ana María García López» → «Ana María» + «García López»). Provisional hasta separar nombre y apellidos (propuesta a Santiago).

**Sin presupuesto vinculado no se envía nada.** Al vincularlo se envían todas las personas y los cobros que ya había.

**Cola** (`g_zoho_cola`): cada cambio apunta solo qué enviar (tipo e id), y los datos se leen al enviar: un reintento nunca manda algo viejo y la cola no guarda datos personales. Mismas esperas que el evaluador (1, 5, 15, 30 min y cada hora, hasta 24 intentos); un 400 o un presupuesto que no existe quedan `fallido` al momento. El panel del programa muestra el presupuesto vinculado y los envíos pendientes o fallidos.

```sql
select tipo, ref, estado, intentos, ultimo_error, proximo from g_zoho_cola order by id;
```

**Nunca se envía:** salud, ficheros, contraseñas, enlaces personales, avisos ni agenda.

**Comprobar un Zoho (solo lectura):** `npx tsx scripts/zoho-grupos-comprobar.ts [ID presupuesto]` (lee `.env.local`).

**Prueba en el sandbox (11/12/2026)**, `npx tsx scripts/zoho-grupos-prueba-sandbox.ts` (escribe en el sandbox; se niega si `ZOHO_CRM_API_URL` no es el sandbox; base local en memoria). Crea o reutiliza el presupuesto de prueba «PRUEBA gestor de grupos (Awakelab)», `ID_presupuesto` 990001, y recorre alta, familia, profesor, pasaporte validado, cobro manual y baja. Resultado: todo llega a Zoho y una segunda ejecución reutiliza las mismas Personas (sin duplicados). Dos hallazgos ya resueltos en el código:
- La búsqueda de Zoho no ve enseguida los registros nuevos: un presupuesto recién creado no salía buscando por su número. Si no aparece, se miran los 1000 presupuestos modificados más recientemente (lectura de la lista, sin índice). Lo mismo puede pasar al buscar Personas recién creadas por el comercial: entonces se crearía una Persona nueva.

## Enlaces de cada programa (11/12/2026)

Cada programa tiene, además de los enlaces personales, dos enlaces para repartir al colegio o la agencia. Los dos se copian en `/admin/grupos/<id>`:

- **Test de nivel:** `/test-adaptativo?grupo=<código>`. No pregunta si viene con un grupo; el lead llega a Zoho con Canal B2B y el grupo y su presupuesto en la descripción, y la web no le ofrece cursos ni pago. Detalle en el README («Enlace del grupo»).
- **Inscripción:** `/grupos/registro?clave=<clave de inscripción>`. La clave ya viene escrita; si se genera otra, el enlace anterior deja de valer.

Solo funcionan con el programa abierto o cerrado. Un mismo programa sirve para un colegio o para una agencia: si una agencia necesita un enlace para varios viajes, hoy hay que darle el de cada programa.

## Matriz de permisos

| | CVE | Profesor | Directivo | Participante | Familia |
| --- | --- | --- | --- | --- | --- |
| Crear y editar programas, requisitos, plazos, agenda | Sí | No | No | No | No |
| Alta y baja de participantes | Sí | Hasta el cierre | No | No | No |
| Generar enlaces | Sí | Al dar de alta | No | No | No |
| Ver el estado del grupo y descargar CSV | Sí | Sí | Sí | No | No |
| Validar documentos | Sí | No | No | No | No |
| Subir documentos | No | No | No | Los suyos | Los de su hijo o hija |
| Ver ficheros | Sí | No | No | Los suyos | Los de su hijo o hija |
| Pagar | Apunta cobros | No | No | Los suyos | Los de su hijo o hija |
| Salud | Ve lo consentido | Ve alergias, medicación y dieta consentidas | Igual que el profesor | La suya, si es mayor de edad | La de su hijo o hija |
| Avisos | A todos | A participantes | Lee | Lee | Lee |

## Datos y seguridad

- Cuentas: contraseñas con scrypt (como el resto de la app), de al menos 10 caracteres; la sesión es la cookie `cve_session` de la app. La clave de inscripción tiene 8 caracteres de un alfabeto de 31 (unos 850.000 millones de combinaciones), solo vale con el programa abierto y CVE puede cambiarla.
- Enlaces: token aleatorio de 192 bits; en la base solo su hash SHA-256. Un enlace nuevo invalida el anterior; la baja y el archivo los cortan.
- Sesión: cookie `cve_grupo` firmada con `AUTH_SECRET`, 60 días, `HttpOnly`.
- Ficheros: en `GRUPOS_DIR` (por defecto junto a la base de PGlite; en el servidor, `/var/lib/carlosv-education/grupos`), permisos 600, fuera de lo público. El tipo se comprueba por el contenido, no por la extensión. Se sirven solo a CVE y al propio participante o su familia.
- Salud: categoría especial; sin consentimiento expreso no se guarda.
- Todo vive en la instancia de AWS: nada sale a servicios externos salvo el pago (PayPal).

## Cómo probarlo en QA

1. Entrar en `/admin` con una cuenta de administración de QA y abrir «Gestor de grupos».
2. Crear un programa, añadir documentos que se piden, plazos y agenda.
3. Dar de alta un profesor y participantes (alta masiva). Copiar los enlaces que aparecen.
4. Abrir cada enlace en otro navegador o en una ventana privada: `/grupos` muestra el panel según el rol.
5. Pago: en QA PayPal va en modo sandbox; también se puede apuntar un cobro manual desde CVE.
6. Cuentas: en el programa, «Generar» la clave de inscripción y registrarse en `/grupos/registro` como alumno mayor de edad o como familia. El profesor o el directivo se crean en «Personas» con contraseña provisional y entran por `/acceder`.
7. API para Zoho: `curl -H "Authorization: Bearer <clave de QA>" https://qa.test.carlosveducation.es/api/v1/grupos/participantes`.
