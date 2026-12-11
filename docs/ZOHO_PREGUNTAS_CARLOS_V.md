# Preguntas para Carlos V · evaluador y Zoho

*Apuntadas el 10/12/2026 y ampliadas el 11/12/2026. Hasta que contesten, la app hace lo que se indica en «Ahora».*

## A. Qué llega a Zoho

### 1. Nivel y resultados del test

Zoho nunca llegó a importar los datos de la app (`/api/v1`). Desde el 9/12 la app escribe en Zoho los **datos de contacto**, pero el **nivel del test**, el desglose por destrezas y la corrección de la fase 2 solo se pueden leer por la API.

**Pregunta:** ¿queréis ver el nivel en la ficha de Zoho? Si es así, ¿en qué campo (uno nuevo, p. ej. «Nivel evaluador» y «Fecha del test»), y solo el último o también el histórico?

- **Ahora:** el nivel no se envía a Zoho; solo se ve en la app y por la API.

### 2. Grabaciones de la fase 2

Las grabaciones orales se guardan para que Zoho se las lleve (`/api/v1/audios`). Como Zoho no las importa, **se borran a los 7 días**.

**Pregunta:** ¿las necesitáis en Zoho (adjuntas a la ficha) o basta con que el profesor las escuche y valide en `/docente`?

- **Ahora:** se borran a los 7 días sin llegar a Zoho.

### 3. Otros datos del formulario

El formulario pregunta también el motivo del grupo (Summer Camp, viaje escolar, universidad, Erasmus, otro) y si tiene prevista la llegada a España y la fecha.

**Pregunta:** ¿los queréis en Zoho? ¿En qué campos?

- **Ahora:** no se envían a Zoho (sí están en la API).

### 4. Origen del lead

Los leads que crea la app llevan `Fuente de Lead = «App Carlos V Education»`. En vuestra lista también existe «Evaluador de Nivel».

**Pregunta:** ¿cuál preferís? ¿Os sirve para vuestros informes?

### 5. Países que no están en vuestra lista

La app usa la lista completa de países. Unos 40 no existen en el desplegable de país de Zoho o se escriben distinto (p. ej. «Chequia» frente a «República Checa»), y entonces el país no se envía.

**Pregunta:** ¿podéis añadirlos o unificarlos en Zoho? Os pasamos la lista.

## B. Grupos y agencias

### 6. Canal de los leads nuevos

En el evaluador se pregunta «¿Vienes con un grupo o agencia?». Cuando alguien que **no está en Zoho** contesta que sí, se crea un lead nuevo.

**Pregunta:** ¿ponemos ese lead como `Canal = B2B` automáticamente, o lo dejamos vacío para que lo decida el comercial?

- **Ahora:** se deja vacío. Lo que dice el alumno no siempre es verdad, y un lead B2B no recibiría oferta comercial.
- **Con el enlace del grupo** (pregunta 7) sí se pone B2B, porque el enlace lo reparte Carlos V.

### 7. Enlace del test por grupo

Cada viaje del gestor de grupos tiene su enlace: `/test-adaptativo?grupo=<código>`. Quien entra por él no tiene que decir si viene con un grupo; el lead llega con Canal B2B y el grupo y su presupuesto en la descripción, y la web no le ofrece cursos ni pago.

**Preguntas:**
- ¿Os parece bien este comportamiento?
- Las **agencias** que mandan alumnos a varios viajes, ¿necesitan un único enlace para toda la agencia? Hoy hay un enlace por viaje, porque las agencias no están en la app.
- Para usarlo en producción hay que activar allí el gestor de grupos. ¿Lo activamos?

### 8. Menores de 14 años

Por protección de datos, la web no recoge datos de menores de 14: pueden hacer el test sin datos y el resultado solo se ve en pantalla.

**Pregunta:** si entran con el enlace de su colegio o agencia (pregunta 7), ¿se deben recoger sus datos (el centro tendría el consentimiento de las familias) o seguimos sin recogerlos?

- **Ahora:** sin datos, también con el enlace del grupo.

### 9. Canal B2C que aparece solo

Algunos leads que crea la app aparecen en Zoho con `Canal = B2C` aunque la app no lo envía.

**Pregunta:** ¿tenéis una regla automática (flujo de trabajo) que lo ponga? Si es así, ¿con qué criterio? Puede chocar con las preguntas 6 y 7.

## C. Fichas que ya existen

### 10. Datos que no se sobrescriben

Cuando la app reconoce a una persona que ya está en Zoho (mismo email, nombre y fecha de nacimiento), **solo rellena los campos vacíos**: nunca cambia un teléfono, una fecha o un país que ya tenga. Así nadie puede cambiar los datos de otra persona sabiendo su email y su nombre.

**Pregunta:** ¿estáis de acuerdo? La contrapartida: si un alumno cambia su teléfono o su país en la web, Zoho no se entera; lo corrige el comercial.

### 11. Posibles duplicados

Si hay duda (mismo teléfono con otro email, o mismo nombre y fecha), la app crea un lead nuevo con la etiqueta **«Posible duplicado»** y una nota con la ficha con la que coincide, para que un comercial lo revise y fusione.

**Preguntas:** ¿quién los revisará? ¿Os sirve ese nombre de etiqueta o preferís otro?

### 12. Familias con el mismo email

Un padre puede usar su email para varios hijos. La app los distingue por nombre y fecha de nacimiento y crea un lead para cada hijo con el mismo email.

**Pregunta:** ¿es lo que queréis, o preferís otra forma (p. ej. que el email sea el del alumno y el de la familia vaya en otro campo)?

## D. Consentimiento

### 13. Casilla de consentimiento comercial

Zoho tiene el campo `Acepta_recibir_info_comercial`, en Personas y en Leads. Es el consentimiento de la persona para recibir publicidad (RGPD / LSSI): solo puede marcarlo ella.

**Pregunta:** ¿queréis que el evaluador incluya una casilla «Acepto recibir información comercial de Carlos V», no marcada por defecto, y que su respuesta se envíe a ese campo de Zoho?

- **Ahora:** el evaluador no lo pregunta y la integración no toca ese campo.
- Si dicen que sí, hay que acordar el texto legal de la casilla con su asesoría (la misma que revisó la política de privacidad).

## E. Puesta en producción

### 14. Acceso al Zoho de producción

Para escribir en vuestro CRM real hace falta un **Self Client** creado por un administrador de vuestro Zoho (en api-console.zoho.eu) con permisos sobre Leads, Personas, Presupuestos, Cobros y Productos.

**Pregunta:** ¿quién lo crea y por qué canal seguro nos pasa las credenciales?

### 15. Enlace personal desde Zoho

La app ya acepta `/test-adaptativo?id=<ID de la ficha de Zoho>`: el alumno no tiene que dejar datos y el resultado queda unido a su ficha.

**Pregunta:** ¿queréis empezar a enviarlo desde Zoho (por ejemplo, en el correo de bienvenida a los alumnos de grupos)? ¿Quién monta la plantilla en Zoho?
