// ============================================================
// Banco de ítems ORIGINALES de Awakelab (no copiados de exámenes oficiales),
// alineados con el MCER y con los inventarios del Plan Curricular del
// Instituto Cervantes (PCIC). Complementa el test propio de Carlos V
// (lib/questions.ts), que no tiene C2 y apenas C1.
//
// Cada ítem se escribe con la respuesta correcta (`ok`) y los distractores
// (`mal`); el orden de las opciones se mezcla de forma determinista por id,
// así la correcta no cae siempre en la misma posición y no cambia entre visitas.
// `pcic`: contenido que mide (rúbrica para revisar el banco con Mar).
// Ids: gramática 1000+, vocabulario 2000+, comprensión lectora 3000+.
// Dificultad: a priori la del nivel; scripts/calibrar-banco.ts la ajusta con datos reales.
// ============================================================

import type { Cefr, MCQuestion } from "./questions";

export type ReadingQuestion = { id: number; text: string; prompt: string; options: string[]; answer: number; level: Cefr; pcic: string };
export type BancoItem = MCQuestion & { pcic: string };

type Fuente = { id: number; level: Cefr; prompt: string; ok: string; mal: [string, string, string]; pcic: string; context?: string };
type FuenteLectura = { level: Cefr; text: string; pcic: string; preguntas: { id: number; prompt: string; ok: string; mal: [string, string, string] }[] };

// Mezcla determinista (LCG sembrado con el id): mismas opciones y orden en cada visita.
export function mezclar(id: number, ok: string, mal: string[]): { options: string[]; answer: number } {
  // Mezcla del id (finalizador de murmur3): ids consecutivos no dan el mismo orden.
  let s = Math.imul(id ^ (id >>> 16), 0x85ebca6b);
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
  s = (s ^ (s >>> 16)) >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const options = [ok, ...mal];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { options, answer: options.indexOf(ok) };
}

const item = (f: Fuente): BancoItem => ({ id: f.id, level: f.level, prompt: f.prompt, context: f.context, pcic: f.pcic, ...mezclar(f.id, f.ok, f.mal) });

// ---------------- Gramática y uso ----------------
const GRAMATICA: Fuente[] = [
  // A1 · presente, ser/estar/hay, artículos, posesivos, interrogativos, gustar, preposiciones de lugar
  { id: 1001, level: "A1", prompt: "En mi clase ____ veinte estudiantes.", ok: "hay", mal: ["están", "es", "tiene"], pcic: "Hay (existencia) frente a estar" },
  { id: 1002, level: "A1", prompt: "¿____ vives? —En Sevilla.", ok: "Dónde", mal: ["Qué", "Cuándo", "Cuál"], pcic: "Interrogativos" },
  { id: 1003, level: "A1", prompt: "____ hermana de Ana es médica.", ok: "La", mal: ["El", "Los", "Un"], pcic: "Artículo determinado: género y número" },
  { id: 1004, level: "A1", prompt: "—¿De quién son estos libros? —Son ____.", ok: "míos", mal: ["mi", "mis", "me"], pcic: "Posesivos tónicos" },
  { id: 1005, level: "A1", prompt: "Nosotros ____ español los lunes y los miércoles.", ok: "estudiamos", mal: ["estudian", "estudio", "estudias"], pcic: "Presente regular: concordancia" },
  { id: 1006, level: "A1", prompt: "¿Cuántos años ____ tu padre?", ok: "tiene", mal: ["es", "está", "hay"], pcic: "Tener para la edad" },
  { id: 1007, level: "A1", prompt: "Me gustan mucho ____.", ok: "las películas de acción", mal: ["la película de acción", "el cine", "ir al cine"], pcic: "Gustar: concordancia con el sujeto" },
  { id: 1008, level: "A1", prompt: "El banco está ____ la farmacia y el supermercado.", ok: "entre", mal: ["en", "de", "con"], pcic: "Preposiciones y locuciones de lugar" },
  // A2 · perfecto/indefinido/imperfecto, pronombres OD+OI, comparativos, perífrasis, estar + gerundio
  { id: 1101, level: "A2", prompt: "Hoy ya ____ dos cafés con leche.", ok: "he tomado", mal: ["tomaba", "tomaré", "tomo"], pcic: "Pretérito perfecto con marcadores de hoy" },
  { id: 1102, level: "A2", prompt: "El año pasado ____ a Italia con mis padres.", ok: "fuimos", mal: ["hemos ido", "iremos", "vamos"], pcic: "Pretérito indefinido con marcadores del pasado" },
  { id: 1103, level: "A2", prompt: "Cuando era pequeño, siempre ____ en la playa con mis primos.", ok: "jugaba", mal: ["jugué", "he jugado", "jugaré"], pcic: "Imperfecto para acciones habituales" },
  { id: 1104, level: "A2", prompt: "—¿Me traes mis gafas? —Ya ____ he dejado en la mesa.", ok: "te las", mal: ["te los", "se las", "las te"], pcic: "Pronombres de OI + OD" },
  { id: 1105, level: "A2", prompt: "Mi hermano es ____ alto ____ yo.", ok: "más / que", mal: ["más / de", "tan / que", "muy / que"], pcic: "Comparativos de superioridad" },
  { id: 1106, level: "A2", prompt: "Mañana ____ que levantarme a las seis.", ok: "tengo", mal: ["debo", "hay", "voy"], pcic: "Perífrasis de obligación: tener que" },
  { id: 1107, level: "A2", prompt: "No puedo hablar ahora, ____ cenando.", ok: "estoy", mal: ["soy", "he", "tengo"], pcic: "Estar + gerundio" },
  { id: 1108, level: "A2", prompt: "Ayer no ____ a clase porque estaba enfermo.", ok: "fui", mal: ["iba", "he ido", "voy"], pcic: "Contraste indefinido / imperfecto" },
  // B1 · presente de subjuntivo (único del nivel en el PCIC), futuro de probabilidad, pluscuamperfecto, estilo indirecto en presente, relativos
  { id: 1201, level: "B1", prompt: "Cuando ____ a Madrid, te llamaré.", ok: "llegue", mal: ["llego", "llegaré", "llegaba"], pcic: "Subjuntivo en temporales con valor de futuro" },
  { id: 1202, level: "B1", prompt: "Quiero que tú ____ conmigo a la fiesta.", ok: "vengas", mal: ["vienes", "vendrás", "venir"], pcic: "Subjuntivo con verbos de voluntad" },
  { id: 1203, level: "B1", prompt: "—¿Dónde está Juan? —No lo sé, ____ en casa todavía.", ok: "estará", mal: ["estaba", "estuvo", "esté"], pcic: "Futuro imperfecto con valor de probabilidad" },
  { id: 1204, level: "B1", prompt: "Cuando llegué a la estación, el tren ya ____.", ok: "había salido", mal: ["salió", "ha salido", "sale"], pcic: "Pluscuamperfecto: anterioridad en el pasado" },
  { id: 1205, level: "B1", prompt: "«Termina el informe antes del viernes». → Mi jefe me dice que ____ el informe antes del viernes.", ok: "termine", mal: ["termino", "terminaré", "terminara"], pcic: "Estilo indirecto en presente: peticiones" },
  { id: 1206, level: "B1", prompt: "Ojalá mañana no ____.", ok: "llueva", mal: ["llueve", "lloverá", "llover"], pcic: "Ojalá + subjuntivo" },
  { id: 1207, level: "B1", prompt: "Te presto el libro para que lo ____ en vacaciones.", ok: "leas", mal: ["lees", "leerás", "leer"], pcic: "Finales con para que + subjuntivo" },
  { id: 1208, level: "B1", prompt: "Es la chica ____ te hablé ayer.", ok: "de la que", mal: ["que", "la que", "cual"], pcic: "Relativos con preposición" },
  // B2 · subjuntivo (opinión negada, como si, relativas), condicional compuesto, concesivas, pasiva refleja, perífrasis
  { id: 1301, level: "B2", prompt: "No creo que ____ razón en este asunto.", ok: "tengas", mal: ["tienes", "tendrás", "tener"], pcic: "Subjuntivo con opinión negada" },
  { id: 1302, level: "C1", prompt: "Habla como si lo ____ todo.", ok: "supiera", mal: ["sabe", "sabría", "sepa"], pcic: "Como si + imperfecto de subjuntivo (PCIC C1)" },
  { id: 1303, level: "B2", prompt: "Si me lo hubieras dicho antes, te ____.", ok: "habría ayudado", mal: ["ayudaré", "ayudé", "he ayudado"], pcic: "Condicionales irreales del pasado" },
  { id: 1304, level: "B2", prompt: "Aunque me ____ un millón de euros, no vendería esta casa.", ok: "dieran", mal: ["dan", "darán", "daban"], pcic: "Concesivas hipotéticas con aunque" },
  { id: 1305, level: "B2", prompt: "Busco un piso que ____ terraza y esté cerca del centro.", ok: "tenga", mal: ["tiene", "tendrá", "tuvo"], pcic: "Relativas con antecedente desconocido" },
  { id: 1306, level: "B2", prompt: "En esta tienda ____ ordenadores de segunda mano.", ok: "se venden", mal: ["se vende", "se vendan", "son vendido"], pcic: "Pasiva refleja" },
  { id: 1307, level: "B2", prompt: "Llevo tres años ____ en esta empresa.", ok: "trabajando", mal: ["trabajar", "trabajado", "a trabajar"], pcic: "Perífrasis llevar + gerundio" },
  { id: 1309, level: "B2", prompt: "Si tuviera más tiempo, ____ más deporte.", ok: "haría", mal: ["hago", "haré", "hice"], pcic: "Condicionales irreales de presente" },
  { id: 1310, level: "B2", prompt: "Me pidió que le ____ el informe al día siguiente.", ok: "enviara", mal: ["envío", "enviaré", "enviaba"], pcic: "Influencia con referencia al pasado + imperfecto de subjuntivo" },
  { id: 1308, level: "B2", prompt: "Me sorprende que todavía no ____ la noticia.", ok: "hayan oído", mal: ["han oído", "oyeron", "oirán"], pcic: "Pretérito perfecto de subjuntivo con valoración" },
  // C1 · matices de modo, concesivas y condicionales complejas, reduplicación, colocaciones gramaticales
  { id: 1401, level: "C1", prompt: "Por mucho que ____ mañana, no conseguirás convencerla.", ok: "insistas", mal: ["insistes", "insistirás", "insistir"], pcic: "Concesivas intensivas: por mucho que" },
  { id: 1402, level: "C1", prompt: "____ sabido que venías, te habríamos preparado la cena.", ok: "De haber", mal: ["Al haber", "Por haber", "Con haber"], pcic: "De + infinitivo compuesto con valor condicional" },
  { id: 1403, level: "C1", prompt: "No es que no ____ ayudarte, es que no tengo tiempo.", ok: "quiera", mal: ["quiero", "querré", "querer"], pcic: "No es que + subjuntivo" },
  { id: 1404, level: "C1", prompt: "Siguió hablando ____ nadie le hiciera caso.", ok: "sin que", mal: ["sin", "a pesar", "salvo"], pcic: "Sin que + subjuntivo" },
  { id: 1405, level: "B1", prompt: "Te lo explico otra vez ____ no te quede ninguna duda.", ok: "para que", mal: ["porque", "ya que", "puesto que"], pcic: "Finales frente a causales" },
  { id: 1406, level: "C1", prompt: "Como no ____ pronto, perderemos el último tren.", ok: "nos demos prisa", mal: ["nos daremos prisa", "nos diéramos prisa", "darnos prisa"], pcic: "Como + subjuntivo con valor condicional" },
  { id: 1407, level: "C1", prompt: "____ lo que digan, pienso presentarme al examen.", ok: "Digan", mal: ["Dicen", "Dirán", "Dijeran"], pcic: "Estructuras reduplicativas con subjuntivo" },
  { id: 1408, level: "B2", prompt: "Lo llamaré en cuanto ____ los resultados.", ok: "tenga", mal: ["tengo", "tendré", "tuve"], pcic: "Temporales con en cuanto: alternancia de modo (PCIC B2)" },
  // C2 · construcciones idiomáticas y marcadores de registro culto
  { id: 1501, level: "C2", prompt: "____ como sea, mañana entregamos el proyecto.", ok: "Sea", mal: ["Es", "Fuera", "Será"], pcic: "Reduplicación con valor concesivo: sea como sea" },
  { id: 1502, level: "B2", prompt: "Cuanto más lo pienso, ____ me convence la idea.", ok: "menos", mal: ["mucho menos", "lo menos", "menor"], pcic: "Correlativas proporcionales" },
  { id: 1503, level: "C1", prompt: "Apenas ____ la noticia, salió corriendo hacia el hospital.", ok: "supo", mal: ["sabía", "supiera", "sabrá"], pcic: "Temporales de inmediatez: apenas + indefinido" },
  { id: 1504, level: "C2", prompt: "Habríamos ganado el partido ____ no ser por aquel penalti.", ok: "de", mal: ["por", "en", "sin"], pcic: "De no ser por: condicional negativa" },
  { id: 1505, level: "C2", prompt: "Lo dijo ____ quien no quiere la cosa, pero todos entendimos la indirecta.", ok: "como", mal: ["cual", "tal", "así"], pcic: "Locuciones adverbiales idiomáticas" },
  { id: 1506, level: "C2", prompt: "¡Ni que ____ el dueño del bar! Siempre está dando órdenes.", ok: "fuera", mal: ["es", "sea", "sería"], pcic: "Ni que + imperfecto de subjuntivo (exclamativas)" },
  { id: 1507, level: "C2", prompt: "La propuesta, ____ de ser una solución, complica todavía más el problema.", ok: "lejos", mal: ["cerca", "pese", "debajo"], pcic: "Lejos de + infinitivo (contraargumentación)" },
  { id: 1508, level: "B2", prompt: "Llamó ____ las cinco de la mañana para decir que estaba bien.", ok: "a eso de", mal: ["sobre de", "en torno", "hacia de"], pcic: "Aproximación temporal coloquial" },
];

// ---------------- Vocabulario y colocaciones ----------------
const VOCABULARIO: Fuente[] = [
  { id: 2001, level: "A1", prompt: "Para saber la hora miro el ____.", ok: "reloj", mal: ["espejo", "cuaderno", "armario"], pcic: "Objetos cotidianos" },
  { id: 2002, level: "A1", prompt: "Desayuno a las ocho, como a las dos y ____ a las nueve de la noche.", ok: "ceno", mal: ["desayuno", "almuerzo", "despierto"], pcic: "Comidas del día" },
  { id: 2003, level: "A1", prompt: "El padre de mi madre es mi ____.", ok: "abuelo", mal: ["tío", "primo", "sobrino"], pcic: "Familia" },
  { id: 2004, level: "A1", prompt: "En invierno hace ____.", ok: "frío", mal: ["calor", "fresca", "caliente"], pcic: "El tiempo atmosférico" },
  { id: 2005, level: "A1", prompt: "Me duele la ____: he comido demasiado.", ok: "barriga", mal: ["rodilla", "mano", "espalda"], pcic: "Partes del cuerpo" },
  { id: 2006, level: "A1", prompt: "Juan y Marta están casados: Marta es la ____ de Juan.", ok: "mujer", mal: ["hija", "hermana", "madre"], pcic: "Relaciones personales" },
  { id: 2101, level: "A2", prompt: "Voy a la ____ a comprar pan.", ok: "panadería", mal: ["librería", "farmacia", "carnicería"], pcic: "Tiendas y establecimientos" },
  { id: 2102, level: "A2", prompt: "Hace mucho calor aquí dentro; ¿puedes ____ la calefacción?", ok: "apagar", mal: ["encender", "abrir", "poner"], pcic: "Acciones en casa" },
  { id: 2103, level: "A2", prompt: "Para viajar a otro país necesitas el ____.", ok: "pasaporte", mal: ["carné de conducir", "billete de metro", "recibo"], pcic: "Viajes y documentos" },
  { id: 2104, level: "A2", prompt: "He perdido el autobús y he llegado ____ al trabajo.", ok: "tarde", mal: ["pronto", "temprano", "antes"], pcic: "Puntualidad y horarios" },
  { id: 2105, level: "A2", prompt: "Mi piso tiene dos ____, un baño y una cocina.", ok: "dormitorios", mal: ["pasillos", "tejados", "ascensores"], pcic: "La vivienda" },
  { id: 2106, level: "A2", prompt: "Esta camiseta es demasiado pequeña; necesito una ____ más grande.", ok: "talla", mal: ["medida", "cantidad", "forma"], pcic: "Compras: ropa" },
  { id: 2201, level: "B1", prompt: "Tengo que ____ una decisión antes del lunes.", ok: "tomar", mal: ["hacer", "poner", "dar"], pcic: "Colocaciones: tomar una decisión" },
  { id: 2202, level: "B1", prompt: "Me he quedado sin batería; tengo que ____ el móvil.", ok: "cargar", mal: ["llenar", "encender", "apagar"], pcic: "Tecnología cotidiana" },
  { id: 2203, level: "B1", prompt: "El concierto fue un éxito: las entradas se ____ en dos horas.", ok: "agotaron", mal: ["gastaron", "cansaron", "perdieron"], pcic: "Ocio y espectáculos" },
  { id: 2204, level: "B1", prompt: "Para conseguir el trabajo, primero tienes que pasar una ____.", ok: "entrevista", mal: ["cita", "receta", "factura"], pcic: "El mundo laboral" },
  { id: 2205, level: "B1", prompt: "No me ____ bien con mi compañero de piso; discutimos mucho.", ok: "llevo", mal: ["trato", "hablo", "quedo"], pcic: "Relaciones: llevarse bien/mal" },
  { id: 2206, level: "B1", prompt: "Si el servicio ha sido malo, puedes presentar una ____.", ok: "reclamación", mal: ["receta", "nómina", "matrícula"], pcic: "Consumo y servicios" },
  { id: 2301, level: "B2", prompt: "La empresa ha decidido ____ a cien trabajadores por la crisis.", ok: "despedir", mal: ["dimitir", "renunciar", "ascender"], pcic: "Trabajo: despido y contratación" },
  { id: 2302, level: "B2", prompt: "Su discurso ____ una gran polémica en las redes.", ok: "desató", mal: ["sacó", "dio", "puso"], pcic: "Colocaciones: desatar una polémica" },
  { id: 2303, level: "B2", prompt: "Trabaja de sol a ____ para sacar adelante a su familia.", ok: "sol", mal: ["luna", "noche", "día"], pcic: "Expresiones idiomáticas frecuentes" },
  { id: 2304, level: "B2", prompt: "Las negociaciones están en un punto ____: nadie quiere ceder.", ok: "muerto", mal: ["vivo", "cerrado", "final"], pcic: "Expresiones: punto muerto" },
  { id: 2305, level: "B2", prompt: "Estoy hasta las ____ de tanto ruido.", ok: "narices", mal: ["manos", "orejas", "uñas"], pcic: "Registro coloquial: hartazgo" },
  { id: 2306, level: "B1", prompt: "La empresa ha obtenido unos ____ récord: ha sido su mejor año.", ok: "beneficios", mal: ["gastos", "impuestos", "préstamos"], pcic: "Economía básica" },
  { id: 2401, level: "C1", prompt: "Su comentario me sentó como un ____ de agua fría.", ok: "jarro", mal: ["vaso", "plato", "chorro"], pcic: "Locuciones: un jarro de agua fría" },
  { id: 2402, level: "C1", prompt: "Es muy ____: pide dinero prestado y nunca lo devuelve.", ok: "caradura", mal: ["tacaño", "generoso", "despistado"], pcic: "Carácter: léxico valorativo" },
  { id: 2403, level: "C1", prompt: "El proyecto se fue a ____ por falta de financiación.", ok: "pique", mal: ["pico", "ruina", "tope"], pcic: "Locuciones: irse a pique" },
  { id: 2404, level: "C1", prompt: "Tras el escándalo, el directivo presentó su ____.", ok: "dimisión", mal: ["despido", "jubilación", "contrato"], pcic: "Colocaciones: presentar la dimisión" },
  { id: 2501, level: "C2", prompt: "No hay mal que por ____ no venga.", ok: "bien", mal: ["mal", "suerte", "nada"], pcic: "Refranes" },
  { id: 2502, level: "C2", prompt: "Se le cayó la cara de ____ al ver lo que había hecho su hijo.", ok: "vergüenza", mal: ["pena", "miedo", "risa"], pcic: "Locuciones de emoción" },
  { id: 2503, level: "C2", prompt: "Tanto va el cántaro a la ____ que al final se rompe.", ok: "fuente", mal: ["mesa", "casa", "plaza"], pcic: "Refranes" },
  { id: 2504, level: "C2", prompt: "Lo que dijo no tiene ni pies ni ____.", ok: "cabeza", mal: ["manos", "cola", "corazón"], pcic: "Locuciones: sin pies ni cabeza" },
];

// ---------------- Comprensión lectora (textos originales) ----------------
const LECTURA: FuenteLectura[] = [
  {
    level: "A1",
    pcic: "Textos breves sobre información personal",
    text: "Hola, me llamo Laura. Soy de Valencia, pero vivo en Madrid. Trabajo en un hotel cerca de la Puerta del Sol. Por las tardes estudio inglés en una academia. Los fines de semana me gusta ir al parque con mi perro, Toby.",
    preguntas: [
      { id: 3001, prompt: "¿Dónde trabaja Laura?", ok: "En un hotel", mal: ["En una academia", "En un parque", "En Valencia"] },
      { id: 3002, prompt: "¿Qué hace Laura por las tardes?", ok: "Estudia inglés", mal: ["Pasea con su perro", "Trabaja en Valencia", "Va al parque"] },
    ],
  },
  {
    level: "A1",
    pcic: "Carteles y horarios",
    text: "FARMACIA SAN JUAN · Horario: de lunes a viernes, de 9:00 a 14:00 y de 17:00 a 20:30. Sábados, de 10:00 a 14:00. Domingos, cerrado.",
    preguntas: [
      { id: 3003, prompt: "¿Puedes comprar en la farmacia un sábado a las 18:00?", ok: "No, los sábados cierra a las 14:00", mal: ["Sí, abre hasta las 20:30", "Sí, abre todo el día", "No, los sábados no abre"] },
      { id: 3004, prompt: "¿Qué día no abre la farmacia?", ok: "El domingo", mal: ["El sábado", "El lunes", "El viernes"] },
    ],
  },
  {
    level: "A2",
    pcic: "Correos personales: narrar experiencias recientes y planes",
    text: "Querida Sara: ¡Por fin estoy en Sevilla! Llegué el martes y ya he visitado la catedral y el barrio de Santa Cruz. El hotel es pequeño pero muy bonito, y está al lado del río. Ayer hizo mucho calor, más de 38 grados, así que por la tarde no salí. Mañana voy a ir a Córdoba en tren. Te llamo el domingo cuando vuelva. Un beso, Marta.",
    preguntas: [
      { id: 3101, prompt: "¿Por qué Marta no salió ayer por la tarde?", ok: "Porque hacía mucho calor", mal: ["Porque estaba en Córdoba", "Porque llovía", "Porque el hotel estaba lejos"] },
      { id: 3102, prompt: "¿Qué va a hacer Marta mañana?", ok: "Viajar a Córdoba", mal: ["Visitar la catedral", "Volver a casa", "Llamar a Sara"] },
    ],
  },
  {
    level: "A2",
    pcic: "Anuncios: vivienda",
    text: "Se alquila habitación en piso compartido, a cinco minutos de la universidad. 350 € al mes, gastos incluidos (agua, luz e internet). El piso tiene tres habitaciones, dos baños y una cocina grande. No se permiten mascotas. Disponible desde el 1 de septiembre. Llamar por las tardes al 600 123 456.",
    preguntas: [
      { id: 3103, prompt: "¿Qué incluye el precio?", ok: "El agua, la luz e internet", mal: ["Solo internet", "La comida", "Nada: los gastos se pagan aparte"] },
      { id: 3104, prompt: "¿Quién no puede alquilar la habitación?", ok: "Una persona con un perro", mal: ["Un estudiante de la universidad", "Alguien que llega en septiembre", "Una persona que trabaja por las mañanas"] },
    ],
  },
  {
    level: "B1",
    pcic: "Textos informativos sobre temas de actualidad",
    text: "Cada vez más empresas españolas ofrecen la posibilidad de teletrabajar dos o tres días por semana. Según una encuesta reciente, la mayoría de los trabajadores valoran el ahorro de tiempo en los desplazamientos, aunque muchos reconocen que echan de menos el contacto con sus compañeros. Los expertos recomiendan un modelo mixto que combine ambas opciones, ya que el trabajo totalmente a distancia puede provocar sensación de aislamiento.",
    preguntas: [
      { id: 3201, prompt: "Según el texto, ¿qué valora la mayoría de los trabajadores del teletrabajo?", ok: "No perder tiempo en ir al trabajo", mal: ["Trabajar menos horas", "No ver a sus compañeros", "Ganar más dinero"] },
      { id: 3202, prompt: "¿Qué recomiendan los expertos?", ok: "Combinar el trabajo en casa y en la oficina", mal: ["Trabajar siempre desde casa", "Volver a la oficina todos los días", "Reducir la jornada laboral"] },
    ],
  },
  {
    level: "B1",
    pcic: "Normas e instrucciones",
    text: "Normas de la biblioteca: los usuarios pueden llevarse hasta cuatro libros durante quince días. El préstamo se puede renovar una sola vez, siempre que nadie haya reservado el libro. Si se devuelve un libro con retraso, no se podrá sacar ningún otro durante una semana por cada día de retraso.",
    preguntas: [
      { id: 3203, prompt: "Ana quiere renovar un libro que otra persona ha reservado. ¿Qué ocurre?", ok: "No puede renovarlo", mal: ["Puede renovarlo una vez", "Puede renovarlo dos veces", "Tiene que pagar una multa"] },
      { id: 3204, prompt: "Si devuelves un libro con dos días de retraso…", ok: "no podrás sacar libros durante dos semanas", mal: ["tendrás que pagar dos euros", "podrás llevarte solo dos libros", "no podrás volver a la biblioteca"] },
    ],
  },
  {
    level: "B2",
    pcic: "Textos divulgativos con matices y contraargumentos",
    text: "Durante décadas se pensó que el multilingüismo infantil retrasaba el desarrollo del lenguaje. Hoy sabemos que no es así: los niños que crecen con dos lenguas pueden tardar algo más en ampliar su vocabulario en cada una de ellas por separado, pero si se suman las palabras que conocen en ambas, el total es similar o superior al de los niños monolingües. Además, diversos estudios relacionan el bilingüismo con una mayor flexibilidad cognitiva, si bien los investigadores advierten de que estos efectos dependen en gran medida del uso real que se haga de las dos lenguas.",
    preguntas: [
      { id: 3301, prompt: "Según el texto, los niños bilingües…", ok: "conocen en total tantas palabras o más que los monolingües", mal: ["aprenden a hablar más tarde que los monolingües", "tienen un vocabulario más pobre en las dos lenguas", "siempre tienen más flexibilidad cognitiva"] },
      { id: 3302, prompt: "¿Qué matiz introducen los investigadores?", ok: "Que los beneficios dependen de cuánto se usen las dos lenguas", mal: ["Que el bilingüismo retrasa el lenguaje", "Que no hay ningún beneficio demostrado", "Que solo los adultos se benefician"] },
    ],
  },
  {
    level: "B2",
    pcic: "Noticias: posturas enfrentadas",
    text: "El ayuntamiento ha anunciado que, a partir de enero, el centro histórico será zona de bajas emisiones. Solo podrán circular los vehículos de los residentes, el transporte público y los coches con etiqueta ambiental. Los comerciantes temen que la medida reduzca el número de clientes, mientras que las asociaciones vecinales la consideran necesaria para mejorar la calidad del aire. El consistorio, por su parte, ha prometido reforzar las líneas de autobús y ampliar los aparcamientos disuasorios de las afueras.",
    preguntas: [
      { id: 3303, prompt: "¿Por qué están preocupados los comerciantes?", ok: "Creen que tendrán menos clientes", mal: ["Tendrán que pagar más impuestos", "No podrán abrir los domingos", "Perderán sus plazas de aparcamiento"] },
      { id: 3304, prompt: "¿Qué ha prometido el ayuntamiento para compensar?", ok: "Más autobuses y aparcamientos en las afueras", mal: ["Dejar pasar todos los coches los fines de semana", "Bajar los impuestos a los comercios", "Construir un aparcamiento en el centro"] },
    ],
  },
  {
    level: "C1",
    pcic: "Textos argumentativos: tesis, objeciones e implícitos",
    text: "La llamada «economía de la atención» parte de una premisa tan sencilla como inquietante: en un entorno saturado de información, lo escaso no es el contenido sino el tiempo que estamos dispuestos a dedicarle. De ahí que muchas plataformas digitales no compitan tanto por ofrecer el mejor producto como por retenernos el mayor tiempo posible. Sus detractores sostienen que este modelo premia lo llamativo frente a lo riguroso; sus defensores, en cambio, alegan que el usuario sigue siendo libre de elegir. Lo que nadie discute es que el diseño de estas herramientas dista mucho de ser neutral.",
    preguntas: [
      { id: 3401, prompt: "Según el texto, en la economía de la atención lo escaso es…", ok: "el tiempo que las personas dedican al contenido", mal: ["la cantidad de información disponible", "la calidad de los productos digitales", "la libertad de los usuarios"] },
      { id: 3402, prompt: "¿En qué coinciden detractores y defensores, según el autor?", ok: "En que el diseño de las plataformas no es neutral", mal: ["En que el usuario no es libre", "En que el modelo premia el rigor", "En que hay poca información"] },
    ],
  },
  {
    level: "C1",
    pcic: "Textos expositivos: condiciones y matices léxicos",
    text: "Quien haya intentado aprender a tocar un instrumento en la edad adulta sabrá que la frustración inicial es casi inevitable. Sin embargo, la neurociencia sugiere que el cerebro adulto conserva una notable capacidad de adaptación, siempre y cuando la práctica sea constante y deliberada. No basta con repetir mecánicamente: el progreso real exige detectar los propios errores y trabajar específicamente sobre ellos, un proceso más lento y menos gratificante que limitarse a tocar lo que ya se domina.",
    preguntas: [
      { id: 3403, prompt: "¿Qué condición plantea el texto para que el cerebro adulto se adapte?", ok: "Practicar de forma constante y deliberada", mal: ["Empezar antes de los treinta años", "Tocar solo lo que ya se domina", "Evitar cometer errores"] },
      { id: 3404, prompt: "«Menos gratificante» significa que trabajar sobre los errores…", ok: "produce menos satisfacción inmediata", mal: ["es menos eficaz", "requiere menos tiempo", "es menos frecuente"] },
    ],
  },
  {
    level: "C2",
    pcic: "Ensayo: ironía, tesis implícita y registro culto",
    text: "Pocas palabras han sufrido un desgaste semántico tan acusado como «sostenible». Concebida para designar aquello que puede mantenerse sin agotar los recursos de los que depende, se ha convertido en un comodín publicitario que lo mismo adorna un yogur que una política fiscal. No se trata de un mero capricho del lenguaje: cuando un término sirve para todo, deja de servir para algo, y con él se diluye la posibilidad misma de exigir responsabilidades. Tal vez por eso convenga, más que desterrarlo, devolverle la precisión que nunca debió perder.",
    preguntas: [
      { id: 3501, prompt: "¿Cuál es la tesis principal del autor?", ok: "El abuso de «sostenible» le ha hecho perder su utilidad", mal: ["«Sostenible» debería dejar de usarse", "La publicidad usa bien el término", "El término nunca tuvo un significado preciso"] },
      { id: 3502, prompt: "¿Qué propone el autor al final?", ok: "Devolver a la palabra su significado preciso", mal: ["Prohibir su uso en publicidad", "Sustituirla por otra palabra", "Aceptar que cambie de sentido"] },
    ],
  },
  {
    level: "C2",
    pcic: "Ensayo: paradojas y argumentación abstracta",
    text: "Se ha repetido hasta la saciedad que la traducción es una forma de traición. El tópico, sin embargo, encierra una paradoja: si toda traducción traiciona, también lo hace la lectura, pues ningún lector reconstruye exactamente lo que el autor quiso decir. Visto así, el traductor no sería tanto un impostor como un lector especialmente escrupuloso, obligado a dejar constancia escrita de sus decisiones. Que algunas de ellas resulten discutibles no invalida el oficio; antes bien, lo dignifica, porque lo expone al escrutinio de quienes vendrán después.",
    preguntas: [
      { id: 3503, prompt: "¿Qué paradoja señala el autor en el tópico?", ok: "Que, si traducir es traicionar, leer también lo sería", mal: ["Que los traductores son impostores", "Que ningún autor sabe lo que quiere decir", "Que la traducción es imposible"] },
      { id: 3504, prompt: "Según el texto, que algunas decisiones del traductor sean discutibles…", ok: "dignifica el oficio al someterlo a examen", mal: ["demuestra que el oficio no tiene valor", "obliga a no publicar traducciones", "prueba que el tópico es cierto"] },
    ],
  },
];

export const BANCO_GRAMATICA: BancoItem[] = GRAMATICA.map(item);
export const BANCO_VOCABULARIO: BancoItem[] = VOCABULARIO.map(item);
export const BANCO_LECTORA: ReadingQuestion[] = LECTURA.flatMap((t) =>
  t.preguntas.map((p) => ({ id: p.id, text: t.text, prompt: p.prompt, level: t.level, pcic: t.pcic, ...mezclar(p.id, p.ok, p.mal) }))
);
