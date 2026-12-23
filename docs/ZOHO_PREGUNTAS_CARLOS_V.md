# Preguntas para Carlos V · evaluador y Zoho

*Actualizadas el 11/12/2026. Los campos citados se han comprobado en el sandbox de Zoho.*
*14/12/2026: Carlos V contestó a las preguntas 1, 3, 8 y 13 y envió el listado «Test de nivel – campos para Zoho». Las respuestas están debajo de cada una («Respuesta»).*

## Resultados del test

1. **Resultado del evaluador** -> ¿Se guarda en el subformulario «Información Test de Nivel» de los Leads, con una fila por test (fecha, nivel global, nivel y aciertos por destreza, y «Tipo de entrada» = «Test de Nivel»)? En las Personas no existe ese subformulario, ¿hay que crear uno igual?
   - **Respuesta:** los campos están en los dos: en Personas el subformulario se llama «Información académica» (`Informacion_academica`). Hecho (14/12): cada test es una fila del subformulario, con `Tipo_de_entrada` = «Test de Nivel», `Idioma` = «Español» y, en Personas, `Alumno` = true (README, «Resultado del test»).
2. **Nivel Solicitado** -> Los Leads tienen el campo «Nivel Solicitado» (A1–C2, Nativo). ¿Lo rellenamos con el nivel que da el test, o es el nivel que pide el alumno y no lo tocamos?
   - No sale en el listado de campos: no lo tocamos.
3. **Grabaciones de la fase 2** -> ¿Ponemos el enlace a la grabación en «Enlace Grabación Oral» del subformulario? Hoy se borran a los 7 días. ¿Cuánto tiempo hay que guardarlas?
   - **Respuesta (listado):** sí, en `Enlace_Grabacion_Oral`. Hecho: el enlace lleva a la grabación en la app y pide sesión de profesor. **Decidido (23/12):** se guardan un curso (365 días).
4. **Corrección de la fase 2** -> ¿Enviamos el texto del alumno a «Texto Expresión Escrita», la pre-corrección a «Precorrección IA» y el estado a «Estado Corrección»? «Profesor Revisor» tiene que ser un usuario de Zoho. ¿Los profesores tienen usuario en Zoho?
   - **Respuesta (listado):** sí a los tres primeros; hecho. `Profesor_Revisor` lo marcan «No estoy seguro»: no se rellena; el nombre del profesor va en «Precorrección IA».

## Otros datos del formulario

5. **Motivo del grupo y llegada prevista** -> El formulario pregunta el motivo (Summer Camp, viaje escolar, universidad, Erasmus) y la fecha de llegada a España. ¿Los queréis en Zoho? ¿En qué campos?
   - **Respuesta (listado):** el motivo iría a «Área» (`Area`), pero no están seguros y habría que igualar las opciones con las de ese desplegable. **Sigue abierto;** no se envía.
6. **Fuente del lead** -> Hoy se pone «App Carlos V Education». ¿Lo dejamos así o preferís «Evaluador de Nivel», que también está en vuestra lista?
   - **Respuesta:** «Evaluador de Nivel», según el esquema de Carlos V (enviado en su día a Rodrigo). Hecho (14/12). Las Personas que crea el gestor de grupos siguen con «App Carlos V Education».
7. **Países** -> Unos 40 países no están en vuestro desplegable o se escriben distinto (p. ej. «Chequia»), y esos no se envían. ¿Los añadís o los unificáis? Os pasamos la lista.

## Grupos y agencias

8. **Canal de los leads nuevos** -> Si alguien nuevo dice que viene con un grupo o agencia, ¿ponemos Canal = B2B automáticamente o lo dejamos vacío para que lo decida el comercial? Hoy se deja vacío.
   - **Respuesta:** que se ponga B2B. Hecho (14/12).
9. **Enlace del test por grupo** -> Quien entra con el enlace de su viaje llega con Canal = B2B y el grupo y el presupuesto en la descripción, y la web no le ofrece cursos. ¿Os parece bien? ¿Las agencias necesitan un único enlace para todos sus viajes? ¿Activamos el gestor de grupos en producción?
10. **Menores de 14 años** -> Hoy no se recogen sus datos. Si entran con el enlace de su colegio (que tiene el consentimiento de las familias), ¿se recogen?
   - **Decidido (23/12):** sí, solo con el enlace de su grupo. Por libre siguen sin recogerse. Falta que Carlos V confirme que el consentimiento de los colegios cubre la voz y la corrección con IA.
11. **Canal B2C automático** -> Algunos leads aparecen en Zoho con Canal = B2C aunque la app no lo envía. ¿Tenéis una regla automática que lo pone? ¿Con qué criterio?
18. **Presupuesto del alumno que entra con el enlace del grupo** -> Hoy se crea un lead con el presupuesto solo como texto en «Descripción» («… presupuesto nº 990001»). Los Leads no tienen campo de presupuesto, y en Personas («Presupuesto Participante actual», «ID presupuesto Grupo») solo lo rellena el gestor de grupos. ¿Cómo queréis que quede unido a su presupuesto?
   - **a)** Se queda como lead y el presupuesto se asigna al convertirlo en Persona (a mano o con una regla vuestra). En la app no cambia nada.
   - **b)** Con el enlace se crea directamente una Persona con el presupuesto y el «ID presupuesto Grupo» rellenos. Riesgo: cualquiera que tenga el enlace entra en el presupuesto sin que nadie lo revise.
   - **c)** Creáis en Leads un campo de búsqueda a Presupuestos y lo añadís al mapeo de la conversión. La app lo rellena con el presupuesto del enlace y, al convertir el lead, pasa solo a la Persona. **Es la que recomendamos.**
   - **Decidido (23/12):** la c). La petición a Carlos V está en `docs/PREGUNTAS_CARLOS_V.md` de zoho-moodle-bridge, punto 5. La app ya los rellena en cuanto existan (los detecta sola, en menos de una hora).

## Fichas que ya existen en Zoho

12. **Datos que no se sobrescriben** -> Si la app reconoce a alguien que ya está en Zoho, solo rellena los campos vacíos y nunca cambia un teléfono, una fecha o un país. ¿De acuerdo, aunque así los cambios que haga el alumno no lleguen a Zoho?
13. **Posibles duplicados** -> Si hay duda, se crea un lead con la etiqueta «Posible duplicado» y una nota con la ficha que coincide. ¿Quién los revisa? ¿Os sirve ese nombre?
   - **Respuesta:** una sola etiqueta, «Posible Duplicado» (Zoho admite 100 etiquetas de 25 caracteres como máximo), y en «Descripción» el texto «Posible duplicado de la Persona o Lead XXX». Hecho (14/12). Carlos V quiere replicar la regla en Zoho como una función periódica: está abajo, en «Regla de posibles duplicados».
14. **Familias con el mismo email** -> Si unos padres usan su email para varios hijos, se crea un lead para cada hijo. ¿Es lo que queréis?

## Consentimiento y puesta en marcha

15. **Consentimiento comercial** -> ¿Añadimos al evaluador la casilla «Acepto recibir información comercial», sin marcar, y la enviamos a «Acepta recibir info comercial»? El texto lo tendría que aprobar vuestra asesoría.
16. **Acceso al Zoho de producción** -> ¿Quién crea el Self Client en vuestro Zoho (api-console.zoho.eu) y cómo nos pasa las credenciales de forma segura?
17. **Enlace personal desde Zoho** -> La app acepta `/test-adaptativo?id=<ID de la ficha>` para que el resultado quede unido a la ficha. ¿Lo enviáis desde Zoho (p. ej. en el correo de bienvenida de los grupos)? ¿Quién monta la plantilla?

## Otras respuestas de Carlos V (14/12/2026)

- **Usuario de los cambios.** Hoy los cambios aparecen a nombre de Fernando Aguilar. Quieren que salgan como **Sistemas Carlos V** (`sistemas@carlosveducation.com`, la cuenta superadmin de Juan Antonio y Paco). En Zoho, el autor es la cuenta que autorizó el Self Client, así que el Self Client de producción lo tiene que crear y autorizar esa cuenta (ver la pregunta 16).
- **«Aceptación Privacidad» → `Acepta_recibir_info_comercial`.** El listado lleva ahí la aceptación de la privacidad. **No lo hacemos:** aceptar la política de privacidad no es consentir publicidad (RGPD / LSSI), y marcar esa casilla sin preguntarlo expondría a Carlos V. Queda pendiente la pregunta 15 (una casilla propia, sin marcar).
- **«Aceptación IA/Voz» → `Aceptacion_T_C`.** Hecho: se marca cuando el alumno termina el test, que no se puede hacer sin aceptarla.
- **«País origen» → `Pais_de_origen`.** Hecho: la nacionalidad del formulario va a `Nacionalidad` y a `Pais_de_origen`.
- **«Fecha/Hora registro» → `Fecha_test_evaluacion`.** Hecho: la fecha del test en la fila del subformulario.

## Regla de posibles duplicados (para replicarla en Zoho)

Así decide la app si alguien que deja sus datos ya está en Zoho. Se compara sin tildes, mayúsculas ni signos; «nombre» es el nombre de pila y «apellido», el primero.

1. **Mismo email** (en cualquier campo de email) **+ mismo nombre y apellido + fecha de nacimiento que no se contradiga** (iguales, o falta en una de las dos) → es la misma persona: se completa su ficha. Si encajan varias fichas, es un posible duplicado.
2. **Mismo teléfono** (solo cifras, al menos 6) **+ (mismo nombre y apellido, o misma fecha de nacimiento)**, sin que la fecha se contradiga → posible duplicado.
3. **Mismo nombre y apellido + misma fecha de nacimiento**, con email y teléfono distintos → posible duplicado.

Se busca primero en Personas y luego en Leads. Un mismo email con nombres distintos no es un duplicado: son hermanos que usan el email de la familia. Para la función periódica de Zoho bastan los pasos 2 y 3 entre todas las fichas, sin tocar ninguna: etiqueta «Posible Duplicado» y la línea en «Descripción».

## Conversión de Lead a Persona (comprobado en el sandbox, 14/12/2026)

Al convertir un lead, las reglas de conversión copian las filas del subformulario a la Persona, pero **`Tipo_de_entrada` llega vacío**: falta en el mapeo de la conversión. Convendría que Carlos V lo añada. La app ya lo vuelve a poner cuando completa una fila de un lead convertido (fase 2 o validación del profesor), pero las filas que no toque se quedan sin él.
