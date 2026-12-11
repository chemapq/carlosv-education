# Para Santiago · dos ajustes en la app para la integración con Zoho

*10/12/2026 · Contexto: rama `zoho-sincronizar-evaluador`*

## Qué ha cambiado

Hasta ahora Zoho solo leía `/api/v1`. Ahora, además, la app **escribe en el Zoho CRM de Carlos V** cuando alguien deja sus datos en el evaluador o se registra (`lib/zoho.ts`, cola de reintentos en `lib/zohoCola.ts`):

- Busca a la persona en Personas (`Contacts`) y luego en Leads, por email + nombre + fecha de nacimiento, y si no aparece, por teléfono o por nombre + fecha. Lo explica el README, en «Escritura en Zoho desde el evaluador».
- Si es la misma persona, completa su ficha: solo rellena los campos vacíos y nunca cambia un dato que ya tenga (tu comentario de la PR, 11/12/2026). Si hay duda, crea un lead con la etiqueta «Posible duplicado». Si no está, crea un lead.
- Si es una Persona con `ID_presupuesto_grupo` y `Canal` distinto de B2C, la marca aquí como B2B (`crm_canal`).

Está probado contra el sandbox de Zoho. Al hacerlo han salido dos problemas que conviene resolver **en la app**, no en Zoho.

---

## 1. Los nombres de país no coinciden con los desplegables de Zoho

**Qué pasa.** `lib/paises.ts` guarda el nombre del país que da `Intl.DisplayNames` en español. Los campos de Zoho (`Pais_actual` y `Nacionalidad`, en Personas y en Leads) son desplegables con su propia lista. **42 de los 250 países** de la app no existen tal cual en Zoho. Mientras no se arregle, la integración no envía esos países (si no, Zoho rechaza el valor o lo crea duplicado) y deja un aviso en el log.

**Los que no coinciden** (en `Contacts.Nacionalidad` fallan 34; en los otros tres campos, los 42):

Bangladés · Baréin · Caribe neerlandés · Catar · Chequia · Ciudad del Vaticano · Comoras · Congo · Côte d’Ivoire · Curazao · Esuatini · Etiopía · Guernesey · Guinea · Guinea-Bisáu · Guyana · Isla de Man · Islas Feroe · Islas Georgia del Sur y Sandwich del Sur · Islas Marianas del Norte · Islas menores alejadas de EE. UU. · Islas Vírgenes de EE. UU. · Kazajistán · Malaui · Mali · Myanmar (Birmania) · Palaos · RAE de Hong Kong (China) · RAE de Macao (China) · República Centroafricana · Sáhara Occidental · San Bartolomé · San Martín · Santa Lucía · Sint Maarten · Sudán del Sur · Territorio Británico del Océano Índico · Territorios Australes Franceses · Territorios Palestinos · Timor-Leste · Yibuti · Zimbabue

En la mayoría solo cambia la grafía: Zoho tiene «Bangladesh», «Qatar», «República Checa», etc. Algunos, como «Guinea» o «Zimbabue», faltan en unas listas de Zoho y en otras no.

**Propuesta.** Una tabla de equivalencias en `lib/paises.ts`: código ISO → valor exacto del desplegable de Zoho. La integración la usaría al escribir, y `/api/v1/alumnos` podría devolver el mismo valor. Los valores admitidos se pueden leer con `GET /crm/v8/settings/fields?module=Contacts` (y `Leads`), en el campo `pick_list_values`. La integración ya los lee y los guarda en caché en `valoresDesplegables()`.

**Alternativa:** pedir al administrador de Zoho que añada esos valores a los desplegables. No lo recomiendo: se duplicarían los países que ya existen con otra grafía.

---

## 2. La app identifica a las personas solo por el email

**Qué pasa.** Un padre suele usar su email para inscribir a varios hijos, y una misma persona puede tener varios emails. En Zoho ya lo hemos resuelto: se identifica por email + nombre + fecha de nacimiento. Pero en la app el email sigue siendo la clave de la persona:

| Dónde | Efecto con dos hermanos que comparten email |
|---|---|
| `crm_canal` (clave primaria `email`) | Si uno viene con un grupo (B2B) y el otro no, los dos quedan igual: o a ninguno se le ofrecen cursos, o a los dos |
| `GET /api/v1/alumnos/{email}` y `GET /api/v1/alumnos` | Sus datos y niveles salen mezclados como una sola persona |
| `PUT /api/v1/alumnos/{email}/canal` | Zoho marca un email, no una persona |
| `evaluaciones`, `leads`, `users` | El histórico de niveles se agrupa por email |

**Propuesta, a valorar por ti:**
- Un **identificador propio de alumno** (uuid). La persona sería email + nombre + fecha de nacimiento normalizados, la misma regla que usa la integración (`nombreCoincide()` en `lib/zoho.ts`).
- Que `/api/v1/alumnos` devuelva ese id y que existan rutas por id (`/alumnos/{id}`, `/alumnos/{id}/canal`), manteniendo las de email por compatibilidad mientras haga falta.
- `crm_canal` por persona, no por email. Lo ideal es guardar también el ID de la ficha de Zoho cuando la integración la encuentre, para no tener que volver a buscarla.

Es un cambio del contrato de la API, así que conviene coordinarlo con Leo. Ahora mismo **Zoho no consume la API** (nunca se llegó a implementar la importación), así que es buen momento para cambiarlo sin romper nada.

**Cómo afecta a la integración.** Hoy, `sincronizarConZoho()` llama a `marcarCanal(email, …)`. Cuando exista el id de alumno, habrá que pasarle ese id. Es un cambio de una línea en `lib/zoho.ts`.

---

Dudas sobre la integración: José María.
