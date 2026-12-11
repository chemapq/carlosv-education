# Preguntas para Carlos V · evaluador y Zoho

*Actualizadas el 11/12/2026. Los campos citados se han comprobado en el sandbox de Zoho.*

## Resultados del test

1. **Resultado del evaluador** -> ¿Se guarda en el subformulario «Información Test de Nivel» de los Leads, con una fila por test (fecha, nivel global, nivel y aciertos por destreza, y «Tipo de entrada» = «Test de Nivel»)? En las Personas no existe ese subformulario, ¿hay que crear uno igual?
2. **Nivel Solicitado** -> Los Leads tienen el campo «Nivel Solicitado» (A1–C2, Nativo). ¿Lo rellenamos con el nivel que da el test, o es el nivel que pide el alumno y no lo tocamos?
3. **Grabaciones de la fase 2** -> ¿Ponemos el enlace a la grabación en «Enlace Grabación Oral» del subformulario? Hoy se borran a los 7 días. ¿Cuánto tiempo hay que guardarlas?
4. **Corrección de la fase 2** -> ¿Enviamos el texto del alumno a «Texto Expresión Escrita», la pre-corrección a «Precorrección IA» y el estado a «Estado Corrección»? «Profesor Revisor» tiene que ser un usuario de Zoho. ¿Los profesores tienen usuario en Zoho?

## Otros datos del formulario

5. **Motivo del grupo y llegada prevista** -> El formulario pregunta el motivo (Summer Camp, viaje escolar, universidad, Erasmus) y la fecha de llegada a España. ¿Los queréis en Zoho? ¿En qué campos?
6. **Fuente del lead** -> Hoy se pone «App Carlos V Education». ¿Lo dejamos así o preferís «Evaluador de Nivel», que también está en vuestra lista?
7. **Países** -> Unos 40 países no están en vuestro desplegable o se escriben distinto (p. ej. «Chequia»), y esos no se envían. ¿Los añadís o los unificáis? Os pasamos la lista.

## Grupos y agencias

8. **Canal de los leads nuevos** -> Si alguien nuevo dice que viene con un grupo o agencia, ¿ponemos Canal = B2B automáticamente o lo dejamos vacío para que lo decida el comercial? Hoy se deja vacío.
9. **Enlace del test por grupo** -> Quien entra con el enlace de su viaje llega con Canal = B2B y el grupo y el presupuesto en la descripción, y la web no le ofrece cursos. ¿Os parece bien? ¿Las agencias necesitan un único enlace para todos sus viajes? ¿Activamos el gestor de grupos en producción?
10. **Menores de 14 años** -> Hoy no se recogen sus datos. Si entran con el enlace de su colegio (que tiene el consentimiento de las familias), ¿se recogen?
11. **Canal B2C automático** -> Algunos leads aparecen en Zoho con Canal = B2C aunque la app no lo envía. ¿Tenéis una regla automática que lo pone? ¿Con qué criterio?

## Fichas que ya existen en Zoho

12. **Datos que no se sobrescriben** -> Si la app reconoce a alguien que ya está en Zoho, solo rellena los campos vacíos y nunca cambia un teléfono, una fecha o un país. ¿De acuerdo, aunque así los cambios que haga el alumno no lleguen a Zoho?
13. **Posibles duplicados** -> Si hay duda, se crea un lead con la etiqueta «Posible duplicado» y una nota con la ficha que coincide. ¿Quién los revisa? ¿Os sirve ese nombre?
14. **Familias con el mismo email** -> Si unos padres usan su email para varios hijos, se crea un lead para cada hijo. ¿Es lo que queréis?

## Consentimiento y puesta en marcha

15. **Consentimiento comercial** -> ¿Añadimos al evaluador la casilla «Acepto recibir información comercial», sin marcar, y la enviamos a «Acepta recibir info comercial»? El texto lo tendría que aprobar vuestra asesoría.
16. **Acceso al Zoho de producción** -> ¿Quién crea el Self Client en vuestro Zoho (api-console.zoho.eu) y cómo nos pasa las credenciales de forma segura?
17. **Enlace personal desde Zoho** -> La app acepta `/test-adaptativo?id=<ID de la ficha>` para que el resultado quede unido a la ficha. ¿Lo enviáis desde Zoho (p. ej. en el correo de bienvenida de los grupos)? ¿Quién monta la plantilla?
