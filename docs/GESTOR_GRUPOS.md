# Gestor de grupos · Carlos V

Herramienta para que los colegios que viajan con sus grupos gestionen el programa completo en un solo sitio. Parte del documento funcional de Carlos V (septiembre de 2026) y del plan de `docs/PLAN.md` (apartado 3, unas 330 h).

**Estado (1/12/2026):** MVP en QA, sin Zoho. Producción no lo tiene: todo el gestor está detrás de `GRUPOS_ACTIVO=1`, que solo está en el `.env` de QA. Sin esa variable las rutas responden 404, las páginas dicen «no disponible» y las tablas `g_*` no se crean.

## Qué hay

| Bloque del plan | Qué hace | Dónde |
| --- | --- | --- |
| G2 Modelo de datos y API | Programas, requisitos, plazos, personas, documentos, salud, agenda y avisos (tablas `g_*`) | `lib/grupos/esquema.ts`, `lib/grupos/datos.ts`, `app/api/admin/grupos`, `app/api/grupos` |
| G3 Landing pública | Información general del viaje en `/programa/<código>`, cuando CVE la publica | `app/programa/[codigo]` |
| G4 Acceso por roles | CVE con su cuenta de admin; profesor, directivo, participante y familia con enlace personal | `lib/grupos/acceso.ts`, `/grupos/entrar/<token>` |
| G5 Ficha del participante | Lista de documentos con subida (PDF, JPG o PNG, hasta 10 MB) y estado | `/grupos` |
| G6 Panel del profesor | Semáforo, buscador, filtros, CSV, avisos, altas y bajas hasta la fecha de cierre | `/grupos` |
| G7 Pagos | Plazos por participante; pago con PayPal (ya integrado) o cobro manual que apunta CVE | `/api/grupos/pago`, `pagos` (producto `grupo_plazo`) |
| G8 Avisos y agenda | Avisos en la app (registro de comunicaciones) y agenda del viaje | `/grupos`, `/admin/grupos/<id>` |
| G9 Salud | Alergias, medicación y dieta con consentimiento expreso; en menores, solo la familia | `/api/grupos/salud` |
| Panel de CVE | Programas, datos, personas y enlaces, alta masiva, validación de documentos, plazos, agenda, avisos, archivo y purga | `/admin/grupos` |

**Fuera del MVP en QA:** Zoho (identificador maestro y lectura por API), conciliación con el ERP, Flywire, envío de correos.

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

- Enlaces: token aleatorio de 192 bits; en la base solo su hash SHA-256. Un enlace nuevo invalida el anterior; la baja y el archivo los cortan.
- Sesión: cookie `cve_grupo` firmada con `AUTH_SECRET`, 60 días, `HttpOnly`.
- Ficheros: en `GRUPOS_DIR` (QA: `/datos/grupos`), permisos 600, fuera de lo público. El tipo se comprueba por el contenido, no por la extensión. Se sirven solo a CVE y al propio participante o su familia.
- Salud: categoría especial; sin consentimiento expreso no se guarda.
- Todo vive en la instancia de AWS: nada sale a servicios externos salvo el pago (PayPal).

## Cómo probarlo en QA

1. Entrar en `/admin` con una cuenta de administración de QA y abrir «Gestor de grupos».
2. Crear un programa, añadir documentos que se piden, plazos y agenda.
3. Dar de alta un profesor y participantes (alta masiva). Copiar los enlaces que aparecen.
4. Abrir cada enlace en otro navegador o en una ventana privada: `/grupos` muestra el panel según el rol.
5. Pago: en QA PayPal va en modo sandbox; también se puede apuntar un cobro manual desde CVE.
