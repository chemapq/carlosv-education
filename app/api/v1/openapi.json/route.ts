// Contrato de la API v1 para Zoho (público: no contiene datos). Se lo pasamos a Paco (Carlos V).
export const dynamic = "force-static";

const Alumno = {
  type: "object",
  properties: {
    email: { type: "string" },
    nombre: { type: ["string", "null"] },
    apellidos: { type: ["string", "null"] },
    telefono: { type: ["string", "null"] },
    pais: { type: ["string", "null"], description: "País actual (de residencia): nombre del país en español, de un desplegable desde el 12/11" },
    fecha_nacimiento: { type: ["string", "null"], description: "YYYY-MM-DD" },
    objetivo: { type: ["string", "null"], description: "Qué necesita del español según la Orientación (mejorar, cert_prof, nacionalidad, pce) o el objetivo del test" },
    perfil: { type: ["string", "null"], enum: ["estudiante", "profesional", "universitario", "senior", "erasmus", null], description: "Perfil elegido en la entrevista de Orientación" },
    viene_con_grupo: { type: ["boolean", "null"], description: "Lo que respondió en el alta a «¿vienes con un grupo o agencia?»" },
    motivo_grupo: { type: ["string", "null"], enum: ["summer", "school", "uni", "erasmus", "other", null], description: "Si viene con grupo o agencia: Summer Camp, Viaje escolar, Universidad, Erasmus Plus u Otro" },
    grupo_enlace: { type: ["string", "null"], description: "Código del programa del gestor de grupos si hizo el test con el enlace de su grupo (/test-adaptativo?grupo=<código>). Desde el 11/12/2026" },
    nacionalidad: { type: ["string", "null"], description: "Nacionalidad: nombre del país en español, de un desplegable desde el 12/11 (el campo pais es el de residencia)" },
    sexo: { type: ["string", "null"], enum: ["mujer", "hombre", "no_indica", null], description: "Sexo (desde el 12/11)" },
    pais_origen: { type: ["string", "null"], deprecated: true, description: "Obsoleto: mismo valor que nacionalidad. Usa nacionalidad." },
    llegada_espana: { type: ["boolean", "null"], description: "«¿Tienes prevista tu llegada a España?»" },
    fecha_llegada: { type: ["string", "null"], format: "date", description: "Fecha estimada de llegada, si la tiene prevista" },
    origen: { type: ["object", "null"], description: "utm_source, utm_medium, utm_campaign, utm_content del enlace con el que hizo el test (p. ej. el QR de un aula)" },
    registrado: { type: "boolean", description: "true si tiene cuenta; false si solo dejó sus datos en el test" },
    canal: { type: ["string", "null"], enum: ["B2B", "B2C", null], description: "Lo que Zoho haya marcado con PUT .../canal" },
    id_presupuesto_grupo: { type: ["string", "null"] },
    ultimo_nivel: { type: ["string", "null"], description: "A1…C2" },
    ultima_evaluacion: { type: ["string", "null"], format: "date-time" },
    actualizado: { type: ["string", "null"], format: "date-time" },
  },
};

const Evaluacion = {
  type: "object",
  properties: {
    id: { type: "string", format: "uuid" },
    email: { type: ["string", "null"], description: "null en la entrada A (enlace desde Zoho): solo se guarda el identificador" },
    id_zoho: { type: ["string", "null"], description: "Entrada A: el ID de ficha que Zoho puso en el enlace del test (?id=)" },
    idioma: { type: "string", example: "Español" },
    nivel: { type: "string", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    tipo: { type: "string", enum: ["clasico", "adaptativo", "certificacion", "final"], description: "final = nivel combinado de comprensión (adaptativo) y expresión escrita (rúbrica); es el que conviene usar" },
    verificado: { type: "boolean", description: "true si se hizo con sesión iniciada (email comprobado por la cuenta)" },
    detalle: {
      type: ["object", "null"],
      description:
        "Desglose. Adaptativo: objetivo, consentimiento_voz, utm, habilidades (nivel por destreza) y respuestas [{id, destreza, pregunta, elegida, correcta}]. Final de la fase 2 (fase = produccion): comprension, nivel_ia, escritas [{tarea, texto, correccion}], oral {tarea, transcripcion, audio_id, correccion} y validacion {estado, nivel, comentario, docente, fecha}",
    },
    validacion: { type: ["string", "null"], enum: ["pendiente", "validada", null], description: "Fase 2: la IA propone y un profesor valida. Con «validada», nivel es el del profesor" },
    nivel_ia: { type: ["string", "null"], description: "Fase 2: nivel que propuso la IA antes de la validación" },
    fecha: { type: "string", format: "date-time" },
    actualizado: { type: "string", format: "date-time", description: "Cambia al validarse; ?desde= la devuelve otra vez" },
  },
};

const Audio = {
  type: "object",
  properties: {
    id: { type: "string", format: "uuid" },
    evaluacion_id: { type: ["string", "null"], format: "uuid", description: "Evaluación final (fase 2) a la que pertenece" },
    id_zoho: { type: ["string", "null"] },
    email: { type: ["string", "null"] },
    tarea: { type: "string", example: "O-B2-1" },
    mime: { type: "string", example: "audio/webm" },
    bytes: { type: "integer" },
    duracion_segundos: { type: ["integer", "null"] },
    nombre: { type: "string", description: "<ID de Zoho o email>_<evaluación>_<fecha>.<ext>" },
    creado: { type: "string", format: "date-time" },
    url: { type: "string", example: "/api/v1/audios/{id}" },
  },
};

const Diagnostico = {
  type: "object",
  description: "Diagnóstico profesional opcional (CV frente a una ocupación ESCO, con MAP Habilidades). El CV no se expone.",
  properties: {
    ocupacion: { type: "string", description: "Ocupación de destino (clave interna, p. ej. enfermeria, camarero)" },
    cobertura: { type: ["number", "null"], description: "% de habilidades comprobadas que cumple" },
    tiene: { type: "array", items: { type: "string" }, description: "Habilidades ESCO que ya cumple (en español)" },
    faltan: { type: "array", items: { type: "string" }, description: "Habilidades ESCO que le faltan o debe reforzar" },
    fecha: { type: "string", format: "date-time" },
  },
};

const Pago = {
  type: "object",
  properties: {
    id: { type: "string", description: "ID del pedido en PayPal" },
    pasarela: { type: "string", example: "paypal" },
    producto: { type: "string", enum: ["certificado_nivel", "reserva_curso", "grupo_plazo"], description: "grupo_plazo: plazo de un viaje del gestor de grupos" },
    estado: { type: "string", example: "pagado" },
    importe: { type: "number", example: 9.9 },
    moneda: { type: "string", example: "EUR" },
    id_zoho: { type: ["string", "null"] },
    email: { type: ["string", "null"], description: "Se borra a los 30 días si no tiene cuenta" },
    detalle: { type: "object", description: "Reserva: curso, sede, semanas, inicio, matricula. Gestor de grupos (grupo_plazo): programa, participante (id de /grupos/participantes) y plazo" },
    creado: { type: "string", format: "date-time" },
    pagado: { type: "string", format: "date-time" },
  },
};

const Programa = {
  type: "object",
  description: "Gestor de grupos: un viaje de un colegio",
  properties: {
    id: { type: "string", format: "uuid" },
    id_zoho: { type: ["string", "null"], description: "El ID de la ficha de Zoho, si Zoho lo guardó con PUT /grupos/programas/{id}/zoho" },
    codigo: { type: "string", description: "Código de la landing pública" },
    nombre: { type: "string" },
    colegio: { type: "string" },
    destino: { type: "string" },
    fecha_inicio: { type: ["string", "null"], format: "date" },
    fecha_fin: { type: ["string", "null"], format: "date" },
    cierre_altas: { type: ["string", "null"], format: "date", description: "Hasta cuándo se dan de alta o de baja participantes" },
    estado: { type: "string", enum: ["borrador", "abierto", "cerrado", "archivado"] },
    participantes: { type: "integer", description: "Participantes activos" },
    clave_inscripcion: { type: ["string", "null"], example: "ABCD-2345", description: "Clave con la que alumnos y familias se registran en url_registro (vale con el programa abierto y antes del cierre)" },
    url_registro: { type: "string", format: "uri" },
    url_landing: { type: ["string", "null"], format: "uri", description: "Solo si la landing está publicada" },
    creado: { type: "string", format: "date-time" },
    actualizado: { type: "string", format: "date-time" },
  },
};

const Participante = {
  type: "object",
  description: "Gestor de grupos: un participante del viaje (el lead). Nunca incluye datos de salud ni ficheros.",
  properties: {
    id: { type: "string", format: "uuid" },
    programa_id: { type: "string", format: "uuid" },
    programa_id_zoho: { type: ["string", "null"] },
    programa: { type: "string", description: "Nombre del programa" },
    nombre: { type: "string" },
    email: { type: ["string", "null"], description: "Del participante (o de su cuenta). Los menores sin acceso propio no tienen" },
    menor: { type: "boolean" },
    con_cuenta: { type: "boolean", description: "Entra con su propia cuenta" },
    familia: {
      type: ["object", "null"],
      description: "Contacto de la familia (madre, padre o tutor). En menores es el contacto del lead",
      properties: { nombre: { type: ["string", "null"] }, email: { type: ["string", "null"] }, con_cuenta: { type: "boolean" } },
    },
    baja: { type: "boolean", description: "Dado de baja del viaje" },
    semaforo: { type: ["string", "null"], enum: ["verde", "ambar", "rojo", null], description: "verde: todo en orden; ambar: falta algo sin vencer; rojo: algo vencido o rechazado. null si está de baja" },
    pendientes: { type: "array", items: { type: "string" }, description: "Lo que le falta, en texto" },
    documentos: {
      type: ["object", "null"],
      properties: { obligatorios: { type: "integer" }, validados: { type: "integer" }, pendientes_de_revisar: { type: "integer" }, rechazados: { type: "integer" }, vencidos: { type: "integer" } },
    },
    pagos: { type: ["object", "null"], properties: { total: { type: "number" }, pagado: { type: "number" }, vencido: { type: "number" }, moneda: { type: "string", example: "EUR" } } },
    salud_completada: { type: ["boolean", "null"], description: "Ficha de salud completada con consentimiento (el contenido no sale de la app)" },
    alta: { type: "string", format: "date-time" },
    actualizado: { type: "string", format: "date-time", description: "Cambia con la baja, la cuenta, cada documento, cada pago y la ficha de salud" },
  },
};

const lista = (item: object) => ({
  type: "object",
  properties: { datos: { type: "array", items: item }, pagina: { type: "integer" }, limite: { type: "integer" }, hay_mas: { type: "boolean" } },
});

const paginado = [
  { name: "desde", in: "query", schema: { type: "string", format: "date-time" }, description: "Solo cambios desde esta fecha (para importar de forma incremental)" },
  { name: "limite", in: "query", schema: { type: "integer", default: 100, maximum: 500 } },
  { name: "pagina", in: "query", schema: { type: "integer", default: 1 } },
];
const email = { name: "email", in: "path", required: true, schema: { type: "string" } };
const r401 = { "401": { description: "Falta la clave o no es correcta" } };

const SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Evaluador de nivel · Carlos V — API para Zoho",
    version: "1.0.0",
    description:
      "Zoho consulta a demanda los alumnos del evaluador y su histórico de niveles, y marca quién es B2B. " +
      "Del gestor de grupos consulta los programas (viajes) y sus participantes (los leads), y guarda en cada programa el ID de su ficha. La app no escribe en Zoho. " +
      "Importación incremental recomendada: guardar la mayor fecha recibida y pedir ?desde= con ella.",
  },
  servers: [{ url: "/api/v1" }],
  security: [{ clave: [] }],
  components: { securitySchemes: { clave: { type: "http", scheme: "bearer", description: "Clave entregada por Awakelab" } }, schemas: { Alumno, Evaluacion, Programa, Participante } },
  paths: {
    "/alumnos": {
      get: {
        summary: "Alumnos nuevos o con cambios (incluido un test nuevo)",
        parameters: paginado,
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Alumno) } } }, ...r401 },
      },
    },
    "/alumnos/{email}": {
      get: {
        summary: "Ficha de un alumno con todo su histórico de niveles",
        parameters: [email],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { allOf: [Alumno, { type: "object", properties: { evaluaciones: { type: "array", items: Evaluacion }, diagnosticos_profesionales: { type: "array", items: Diagnostico } } }] },
              },
            },
          },
          "404": { description: "No existe" },
          ...r401,
        },
      },
    },
    "/alumnos/{email}/canal": {
      put: {
        summary: "Marcar a una persona como B2B (viene con un grupo) o B2C",
        description: "Con B2B la web no le ofrece cursos ni pasarela de pago. Puede enviarse antes de que la persona use el evaluador.",
        parameters: [email],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["canal"], properties: { canal: { type: "string", enum: ["B2B", "B2C"] }, id_presupuesto_grupo: { type: "string" } } },
            },
          },
        },
        responses: { "200": { description: "Guardado" }, "400": { description: "Datos no válidos" }, ...r401 },
      },
    },
    "/resultados/{id}": {
      get: {
        summary: "Entrada A: resultados del alumno que llegó con el enlace ?id=<ID de Zoho>, del más reciente al más antiguo",
        description: "Zoho manda al alumno a /test-adaptativo?id=<ID de su ficha>. No se le piden datos personales: el resultado queda asociado solo a ese ID.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9_.-]{1,64}$" } }],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: { id_zoho: { type: "string" }, resultados: { type: "array", items: Evaluacion } } } } } },
          "400": { description: "ID con formato no válido" },
          "404": { description: "Ese ID aún no ha hecho el test" },
          ...r401,
        },
      },
    },
    "/pagos": {
      get: {
        summary: "Pagos cobrados (PayPal), en orden de cobro, para marcar al alumno como pagado",
        description: "La referencia es el ID de Zoho si el alumno llegó con el enlace (?id=), o su email si vino por la web. Solo aparecen pagos capturados con el importe comprobado.",
        parameters: [...paginado, { name: "ref", in: "query", schema: { type: "string" }, description: "Solo los de este ID de Zoho o email" }],
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Pago) } } }, ...r401 },
      },
    },
    "/audios": {
      get: {
        summary: "Grabaciones de la expresión oral pendientes de descargar, en orden",
        description: "Zoho descarga cada una en url y confirma con DELETE /audios/{id}; entonces se borra del servidor. Sin confirmar, se borran a los 7 días.",
        parameters: [...paginado, { name: "ref", in: "query", schema: { type: "string" }, description: "Solo las de este ID de Zoho o email" }],
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Audio) } } }, ...r401 },
      },
    },
    "/audios/{id}": {
      get: {
        summary: "Descargar una grabación (binario, con Content-Disposition)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { "200": { description: "El audio" }, "404": { description: "No existe o ya se borró" }, ...r401 },
      },
      delete: {
        summary: "Confirmar la descarga: el audio se borra del servidor",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { "200": { description: "Borrado" }, "404": { description: "No existe o ya se borró" }, ...r401 },
      },
    },
    "/soporte": {
      get: {
        summary: "Incidencias técnicas del botón de soporte, en orden (para sistemas)",
        parameters: paginado,
        responses: { "200": { description: "OK" }, ...r401 },
      },
    },
    "/grupos/programas": {
      get: {
        tags: ["Gestor de grupos"],
        summary: "Programas (viajes) nuevos o con cambios",
        parameters: paginado,
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Programa) } } }, ...r401, "404": { description: "Gestor de grupos no activo en este entorno" } },
      },
    },
    "/grupos/programas/{id}/zoho": {
      put: {
        tags: ["Gestor de grupos"],
        summary: "Guardar en el programa el ID de la ficha de Zoho (oportunidad o presupuesto de grupo)",
        description: "Con null se quita. Después, /grupos/participantes?programa=<ID de Zoho> filtra por ese ID.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["id_zoho"], properties: { id_zoho: { type: ["string", "null"], pattern: "^[A-Za-z0-9_.-]{1,64}$" } } } } },
        },
        responses: { "200": { description: "Guardado" }, "400": { description: "Datos no válidos" }, "404": { description: "No existe" }, ...r401 },
      },
    },
    "/grupos/participantes": {
      get: {
        tags: ["Gestor de grupos"],
        summary: "Participantes (los leads del gestor) nuevos o con cambios: alta, baja, cuenta, documentos, pagos o salud",
        description: "Los pagos uno a uno están en /pagos (producto grupo_plazo, detalle.participante = id).",
        parameters: [...paginado, { name: "programa", in: "query", schema: { type: "string" }, description: "Solo los de este programa (nuestro id o su ID de Zoho)" }],
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Participante) } } }, ...r401, "404": { description: "Gestor de grupos no activo en este entorno" } },
      },
    },
    "/evaluaciones": {
      get: {
        summary: "Cada test terminado, en orden de fecha (entradas A y B)",
        parameters: paginado,
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Evaluacion) } } }, ...r401 },
      },
    },
  },
};

export function GET() {
  return Response.json(SPEC);
}
