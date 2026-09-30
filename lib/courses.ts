// ============================================================
// Catálogo de cursos — Carlos V Education
// Datos reales de https://www.carlosveducation.es/espanol-en-espana/cursos-de-espanol/
// Fuente de verdad para el motor de recomendación (M09) y la reserva (M11).
// (Precios en EUR, junio 2026. Cuando exista API/backoffice, sustituir por fetch.)
// ============================================================

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1";
export type City = "sevilla" | "malaga" | "madrid";

export type Sede = { id: string; city: City; name: string };

// Sedes reales (Madrid tiene dos campus). Valencia: en el board pero aún no en la
// web → pendiente de confirmar; no se incluye hasta validarlo.
export const SEDES: Sede[] = [
  { id: "sevilla", city: "sevilla", name: "Sevilla" },
  { id: "malaga", city: "malaga", name: "Málaga" },
  { id: "madrid-moncloa", city: "madrid", name: "Madrid · Moncloa" },
  { id: "madrid-retiro", city: "madrid", name: "Madrid · Retiro" },
];

// Semanas necesarias para pasar al SIGUIENTE nivel (curso intensivo 20h/sem).
export const WEEKS_TO_NEXT_LEVEL: Record<Cefr, number> = {
  A1: 5,
  A2: 6,
  B1: 12,
  B2: 12,
  C1: 12,
};

export const MATRICULA = 45; // € (todos los cursos)

// Modelo de precio:
//  - "weekly": tarifa por semana con dos tramos (1-5 semanas / 6+ semanas), por ciudad.
//  - "package": precio cerrado por variante (duración fija), por ciudad.
//  - "hourly": tarifa por hora según nº de alumnos.
type WeeklyPrice = { city: City; short: number; long: number }; // short = 1-5 sem, long = 6+
type PackagePrice = { id: string; label: string; city: City; price: number };

export type Course = {
  id: string;
  name: string;
  hoursPerWeek?: number;
  summary: string;
  levels: Cefr[];
  pricing:
    | { model: "weekly"; rates: WeeklyPrice[] }
    | { model: "package"; variants: PackagePrice[] }
    | { model: "hourly"; note: string };
  visaValid?: boolean;
  minAge?: number;
  note?: string;
};

export const COURSES: Course[] = [
  {
    id: "intensivo",
    name: "Curso Intensivo",
    hoursPerWeek: 20,
    summary: "20 h/semana (4 h/día). La vía más rápida para subir de nivel; incluye actividades culturales y apoyo para el visado.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    visaValid: true,
    pricing: {
      model: "weekly",
      rates: [
        { city: "sevilla", short: 185, long: 154 },
        { city: "malaga", short: 185, long: 154 },
        { city: "madrid", short: 195, long: 165 },
      ],
    },
  },
  {
    id: "semi-intensivo",
    name: "Curso Semi-intensivo",
    hoursPerWeek: 10,
    summary: "10 h/semana (2 h/día, mañanas). Ritmo cómodo para combinar el español con disfrutar de la ciudad.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    visaValid: false,
    pricing: {
      model: "weekly",
      rates: [
        { city: "sevilla", short: 95, long: 75 },
        { city: "malaga", short: 95, long: 75 },
        { city: "madrid", short: 105, long: 85 },
      ],
    },
    note: "No válido para solicitud de visado.",
  },
  {
    id: "extensivo-anual",
    name: "Curso Extensivo Anual",
    hoursPerWeek: 4,
    summary: "4 h/semana (2 días, tardes) durante el curso académico. Para quienes ya viven aquí y quieren avanzar sin prisa.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    visaValid: false,
    pricing: {
      model: "weekly",
      rates: [
        { city: "sevilla", short: 40, long: 35 },
        { city: "malaga", short: 40, long: 35 },
        { city: "madrid", short: 45, long: 40 },
      ],
    },
    note: "No válido para solicitud de visado. Grupos reducidos.",
  },
  {
    id: "larga-duracion",
    name: "Curso de Larga Duración",
    hoursPerWeek: 20,
    summary: "20 h/semana durante 1, 2 o 3 trimestres. Para un salto grande de nivel con apoyo de visado y orientación universitaria.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    visaValid: true,
    minAge: 16,
    pricing: {
      model: "package",
      variants: [
        { id: "9m", label: "9 meses", city: "sevilla", price: 4970 },
        { id: "11m", label: "11 meses", city: "sevilla", price: 5780 },
        { id: "12m", label: "12 meses", city: "sevilla", price: 6620 },
        { id: "9m", label: "9 meses", city: "malaga", price: 4970 },
        { id: "11m", label: "11 meses", city: "malaga", price: 5780 },
        { id: "12m", label: "12 meses", city: "malaga", price: 6620 },
        { id: "9m", label: "9 meses", city: "madrid", price: 5300 },
        { id: "11m", label: "11 meses", city: "madrid", price: 6180 },
        { id: "12m", label: "12 meses", city: "madrid", price: 7050 },
      ],
    },
  },
  {
    id: "dele",
    name: "Preparación DELE",
    hoursPerWeek: 10,
    summary: "20 h en 2 semanas para preparar el examen oficial DELE en centro acreditado. Tasa de examen no incluida.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    minAge: 16,
    pricing: {
      model: "package",
      variants: [
        { id: "20h", label: "20 h · 2 semanas", city: "sevilla", price: 185 },
        { id: "20h", label: "20 h · 2 semanas", city: "malaga", price: 185 },
        { id: "20h", label: "20 h · 2 semanas", city: "madrid", price: 195 },
      ],
    },
    note: "Tasa de examen DELE no incluida.",
  },
  {
    id: "ccse",
    name: "Preparación CCSE",
    summary: "3 h en 1 día para preparar la prueba CCSE (Conocimientos Constitucionales y Socioculturales), requisito para la nacionalidad española.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    pricing: {
      model: "package",
      variants: [
        { id: "3h", label: "3 h · 1 día", city: "sevilla", price: 60 },
        { id: "3h", label: "3 h · 1 día", city: "malaga", price: 60 },
        { id: "3h", label: "3 h · 1 día", city: "madrid", price: 60 },
      ],
    },
    note: "Incluye ayuda con la inscripción. Tasa de examen no incluida.",
  },
  {
    id: "privadas",
    name: "Clases Privadas",
    summary: "Clases individuales o en grupo reducido (hasta 3), con contenido a medida. Mínimo 5 horas.",
    levels: ["A1", "A2", "B1", "B2", "C1"],
    pricing: { model: "hourly", note: "Individual 35 €/h · pareja 40 €/h · tres alumnos 45 €/h. Mínimo 5 h." },
  },
];

export function getCourse(id: string): Course | undefined {
  return COURSES.find((c) => c.id === id);
}

export function cityOfSede(sedeId: string): City {
  return SEDES.find((s) => s.id === sedeId)?.city ?? "sevilla";
}

// Precio de un curso "weekly" para una ciudad y nº de semanas (incluye matrícula).
export function weeklyCoursePrice(course: Course, city: City, weeks: number): number | null {
  if (course.pricing.model !== "weekly") return null;
  const rate = course.pricing.rates.find((r) => r.city === city);
  if (!rate) return null;
  const perWeek = weeks >= 6 ? rate.long : rate.short;
  return perWeek * weeks + MATRICULA;
}

export function packagePrice(course: Course, city: City, variantId: string): number | null {
  if (course.pricing.model !== "package") return null;
  const v = course.pricing.variants.find((x) => x.city === city && x.id === variantId);
  return v ? v.price + MATRICULA : null;
}

// ============================================================
// Motor de recomendación (M09)
// nivel + objetivo (+ sub-objetivo) → curso + nº semanas + precio.
// ============================================================

export type SubObjective = "subir-nivel" | "unas-semanas";

// Objetivos que ya maneja la prospección + el nuevo CCSE/nacionalidad.
export type Objective =
  | "turista"
  | "cultura"
  | "pce"
  | "vivir_trabajar"
  | "negocios"
  | "cert_prof"
  | "nacionalidad"
  | string;

export type Recommendation = {
  courseId: string;
  courseName: string;
  weeks: number | null; // null si el curso es de paquete/horas
  reasonKey: string; // clave i18n del copy personalizado (se interpola en el cliente)
  level: Cefr; // nivel de partida (para interpolar la razón)
  toLevel?: Cefr | null; // nivel objetivo si aplica
};

const NEXT: Record<Cefr, Cefr | null> = { A1: "A2", A2: "B1", B1: "B2", B2: "C1", C1: null };

// Elige el tipo de curso según objetivo + sub-objetivo.
function pickCourseId(objective: Objective, sub: SubObjective): string {
  if (objective === "nacionalidad") return "ccse";
  if (objective === "cert_prof") return "dele";
  if (sub === "unas-semanas") return "semi-intensivo";
  return "intensivo"; // subir de nivel / vivir-trabajar / pce / negocios → intensivo 20h
}

export function recommendCourse(input: {
  level: Cefr;
  objective: Objective;
  sub: SubObjective;
  weeksIfShort?: number; // semanas elegidas si "unas semanas"
}): Recommendation {
  const { level, objective, sub } = input;
  const courseId = pickCourseId(objective, sub);
  const course = getCourse(courseId)!;

  // Cursos de paquete (CCSE/DELE): sin semanas variables.
  if (course.pricing.model !== "weekly") {
    return {
      courseId,
      courseName: course.name,
      weeks: null,
      level,
      toLevel: null,
      reasonKey: courseId === "ccse" ? "reco.reasonCCSE" : "reco.reasonDELE",
    };
  }

  // Curso weekly (intensivo/semi): calcular semanas.
  if (sub === "subir-nivel") {
    const weeks = WEEKS_TO_NEXT_LEVEL[level];
    const toLevel = NEXT[level];
    return {
      courseId,
      courseName: course.name,
      weeks,
      level,
      toLevel,
      reasonKey: toLevel ? "reco.reasonSubir" : "reco.reasonTop",
    };
  }

  // "unas semanas": experiencia, sin fijar salto de nivel.
  const weeks = Math.max(1, Math.min(12, input.weeksIfShort ?? 4));
  return {
    courseId,
    courseName: course.name,
    weeks,
    level,
    toLevel: null,
    reasonKey: "reco.reasonSemanas",
  };
}
