# Preguntas para Carlos V · evaluador y Zoho

*Apuntadas el 10/12/2026. Hasta que contesten, la app hace lo que se indica en «Ahora».*

## 1. Canal de los leads nuevos

En el evaluador se pregunta «¿Vienes con un grupo o agencia?». Cuando alguien que **no está en Zoho** contesta que sí, se crea un lead nuevo.

**Pregunta:** ¿ponemos ese lead como `Canal = B2B` automáticamente, o lo dejamos vacío para que lo decida el comercial?

- **Ahora:** se deja vacío. La respuesta del alumno no se envía a Zoho.
- Ojo: lo que dice el alumno no siempre es verdad, y un lead B2B no recibiría oferta comercial.

## 2. Casilla de consentimiento comercial en el evaluador

Zoho tiene el campo `Acepta_recibir_info_comercial`, en Personas y en Leads. Es el consentimiento de la persona para recibir publicidad (RGPD / LSSI): solo puede marcarlo ella.

**Pregunta:** ¿queréis que el evaluador incluya una casilla «Acepto recibir información comercial de Carlos V», no marcada por defecto, y que su respuesta se envíe a ese campo de Zoho?

- **Ahora:** el evaluador no lo pregunta y la integración no toca ese campo.
- Si dicen que sí, hay que acordar el texto legal de la casilla con su asesoría (la misma que revisó la política de privacidad).

## Para una fase siguiente (no es pregunta todavía)

- **Enviar el test con el enlace de la ficha de Zoho** (`/test-adaptativo?id=<ID de la ficha>`) a quienes ya están en Zoho: alumnos de grupos y contactos conocidos. Así el resultado queda unido a su ficha sin depender del email.
