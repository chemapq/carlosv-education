# Carlos V · Plan de trabajo

Fuentes: correo de Davide Campione (23/9), documento "Digitalización: Test de Nivel", documento funcional del Gestor de grupos (sept. 2026), briefing de Valle (30/9), reunión interna del 1/10 (Valle, Leo, Santiago), su informe y su lista de tareas. Actualizado: 1/10/2026.

## Decisiones ya tomadas

| Decisión | Quién | Fuente |
| --- | --- | --- |
| **Zoho consulta nuestra API; nosotros no escribimos en Zoho.** Los datos de nuestras apps viven en nuestra base de datos y Zoho los importa a demanda. Si más adelante quieren avisos en tiempo real, webhooks hacia Zoho | Leo con Paco (técnico Zoho de CV) | Reunión 1/10, min 23 y 46 |
| Base de datos: el **Postgres de Leo**, en la misma red que nuestra instancia | Leo | Reunión 1/10, min 25 |
| Todo se monta en **nuestra instancia AWS**, no en el Vercel de Rodrigo | Santiago y Leo | Reunión 1/10, min 14-16 |
| Dominio: **subdominio de Carlos V** apuntando a nuestra IP (p. ej. `evaluador.carlosveducation.com`) | Leo | Reunión 1/10, min 26 |
| Evaluador fase 1: **solo Evaluación y Orientación**. Acreditación y Rutas formativas, dentro de 1-1,5 años. Sin logo Cervantes ni "oficial" | Juan Antonio (CV) | Briefing 2.1 |
| Guardar por alumno **nivel + fecha de cada test** (histórico), no el examen completo | Valle y Leo | Briefing 2.1 / reunión min 24 |
| LMS ↔ Zoho: lo resuelve Moodle con sus servicios web nativos; Leo activa la función y da el endpoint. **No es desarrollo nuestro** | Leo | Reunión 1/10, min 1-5 |
| IA del evaluador: rúbrica + banco de preguntas de Mar (profesora de CV). A medio plazo, módulo con el motor "Mapa de habilidades" (Facundo) | Leo y Valle | Reunión 1/10, min 9-24 |

## Flujo

```mermaid
flowchart LR
  U[Alumno en la web<br/>evaluador.carlosveducation.com] -->|registro, test, orientación| E[Evaluador<br/>instancia AWS de Awakelab]
  E -->|guarda alumno, intentos y nivel + fecha| DB[(Postgres<br/>red de Awakelab)]
  Z[Zoho CRM<br/>Carlos V · Paco] -->|"GET /api/v1/alumnos?desde=<br/>GET /api/v1/evaluaciones?desde="| E
  Z -->|"PUT /api/v1/alumnos/{email}/canal<br/>(marca B2B)"| E
  E -->|B2B: sin cursos ni pago| U
  Z -.->|"fase 2: el nivel en la ficha"| G[Gestor de grupos]
  Z -->|alta de alumnos, servicios web nativos| M[Moodle LMS]
```

Zoho orquesta: ninguna de nuestras apps escribe en Zoho. Si más adelante quieren avisos al momento, se añade un webhook hacia Zoho como desarrollo adicional.

## Calendario

| Fecha | Hito |
| --- | --- |
| **2/10** | Santiago entrega a Valle diagrama de flujo, este plan y el primer estimado del evaluador |
| 6-8/10 | Santiago en Madrid (feria y on site con Rodrigo): avance mínimo |
| **9/10** | Evaluador en nuestro servidor (QA) con Postgres y API v1 documentada |
| ~~12/10~~ | Reunión de reajuste de horas con Valle: **el 12/10 es festivo nacional, hay que moverla** (propuesta: 13/10) |
| **16/10** | Fase 1 de usabilidad cerrada; HTTPS activo; prueba con Vanessa (leads), Davide (matriculados) y Marta. El equipo de Rodri (diseño) queda libre a partir de este día |
| **23/10** | **Evaluador en producción** (`evaluador.carlosveducation.com`) |
| 30/10 | Feria de Carlos V con el evaluador funcionando |
| Nov | Gestor de grupos: definición cerrada y MVP en QA |
| **Dic** | Gestor de grupos entregado. Pruebas de CV en enero de 2027 |

## 1. Evaluador de nivel (prioridad máxima, 23/10)

| # | Tarea | Estado | Horas est. |
| --- | --- | --- | --- |
| E1 | Datos en Postgres (en vez de Supabase REST y ficheros) con tabla de **evaluaciones** (email, idioma, nivel, fecha, tipo) | Hecho (1/10) | 10 |
| E2 | **API v1 para Zoho**: alumnos, resultados e intentos (evaluaciones), marca B2B; con clave y documentación OpenAPI | Hecho (1/10) | 12 |
| E3 | Retirar la escritura directa en Zoho; el bloqueo B2B pasa a leer nuestra BD (Zoho nos marca los B2B por API) | Hecho (1/10) | 4 |
| E4 | Contenedor Docker y despliegue por el flujo QA → producción, en subdominio propio (Next no funciona bajo `/p/<slug>/`: necesita host propio en Caddy) | Hecho (1/10): QA en http://carlosv-education.qa.52-47-208-239.sslip.io | 8 |
| E5 | Usabilidad fase 1: menú solo Evaluación + Orientación, arreglar que "Evaluación" muestre Orientación, quitar "oficial", propuestas de mejora del 15/9 | Hecho (1/10), en PR awakelab#5 | 16 |
| E6 | Migrar los datos actuales (Supabase de Rodrigo) a nuestro Postgres | Pendiente (necesita acceso) | 4 |
| E7 | Pruebas con CV y ajustes | Pendiente | 10 |
| E8 | Producción: HTTPS, subdominio, monitorización | Pendiente | 4 |
| | **Total fase 1** (con margen del 20 %) | | **≈ 85 h** |

Después del 23/10 (fase 2, presupuesto aparte): banco de preguntas y rúbrica de Mar, que no se repitan preguntas entre intentos, módulo IA con Mapa de habilidades, capa de diseño (equipo de Rodri Vicencio), inglés, recordatorios cada 6-12 meses y aviso al profesor si el nivel real difiere del solicitado.

### Fase 2 adelantada (3-4/10): Orientación como entrevista y diagnóstico con MAP

- **Orientación** (`components/Orientacion.tsx`, guion en `lib/entrevista.ts`).
  - Funciona como una entrevista de asesoría en el idioma del alumno (13 idiomas), con un guion fijo escrito a mano: así suena igual haya IA o no.
  - Se presenta, hace una pregunta cada vez y lee las preguntas despacio (0,88x, con un botón «Más despacio» a 0,7x).
  - El micrófono queda abierto hasta que el alumno pulsa «He terminado».
  - Pregunta, por este orden: objetivo, profesión (solo si el objetivo es laboral o académico), cuándo, cuánto tiempo, nivel (confirma el del test) y ciudad.
  - Resume para que el alumno lo confirme y cierra con un plan: curso de `recommendCourse`, ruta de `lib/routes.ts` y reserva con los datos ya rellenados.
  - Al final ofrece repetir la entrevista en español para practicar.
- **Diagnóstico profesional con MAP Habilidades** (MindColab, `lib/map.ts`). Opcional y solo para objetivos laborales o académicos.
  - El alumno elige una ocupación de destino (`lib/ocupaciones.ts`), sube el CV y da su consentimiento.
  - MAP extrae las habilidades ESCO; tarda de 2 a 6 minutos, con consultas cada 10 s.
  - Al terminar se calcula la brecha frente al perfil objetivo de esa ocupación. El perfil se crea en MAP la primera vez y se guarda en `map_targets`.
  - Aquí solo se guardan el `job_id` y el resumen; el CV no. Zoho ve el resumen en `GET /api/v1/alumnos/{email}` (`diagnosticos_profesionales`).
  - La entrevista propia de MAP no se usa: solo pregunta en español técnico.
  - Está apagado salvo `MAP_ACTIVO=1`, con `MAP_API_KEY` y `MAP_EMPRESA_ID` en el `.env` del servidor. **En producción no se enciende hasta firmar el DPA con MindColab.**
  - Pendiente con MindColab:
    - la purga real de los datos (su borrado es lógico);
    - el tamaño máximo del CV;
    - si `/occupations/`, que no está en el contrato, es estable;
    - cómo trata los CV en otros idiomas.

## 2. Conexión con Zoho (transversal)

Con la arquitectura decidida, **es una API nuestra por aplicación**, no un proyecto de sincronización:

- `GET /api/v1/alumnos?desde=` y `GET /api/v1/alumnos/{email}`: datos del alumno y su histórico.
- `GET /api/v1/evaluaciones?desde=`: cada test con nivel y fecha.
- `PUT /api/v1/alumnos/{email}/canal`: Zoho marca a una persona como B2B o B2C (con `ID_presupuesto_grupo`).
- Gestor de grupos (6/12): `GET /api/v1/grupos/programas?desde=`, `GET /api/v1/grupos/participantes?desde=` (los leads) y `PUT /api/v1/grupos/programas/{id}/zoho`. Detalle en `docs/GESTOR_GRUPOS.md`, «Conexión con Zoho».
- `GET /api/v1/openapi.json`: el contrato. Desde el 4/12 lo llevan Leo y Chema (Paco ya no trabaja con Carlos V).

Incluida en las horas del evaluador (E2) y del gestor. Necesita una reunión con Paco para validar el contrato.

## 3. Gestor de grupos (diciembre)

MVP del documento funcional, con la misma arquitectura (nuestra BD y API para Zoho):

| # | Bloque | Horas est. |
| --- | --- | --- |
| G1 | Cerrar matriz de permisos y las 12 decisiones del documento funcional con CV | 12 |
| G2 | Modelo de datos (programa, institución, grupo, participante, documento, pago) y API | 30 |
| G3 | Landing pública por programa | 20 |
| G4 | Login por roles (CVE, profesor, directivo, participante, familia) | 30 |
| G5 | Ficha del participante con checklist de documentos y subida de ficheros | 40 |
| G6 | Panel del profesor: pendientes, semáforo, filtros, exportar, recordatorio manual | 40 |
| G7 | Pagos Flywire y PayPal con identificación automática de alumno y grupo | 40 |
| G8 | Avisos por email y agenda del viaje | 20 |
| G9 | Alergias con consentimiento de los padres y aviso legal (datos de salud de menores) | 12 |
| G10 | Pruebas, despliegue y ajustes | 30 |
| | **Total MVP** (con margen del 20 %) | **≈ 330 h** |

## Peticiones (cruzadas con la lista de tareas del 1/10)

**Leo** (ya asignadas en la reunión)
1. Abrir **443** (alta).
2. **Credenciales del Postgres** de la red: una base y un usuario para Carlos V (media). Mientras tanto QA usa PGlite.
3. IP elástica (baja) y matrícula masiva de Moodle cuando Paco la pida (baja).

**Valle** (ya asignadas)
1. **Mar**: rúbricas por nivel, estructura de las pruebas, banco de preguntas (idealmente 1000 por nivel) y exámenes corregidos.
2. Reunión técnica con **Paco** (vía Noelia) para validar el contrato de la API: le llevamos `/api/v1/openapi.json`.
3. Boceto o herramienta actual de gestión de grupos; pasarelas de pago (Flywire, PayPal; Stripe sin confirmar).

**Por asignar** (propongo Valle, vía Noelia)
1. Subdominio del evaluador, p. ej. `evaluador.carlosveducation.com` → `52.47.208.239`.

**Decisiones de Carlos V que faltan**
1. Certificado de 9,90 € para B2B sí o no; cuándo se marca "Alumno"; qué cambia para el antiguo alumno.
2. Gestor: las 12 decisiones del documento funcional y el consentimiento de los padres para las alergias.

**A Rodrigo**
1. Acceso o volcado del Supabase actual (usuarios, resultados y leads) para migrarlo.
2. Apagar el despliegue de Vercel cuando el nuestro esté en producción.
