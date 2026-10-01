# Test de nivel adaptativo · diseño

Test de **colocación** (no certificación) de español A1–C2. Ruta `/test-adaptativo`; motor en `lib/adaptiveEngine.ts`, banco en `lib/questions.ts` (test propio de Carlos V) y `lib/banco.ts` (ítems originales de Awakelab). Actualizado: 1/10/2026.

## Referencias

| Fuente | Qué tomamos |
| --- | --- |
| MCER y Companion Volume 2020 (Consejo de Europa) | Escala A1–C2 y descriptores por destreza; método de vinculación de exámenes al MCER (Manual, rm.coe.int/1680667a2d) |
| Plan Curricular del Instituto Cervantes (cvc.cervantes.es, inventarios de gramática A1-A2, B1-B2, C1-C2) | Qué contenido corresponde a cada nivel: cada ítem lleva su etiqueta `pcic`. Ej.: en A1-A2 no hay subjuntivo; en B1 solo el presente de subjuntivo; *como si* es C1 |
| DELE (examenes.cervantes.es) | Destrezas, tipos de tarea (selección múltiple, cloce), criterios de expresión: adecuación, coherencia, corrección, alcance |
| SIELE | Modelo multinivel A1–C1 en una sola prueba, sin suspenso |
| Linguaskill, Oxford Placement Test, EF SET, Duolingo English Test | Diseño de CAT: Rasch, EAP, parada por error estándar, control de exposición |

No se copian ítems de exámenes oficiales (tienen derechos): los ítems de `lib/banco.ts` son originales y alineados con el PCIC.

## Cómo funciona

1. **Arranque:** objetivo del alumno, autoevaluación "puedo hacer" y lengua materna → nivel inicial (solo enruta; no es el resultado).
2. **Modelo de Rasch** en escala logit. Dificultad a priori por nivel: A1 −2,5 · A2 −1,5 · B1 −0,5 · B2 0,5 · C1 1,5 · C2 2,5 (bandas de 1 logit; cortes en los puntos medios).
3. **Estimación EAP** tras cada respuesta: nivel global con su error estándar (EE) usando todas las respuestas; perfil por destreza (gramática, vocabulario, lectora, auditiva, audiovisual) con previa centrada en el global.
4. **Selección:** destreza menos medida (ponderada por el objetivo) y, dentro de ella, al azar entre los 5 ítems con dificultad más cercana al nivel estimado (control de exposición). **No se repiten** ítems de intentos anteriores del mismo alumno.
5. **Parada:** mínimo 15 ítems y 2 por destreza; termina cuando EE ≤ 0,35 o cuando el intervalo del 90 % cae entero dentro de una banda MCER; máximo 32.
6. **Resultado:** nivel MCER, subnivel (.1 mitad baja / .2 mitad alta, como los cursos del Instituto Cervantes) y perfil por destreza. Se guarda en `evaluaciones` y sale por la API para Zoho.

Simulación (`npm test`, 400 alumnos con nivel real conocido): **nivel exacto 79 %, ±1 nivel 100 %, ~30 ítems**. Supone ítems bien calibrados; con el banco a priori la precisión real será algo menor hasta calibrar.

## Calibración (cuando haya uso real)

Cada intento guarda su traza de respuestas en `adaptive_runs`. Con ~30 respuestas por ítem (±1 logit) y mejor 100–150 (±0,5):

```bash
DATABASE_URL=postgres://… npx tsx scripts/calibrar-banco.ts
```

Genera `lib/calibracion.json` y el motor usa esas dificultades en lugar de las del nivel. Revisar los ítems cuya dificultad calibrada se aleje más de 1 logit de su nivel (mal etiquetados o ambiguos).

**Puntos de corte:** hoy son los de la escala a priori. Para un test de verdad fiable hay que fijarlos con un panel de profesores (método Bookmark del Manual del Consejo de Europa) y validarlos con 100–200 alumnos de nivel conocido.

## Banco actual y lo que falta

| Destreza | Ítems | Niveles |
| --- | --- | --- |
| Gramática | 110 (test CV) + 50 (Awakelab) | A1–C2 (C2 solo Awakelab) |
| Vocabulario | 14 imágenes + 32 (Awakelab) | A1–C2 |
| Comprensión lectora | 24 (12 textos) | A1–C2 |
| Comprensión auditiva | 12 | A1–B2 |
| Audiovisual | 4 | — |

Recomendación de la investigación: **al menos 300–400 ítems de comprensión (~50 por nivel)** para que no se repitan ni se memoricen. Ahí entra Mar.

## Lo que necesitamos de Mar (Carlos V)

1. **Rúbrica por nivel y subnivel**: qué contenidos del PCIC usa la escuela para colocar en cada curso.
2. **Ítems nuevos** en esta forma (una fila por ítem; sirve una hoja de cálculo):

| nivel | destreza | contenido PCIC | enunciado (con ____) | correcta | distractor 1 | distractor 2 | distractor 3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | gramática | Ojalá + presente de subjuntivo | Ojalá mañana no ____. | llueva | llueve | lloverá | llover |

   Para lectura y audición: el texto o la transcripción y 2–3 preguntas por texto. Cada ítem con **una sola respuesta correcta inequívoca** (los distractores no pueden ser válidos en ningún contexto ni variedad).
3. **Exámenes corregidos** de alumnos con su nivel final, si los conservan: sirven para fijar los puntos de corte.

## Limitaciones conocidas

- Las preguntas de un mismo texto se tratan como independientes; con más banco conviene administrar el bloque entero (testlet).
- La expresión escrita y oral (corrección por IA en `/evaluacion`) aún no entra en el nivel adaptativo: siguiente fase, con la rúbrica DELE de cuatro criterios y revisión humana de los casos frontera.
