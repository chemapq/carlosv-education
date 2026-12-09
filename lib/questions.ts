// ============================================================
// Test de Nivel de Español — Carlos V Education
// Digitalización del test oficial CVE (Sección 1: 75 preguntas
// de opción múltiple · Sección 2: 5 expresiones · Sección 3: 4 textos)
// Clave de respuestas y nivel MCER por pregunta.
// ============================================================

import { mezclar } from "./banco";

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type MCQuestion = {
  id: number;
  context?: string; // diálogo o enunciado previo
  prompt: string; // frase con el hueco ____
  options: string[]; // [a, b, c, d]
  answer: number; // índice 0–3 de la opción correcta
  level: Cefr;
};

export const MC_QUESTIONS: MCQuestion[] = [
  // --- A1: ser/estar, presente, gustar, reflexivos ---
  { id: 1, prompt: "Juan ____ de España.", options: ["eres", "es", "está", "soy"], answer: 1, level: "A1" },
  { id: 2, prompt: "La caja ____ en el armario.", options: ["estás", "es", "está", "somos"], answer: 2, level: "A1" },
  { id: 3, prompt: "Mis hermanos ____ contentos.", options: ["son", "están", "estando", "siendo"], answer: 1, level: "A1" },
  { id: 4, prompt: "El director ____ escribiendo en la pizarra.", options: ["siendo", "es", "estando", "está"], answer: 3, level: "A1" },
  { id: 5, prompt: "Mi amigo ____ al colegio.", options: ["va", "vas", "ir", "voy"], answer: 0, level: "A1" },
  { id: 6, prompt: "Yo ____ trabajar.", options: ["voy", "voy a", "ir", "ir a"], answer: 1, level: "A1" },
  { id: 7, prompt: "Me ____ el café.", options: ["gustas", "gustar", "gusto", "gusta"], answer: 3, level: "A1" },
  { id: 8, prompt: "____ gusta bailar.", options: ["A ti", "Tú", "Te", "Tu"], answer: 2, level: "A1" },
  { id: 9, prompt: "A mis amigos ____ gustan ____.", options: ["les, el coche", "le, el coche", "los, los coches", "les, los coches"], answer: 3, level: "A2" },
  { id: 10, prompt: "Tú ____ paella.", options: ["cocinas", "cocino", "cociné", "cocinan"], answer: 0, level: "A1" },
  { id: 11, prompt: "Ella ____ tortilla.", options: ["coman", "comes", "come", "como"], answer: 2, level: "A1" },
  { id: 12, prompt: "Ustedes ____ en Madrid.", options: ["vivimos", "viven", "vives", "vive"], answer: 1, level: "A1" },
  { id: 13, prompt: "Yo ____ los deberes.", options: ["hago", "hace", "hizo", "haga"], answer: 0, level: "A1" },
  { id: 14, prompt: "Yo ____ al tenis.", options: ["jugo", "juego", "jugó", "juegue"], answer: 1, level: "A1" },
  { id: 15, prompt: "Mi abuela ____ mucho.", options: ["duermo", "duermes", "duerma", "duerme"], answer: 3, level: "A1" },
  { id: 16, prompt: "Tú ____ temprano.", options: ["tú levantas", "te levantas", "te levanto", "te levanta"], answer: 1, level: "A1" },
  { id: 17, prompt: "Yo ____ regalos.", options: ["doy", "de", "dé", "da"], answer: 0, level: "A1" },
  { id: 18, prompt: "Yo ____ al director.", options: ["conoce", "conozco", "conocerá", "conocéis"], answer: 1, level: "A1" },

  // --- A2: pronombres OD/OI, léxico, pretérito ---
  { id: 19, context: "¿Tienes el dibujo hecho?", prompt: "Sí, ____ tengo.", options: ["la", "lo", "le", "se"], answer: 1, level: "A2" },
  { id: 20, context: "¿Cuándo vas a estudiar los verbos?", prompt: "____ voy a estudiar mañana.", options: ["Les", "Las", "Los", "Se"], answer: 2, level: "A2" },
  { id: 21, context: "¿Me preparas el desayuno?", prompt: "Sí, ____ preparo.", options: ["te lo", "te la", "se lo", "te le"], answer: 0, level: "A2" },
  { id: 22, context: "¿Qué palabra no es de este grupo?", prompt: "", options: ["pluma", "lápiz", "rotulador", "pizarra"], answer: 3, level: "A2" },
  { id: 23, context: "¿Qué palabra no es de este grupo?", prompt: "", options: ["periódico", "gato", "revista", "libro"], answer: 1, level: "A2" },
  { id: 24, context: "¿Qué palabra no es de este grupo?", prompt: "", options: ["ingeniero", "arquitecto", "médico", "sucio"], answer: 3, level: "A2" },
  { id: 25, context: "¿Qué palabra no es de este grupo?", prompt: "", options: ["leer", "alegre", "feliz", "contento"], answer: 0, level: "A2" },
  { id: 26, context: "¿Qué palabra no es de este grupo?", prompt: "", options: ["primo", "hermana", "silla", "abuelo"], answer: 2, level: "A2" },
  { id: 27, prompt: "Yo ____ a la biblioteca ayer.", options: ["fue", "fui", "fuera", "fueron"], answer: 1, level: "A2" },
  { id: 28, prompt: "Tú ____ los verbos anoche.", options: ["estudia", "estudié", "estudiaste", "estudio"], answer: 2, level: "A2" },
  { id: 29, prompt: "Luisa ____ su portátil el mes pasado.", options: ["vendió", "vende", "vender", "vendí"], answer: 0, level: "A2" },
  { id: 30, prompt: "Carlos y yo ____ el martes pasado.", options: ["salí", "salió", "salieron", "salimos"], answer: 3, level: "A2" },
  { id: 31, prompt: "Ustedes ____ reuniones ayer.", options: ["tienen", "tuvisteis", "tuviste", "tuvieron"], answer: 3, level: "A2" },
  { id: 32, prompt: "Yo ____ la colada la semana pasada.", options: ["hice", "hizo", "haga", "hagas"], answer: 0, level: "A2" },
  { id: 33, prompt: "Tú nos ____ la verdad.", options: ["dijimos", "dije", "dijiste", "dijeron"], answer: 2, level: "A2" },

  // --- A2/B1: imperfecto y contraste ---
  { id: 34, prompt: "De pequeño, yo ____ bajo.", options: ["eres", "eras", "era", "sois"], answer: 2, level: "A2" },
  { id: 35, prompt: "En 2015 nosotros ____ once años.", options: ["teníamos", "teníais", "tenías", "tenía"], answer: 0, level: "A2" },
  { id: 36, prompt: "Ella ____ mucho en su juventud.", options: ["trabajabas", "trabajaba", "trabaja", "trabajé"], answer: 1, level: "A2" },
  { id: 37, prompt: "Antes los estudiantes ____ a la escuela andando.", options: ["iba", "íbamos", "iban", "ibas"], answer: 2, level: "A2" },
  { id: 38, prompt: "Cuando ____ 17 años, ____ el carné de conducir.", options: ["tuve, sacaba", "tenía, saqué", "tenía, sacaba", "tengo, saqué"], answer: 1, level: "B1" },
  { id: 39, prompt: "Ayer ____ durante 3 horas.", options: ["estudiaba", "estudio", "estudie", "estudié"], answer: 3, level: "B1" },
  { id: 40, prompt: "Mientras ____, de repente el móvil ____.", options: ["comí, sonó", "comí, sonaba", "comía, sonaba", "comía, sonó"], answer: 3, level: "B1" },
  { id: 41, prompt: "Anoche, cuando llegué a casa, el bebé ____ desde hacía una hora.", options: ["lloraba", "lloró", "llora", "llorará"], answer: 0, level: "B1" },
  { id: 42, prompt: "Ayer ____ y ____ un documental.", options: ["comíamos, vimos", "comimos, veíamos", "comimos, vimos", "comíamos, veíamos"], answer: 2, level: "B1" },

  // --- B1: pronombres dobles, por/para, perfecto, futuro ---
  { id: 43, context: "¿A quién dedicas tus canciones?", prompt: "____ dedico a mi familia.", options: ["Se lo", "Se las", "Le lo", "Le los"], answer: 1, level: "B1" },
  { id: 44, context: "¿Ya le diste a tu jefe el informe?", prompt: "Sí, ya ____ di.", options: ["se la", "te lo", "me la", "se lo"], answer: 3, level: "B1" },
  { id: 45, context: "¿Cuándo me vas a dar el resultado?", prompt: "____ doy cuando pueda.", options: ["Me lo", "Se la", "Te lo", "Te la"], answer: 2, level: "B1" },
  { id: 46, prompt: "Gracias ____ tu ayuda.", options: ["por", "para"], answer: 0, level: "B1" },
  { id: 47, prompt: "Corro ____ estar en forma.", options: ["por", "para"], answer: 1, level: "B1" },
  { id: 48, prompt: "Ahorro dinero ____ comprarme una moto.", options: ["por", "para"], answer: 1, level: "B1" },

  // --- B1/B2: subjuntivo presente ---
  { id: 49, prompt: "Es importante que los trabajadores ____ los informes.", options: ["hacer", "hacen", "harán", "hagan"], answer: 3, level: "B1" },
  { id: 50, prompt: "Me extraña que tú ____ a tiempo.", options: ["llegas", "llegues", "llegué", "llegaste"], answer: 1, level: "B1" },
  { id: 51, prompt: "Te aconsejo que ____ más agua.", options: ["bebes", "bebas", "bebiste", "bebe"], answer: 1, level: "B1" },
  { id: 52, context: "¿Quieres que te ____?", prompt: "", options: ["lleves", "lleve", "lleva", "llevo"], answer: 1, level: "B1" },
  { id: 53, prompt: "Creo que el examen ____ fácil.", options: ["es", "sea", "seré", "vaya"], answer: 0, level: "B1" },
  { id: 54, prompt: "Dudo que su madre ____ la verdad.", options: ["supo", "sabe", "sepa", "sabrá"], answer: 2, level: "B2" },
  { id: 55, prompt: "Ojalá que mi novio me ____ una sorpresa.", options: ["dé", "des", "da", "di"], answer: 0, level: "B1" },
  { id: 56, prompt: "Pensamos que no ____ problema.", options: ["haya", "habrán", "ha", "hay"], answer: 3, level: "B2" },

  // --- B1: pretérito perfecto y futuro ---
  { id: 57, prompt: "Antonio ha ____ la ventana.", options: ["rompió", "rompe", "rompa", "roto"], answer: 3, level: "B1" },
  { id: 58, prompt: "Mi hermano no ha ____ el marisco.", options: ["comido", "comida", "comer", "comiste"], answer: 0, level: "B1" },
  { id: 59, prompt: "El niño no se ____ despertado todavía.", options: ["hemos", "ha", "hubo", "habrás"], answer: 1, level: "B1" },
  { id: 60, prompt: "El jefe ____ mañana.", options: ["vendrá", "vino", "vine", "vendré"], answer: 0, level: "B1" },
  { id: 61, prompt: "Lucas ____ la receta luego.", options: ["tuve", "tendré", "tendrás", "tendrá"], answer: 3, level: "B1" },
  { id: 62, prompt: "Ana y yo ____ ir la semana que viene.", options: ["vamos", "vamos en", "vamos a", "van a"], answer: 2, level: "A2" },
  { id: 63, prompt: "Mis colegas iban ____ una película.", options: ["a ver", "ver", "haber", "fueron"], answer: 0, level: "B1" },

  // --- B2/C1: subjuntivo pasado, condicionales, pluscuamperfecto ---
  { id: 64, prompt: "Era importante que ____.", options: ["estudia", "estudiara", "estudiaría", "estudiará"], answer: 1, level: "B2" },
  { id: 65, prompt: "Los profesores prohibieron que sus alumnos ____.", options: ["salen", "salieron", "salieran", "saldrán"], answer: 2, level: "B2" },
  { id: 66, prompt: "Si ____ presidente, eliminaría el desempleo.", options: ["soy", "fui", "era", "fuera"], answer: 3, level: "B2" },
  { id: 67, prompt: "Si tuviera dinero, ____ a Australia.", options: ["iría", "voy", "iré", "fui"], answer: 0, level: "B2" },
  { id: 68, prompt: "Si ____ el informe, no habría tenido este problema.", options: ["he hecho", "hubiera hecho", "había hecho", "haya hecho"], answer: 1, level: "B2" },
  { id: 69, prompt: "No habrías suspendido si ____ estudiado.", options: ["has", "habías", "hayas", "hubieras"], answer: 3, level: "B2" },
  { id: 70, context: "¿No me has dicho que yo te ____?", prompt: "", options: ["gusta", "gustas", "gusto", "gustan"], answer: 2, level: "B1" },
  { id: 71, prompt: "El paciente ya ____ salido cuando el dentista llegó.", options: ["ha", "haya", "habrá", "había"], answer: 3, level: "B1" },
  { id: 72, prompt: "Espero que el tren ____.", options: ["haya llegado", "llegó", "llega", "va a llegar"], answer: 0, level: "B2" },
  { id: 73, prompt: "Si ____, no salgo.", options: ["llueva", "llovería", "llueve", "haya llovido"], answer: 2, level: "B1" },
  { id: 74, prompt: "La calefacción no ____ desde que ____.", options: ["funciona, nos mudamos", "trabaja, nos mudamos", "funciona, nos movemos", "trabaja, nos movemos"], answer: 0, level: "B2" },
  { id: 75, context: "¿Es que no ____ de que ya he apuntado mis ____?", prompt: "", options: ["te das cuenta, hechos", "realizas, datos", "realizas, hechos", "te das cuenta, datos"], answer: 3, level: "C1" },
];

// Sección 2 — Expresiones idiomáticas (definir en español)
export type Expression = { id: number; phrase: string; meaning: string; level: Cefr };
export const EXPRESSIONS: Expression[] = [
  { id: 76, phrase: "Costar un ojo de la cara", meaning: "Ser muy caro / costar mucho dinero.", level: "B2" },
  { id: 77, phrase: "Ponerse morado", meaning: "Comer o beber en gran cantidad, hasta saciarse.", level: "B2" },
  { id: 78, phrase: "Estar tieso", meaning: "No tener nada de dinero.", level: "B2" },
  { id: 79, phrase: "Estar enganchado a algo", meaning: "Estar muy aficionado o adicto a algo.", level: "B2" },
  { id: 80, phrase: "Ser uña y carne", meaning: "Ser dos personas inseparables, muy amigas.", level: "C1" },
];

// Sección 3 — Prueba escrita (auto-nivelada)
// Frases de la práctica de pronunciación de /evaluacion (el alumno las escucha y las repite).
export const PRON_SENTENCES = [
  "Hola, me llamo Ana y vivo en Madrid.",
  "Me gustaría reservar una habitación para dos noches.",
  "Aunque llovía, decidimos pasear por el casco antiguo.",
];

export type WrittenPrompt = { id: string; band: string; prompt: string; tip: string };
export const WRITTEN_PROMPTS: WrittenPrompt[] = [
  { id: "3.1", band: "A1–A2", prompt: "Describe un día normal en tu vida (rutina, casa, familia, aficiones, comidas, estudios). Usa el presente simple.", tip: "Presente simple · 5–6 líneas" },
  { id: "3.2", band: "B1–B2", prompt: "Describe un hecho importante en tu vida. Usa los tiempos de pasado.", tip: "Pretérito e imperfecto · 5–6 líneas" },
  { id: "3.3", band: "B2–C1", prompt: "Tu amigo empieza en la universidad en pocos días. Aconséjale sobre cómo tener buenos resultados usando el subjuntivo.", tip: "Subjuntivo · 5–6 líneas" },
  { id: "3.4", band: "B2–C2", prompt: "¿Cómo hubiera sido tu vida si hubieras nacido hace 100 años?", tip: "Condicional compuesto · 5–6 líneas" },
];

// Las opciones de imagen, audio y vídeo se escribieron con la correcta casi siempre
// primera: se barajan una vez por id (orden estable entre visitas, no adivinable).
function barajar<T extends { id: number; options: string[]; answer: number }>(q: T): T {
  return { ...q, ...mezclar(q.id, q.options[q.answer], q.options.filter((_, i) => i !== q.answer)) };
}

// Sección 4 — Vocabulario en imágenes (imagen → palabra). Emoji como ilustración
// (sustituible por imágenes/ilustraciones reales sin cambiar la lógica).
export type ImageQuestion = { id: number; image: string; options: string[]; answer: number; level: Cefr };
export const IMG_QUESTIONS: ImageQuestion[] = ([
  { id: 201, image: "🍎", options: ["plátano", "manzana", "naranja", "pan"], answer: 1, level: "A1" },
  { id: 202, image: "🐕", options: ["gato", "caballo", "perro", "pez"], answer: 2, level: "A1" },
  { id: 203, image: "🏠", options: ["coche", "árbol", "mesa", "casa"], answer: 3, level: "A1" },
  { id: 204, image: "🚗", options: ["coche", "tren", "avión", "barco"], answer: 0, level: "A1" },
  { id: 205, image: "🐟", options: ["pájaro", "pez", "perro", "rana"], answer: 1, level: "A1" },
  { id: 206, image: "☂️", options: ["sombrero", "zapato", "paraguas", "guante"], answer: 2, level: "A2" },
  { id: 207, image: "🕐", options: ["reloj", "libro", "teléfono", "llave"], answer: 0, level: "A2" },
  { id: 208, image: "🧀", options: ["huevo", "leche", "queso", "carne"], answer: 2, level: "A2" },
  // Vocabulario menos frecuente (B1/B2) — sube la dificultad
  { id: 209, image: "🧭", options: ["brújula", "reloj", "mapa", "linterna"], answer: 0, level: "B1" },
  { id: 210, image: "🔒", options: ["candado", "llave", "botón", "cadena"], answer: 0, level: "B1" },
  { id: 211, image: "🪜", options: ["escalera", "estantería", "andamio", "valla"], answer: 0, level: "B1" },
  { id: 212, image: "⚙️", options: ["engranaje", "tornillo", "muelle", "tuerca"], answer: 0, level: "B2" },
  { id: 213, image: "🔬", options: ["microscopio", "telescopio", "lupa", "cámara"], answer: 0, level: "B2" },
  { id: 214, image: "🧯", options: ["extintor", "termo", "bombona", "aerosol"], answer: 0, level: "B2" },
] satisfies ImageQuestion[]).map(barajar);

// Sección 5 — Comprensión auditiva (audio → palabra/frase). `audio` = texto que
// se reproduce con voz (TTS es-ES). Incluye pares mínimos y frases.
export type ListenQuestion = { id: number; audio: string; options: string[]; answer: number; level: Cefr };
export const LISTEN_QUESTIONS: ListenQuestion[] = ([
  { id: 301, audio: "vino", options: ["pino", "vino", "fino", "vio"], answer: 1, level: "A1" },
  { id: 302, audio: "perro", options: ["pero", "perro", "pelo", "pera"], answer: 1, level: "A2" },
  { id: 303, audio: "¿Cómo te llamas?", options: ["¿Cómo te llamas?", "¿Cómo estás?", "¿Dónde vives?", "¿Qué haces?"], answer: 0, level: "A1" },
  { id: 304, audio: "cocina", options: ["oficina", "cocina", "vecina", "cortina"], answer: 1, level: "A2" },
  { id: 305, audio: "Tengo veinte años", options: ["Tengo veinte años", "Tengo treinta años", "Tengo dos años", "Tengo veinte euros"], answer: 0, level: "A2" },
  { id: 306, audio: "Mañana iré al médico", options: ["Mañana iré al médico", "Ayer fui al médico", "Hoy voy al mercado", "Mañana iré al banco"], answer: 0, level: "B1" },
  // Comprensión más exigente (B1→C1): distractores por tiempo, modo y significado
  { id: 307, audio: "Cuando llegué a casa, ya habían cenado.", options: ["Cuando llegué a casa, ya habían cenado.", "Cuando llego a casa, ya cenan.", "Cuando llegué a casa, aún cenaban.", "Cuando llegaba a casa, cenaron."], answer: 0, level: "B1" },
  { id: 308, audio: "Me gustaría que me acompañaras al médico.", options: ["Me gustaría que me acompañaras al médico.", "Me gusta que me acompañes al médico.", "Me gustaría acompañarte al médico.", "Me gustaba que me acompañaras al médico."], answer: 0, level: "B1" },
  { id: 309, audio: "Aunque estudió mucho, no aprobó el examen.", options: ["Aunque estudió mucho, no aprobó el examen.", "Como estudió mucho, aprobó el examen.", "Aunque estudia mucho, no aprueba el examen.", "Aunque estudió poco, no aprobó el examen."], answer: 0, level: "B2" },
  { id: 310, audio: "Ojalá hubiéramos reservado las entradas antes.", options: ["Ojalá hubiéramos reservado las entradas antes.", "Ojalá reservemos las entradas antes.", "Ojalá reserváramos las entradas antes.", "Ojalá habíamos reservado las entradas antes."], answer: 0, level: "B2" },
  { id: 311, audio: "De haberlo sabido, no habría venido a la reunión.", options: ["De haberlo sabido, no habría venido a la reunión.", "Si lo sé, no vengo a la reunión.", "De saberlo, no vendría a la reunión.", "De haberlo sabido, no habría ido a la reunión."], answer: 0, level: "C1" },
  { id: 312, audio: "Por más que insistas, no pienso cambiar de opinión.", options: ["Por más que insistas, no pienso cambiar de opinión.", "Por mucho que insistes, no cambio de opinión.", "Aunque insistas, cambiaré de opinión.", "Por más que insistieras, no pensaba cambiar de opinión."], answer: 0, level: "C1" },
] satisfies ListenQuestion[]).map(barajar);

// Sección 6 — Comprensión audiovisual (vídeo → comprensión). `video` = ruta del
// clip. Solo en la certificación de nivel. (Clips sustituibles por material de
// examen propio sin cambiar la lógica.)
export type VideoQuestion = { id: number; video: string; prompt: string; options: string[]; answer: number; level: Cefr };
export const VIDEO_QUESTIONS: VideoQuestion[] = ([
  { id: 401, video: "/brand/video/welcome-es.mp4", prompt: "Según el vídeo, ¿qué es Carlos V Education?", options: ["Una escuela de español en España", "Una agencia de viajes", "Un restaurante", "Un banco"], answer: 0, level: "A2" },
  { id: 402, video: "/brand/video/welcome-es.mp4", prompt: "¿A quién se dirige principalmente el vídeo?", options: ["A personas que quieren aprender español", "A médicos españoles", "A turistas de compras", "A empresas de tecnología"], answer: 0, level: "B1" },
  // Comprensión inferencial (B2/C1)
  { id: 403, video: "/brand/video/welcome-es.mp4", prompt: "¿Cuál es el tono general del vídeo?", options: ["Acogedor y motivador", "Formal y técnico", "Serio y de advertencia", "Irónico"], answer: 0, level: "B2" },
  { id: 404, video: "/brand/video/welcome-es.mp4", prompt: "¿Cuál es el propósito comunicativo principal del vídeo?", options: ["Presentar la escuela e invitar a aprender español", "Vender un dispositivo tecnológico", "Explicar un trámite administrativo", "Informar del tiempo en Madrid"], answer: 0, level: "B1" },
] satisfies VideoQuestion[]).map(barajar);

export const TOTAL_MC = MC_QUESTIONS.length;
