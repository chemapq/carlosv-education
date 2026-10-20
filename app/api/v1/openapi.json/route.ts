// Contrato de la API v1 para Zoho (público: no contiene datos). Se lo pasamos a Paco (Carlos V).
export const dynamic = "force-static";

const Alumno = {
  type: "object",
  properties: {
    email: { type: "string" },
    nombre: { type: ["string", "null"] },
    apellidos: { type: ["string", "null"] },
    telefono: { type: ["string", "null"] },
    pais: { type: ["string", "null"] },
    fecha_nacimiento: { type: ["string", "null"], description: "YYYY-MM-DD" },
    objetivo: { type: ["string", "null"], description: "Qué necesita del español según la Orientación (mejorar, cert_prof, nacionalidad, pce) o el objetivo del test" },
    perfil: { type: ["string", "null"], enum: ["estudiante", "profesional", "universitario", "senior", "erasmus", null], description: "Perfil elegido en la entrevista de Orientación" },
    viene_con_grupo: { type: ["boolean", "null"], description: "Lo que respondió en el alta a «¿vienes con un grupo o agencia?»" },
    motivo_grupo: { type: ["string", "null"], enum: ["summer", "school", "uni", "other", null] },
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
    email: { type: "string" },
    idioma: { type: "string", example: "Español" },
    nivel: { type: "string", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    tipo: { type: "string", enum: ["clasico", "adaptativo", "certificacion", "final"], description: "final = nivel combinado de comprensión (adaptativo) y expresión escrita (rúbrica); es el que conviene usar" },
    verificado: { type: "boolean", description: "true si se hizo con sesión iniciada (email comprobado por la cuenta)" },
    detalle: { type: ["object", "null"], description: "Puntuaciones del test (gramática, pronunciación…)" },
    fecha: { type: "string", format: "date-time" },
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
      "Zoho consulta a demanda los alumnos del evaluador y su histórico de niveles, y marca quién es B2B. La app no escribe en Zoho. " +
      "Importación incremental recomendada: guardar la mayor fecha recibida y pedir ?desde= con ella.",
  },
  servers: [{ url: "/api/v1" }],
  security: [{ clave: [] }],
  components: { securitySchemes: { clave: { type: "http", scheme: "bearer", description: "Clave entregada por Awakelab" } }, schemas: { Alumno, Evaluacion } },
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
    "/evaluaciones": {
      get: {
        summary: "Cada test terminado, en orden de fecha",
        parameters: paginado,
        responses: { "200": { description: "OK", content: { "application/json": { schema: lista(Evaluacion) } } }, ...r401 },
      },
    },
  },
};

export function GET() {
  return Response.json(SPEC);
}
