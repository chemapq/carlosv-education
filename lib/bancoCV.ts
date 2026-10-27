// ============================================================
// Test de nivel de Carlos V (versión web del 26/10/2026): «Test Nivel español nuevo web.docx» y su
// «Hoja de respuestas». Gramática A1–C2 (10 por nivel, 11 en C2), comprensión lectora y auditiva por
// bloques A1-A2 / B1-B2 / C1-C2 de 3 preguntas, tareas de expresión escrita y oral por nivel y rúbricas.
// Preguntas cerradas (`options`, la primera es la correcta; el orden se mezcla) y abiertas (`accept`,
// respuestas válidas según la hoja; se comparan sin mayúsculas ni signos de puntuación).
// Ids 5000+: gramática 5001–5061, lectora 5101–5113, auditiva 5201–5209.
// El orden y las reglas de paso del test están en lib/testEscalonado.ts.
// ============================================================

import { mezclar } from "./banco";
import type { Cefr } from "./questions";

export type Audio = { src: string | null; guion: string; rate: number }; // src null = se lee con voz del navegador
export type CVItem = {
  id: number;
  level: Cefr;
  skill: "gramatica" | "lectora" | "auditiva";
  instr: string; // tipo de tarea, como en el test en papel
  prompt: string;
  context?: string;
  text?: string; // texto de lectura
  audio?: Audio;
  options?: string[]; // cerrada: opciones ya mezcladas
  answer?: number; // cerrada: índice de la correcta
  accept?: string[]; // abierta: respuestas válidas
};

type Fuente = Omit<CVItem, "options" | "answer"> & { ok?: string; mal?: string[] };
const item = (f: Fuente): CVItem => {
  const { ok, mal, ...rest } = f;
  return ok && mal ? { ...rest, ...mezclar(f.id, ok, mal) } : rest;
};

const T = "Elige la opción correcta";
const H = "Completa el hueco";

const GRAMATICA: Fuente[] = [
  // ---- A1 ----
  { id: 5001, level: "A1", skill: "gramatica", instr: T, context: "— ¿De dónde eres?", prompt: "— ____ de México.", ok: "Soy", mal: ["Estoy", "Tengo", "Hago"] },
  { id: 5002, level: "A1", skill: "gramatica", instr: H, prompt: "Mis hermanos y yo vivimos en Madrid, pero ____ (nuestro / nuestros) padres viven en Sevilla.", accept: ["nuestros"] },
  { id: 5003, level: "A1", skill: "gramatica", instr: T, prompt: "Los sábados por la mañana me gusta ____ un libro en el parque.", ok: "leer", mal: ["leemos", "leyendo", "lees"] },
  { id: 5004, level: "A1", skill: "gramatica", instr: "Ordena las palabras para formar una frase correcta", prompt: "[ no / pizza / a / le / la / gusta / María ]", accept: ["A María no le gusta la pizza"] },
  { id: 5005, level: "A1", skill: "gramatica", instr: "Completa el hueco (ser o estar)", prompt: "Hoy no puedo ir a trabajar porque ____ enfermo.", accept: ["estoy"] },
  { id: 5006, level: "A1", skill: "gramatica", instr: T, context: "— ¿Qué hora es?", prompt: "— ____ las tres y media de la tarde.", ok: "Son", mal: ["Es", "Hay", "Estás"] },
  { id: 5007, level: "A1", skill: "gramatica", instr: "La frase tiene un error. Escríbela corregida", prompt: "«Tengo 25 años y vivo en una casa muy grandes.»", accept: ["Tengo 25 años y vivo en una casa muy grande"] },
  { id: 5008, level: "A1", skill: "gramatica", instr: "Completa el hueco (demostrativo)", prompt: "Me gustan mucho ____ (estos / este) pantalones que llevo puestos hoy.", accept: ["estos"] },
  { id: 5009, level: "A1", skill: "gramatica", instr: T, context: "— ¿Dónde está la farmacia?", prompt: "— Está ____ del supermercado, a la derecha.", ok: "al lado", mal: ["lejos", "entre", "dentro"] },
  { id: 5010, level: "A1", skill: "gramatica", instr: "Completa el hueco (presente habitual)", prompt: "Todos los días yo ____ (tomar) un café por la mañana.", accept: ["tomo"] },
  // ---- A2 ----
  // 27/10: la correcta pasa a ser «tuvo»; la frase va en tercera persona para que lo sea.
  { id: 5011, level: "A2", skill: "gramatica", instr: T, prompt: "Ayer Marta no vino a clase porque ____ un dolor de cabeza muy fuerte.", ok: "tuvo", mal: ["ha tenido", "tenía", "tendrá"] },
  { id: 5012, level: "A2", skill: "gramatica", instr: H, prompt: "El año pasado, mis amigos ____ (viajar) a Perú durante las vacaciones de verano.", accept: ["viajaron"] },
  { id: 5013, level: "A2", skill: "gramatica", instr: T, context: "— ¿Has visto a Marta hoy?", prompt: "— No, no ____ he visto.", ok: "la", mal: ["le", "se", "ella"] },
  { id: 5014, level: "A2", skill: "gramatica", instr: "Escribe el conector adecuado (pero, porque, por eso)", prompt: "«Estudió mucho para el examen de conducir; ____, aprobó a la primera.»", accept: ["por eso"] },
  { id: 5015, level: "A2", skill: "gramatica", instr: "Completa el hueco (comparativos)", prompt: "Esta película es ____ (más / tan) interesante que la que vimos la semana pasada.", accept: ["más"] },
  { id: 5016, level: "A2", skill: "gramatica", instr: T, prompt: "Esta mañana ____ a las siete, me he duchado y he desayunado.", ok: "me he levantado", mal: ["me levantaba", "me levanté", "me levanto"] },
  // La hoja del 26/10 da «vengan», pero el sujeto es «mi hermana»: se acepta «venga» o la frase corregida.
  { id: 5017, level: "A2", skill: "gramatica", instr: "La frase tiene un error. Escribe la palabra correcta o la frase corregida", prompt: "«Mañana voy a llamar a mi hermana para decirle que ven a cenar.»", accept: ["venga", "Mañana voy a llamar a mi hermana para decirle que venga a cenar"] },
  { id: 5018, level: "A2", skill: "gramatica", instr: "Completa el hueco (imperativo)", prompt: "(A un amigo) Por favor, ¡____ (cerrar) la puerta al salir!", accept: ["cierra"] },
  { id: 5019, level: "A2", skill: "gramatica", instr: T, prompt: "Cuando era pequeño, mis abuelos ____ en una casa de campo.", ok: "vivían", mal: ["vivieron", "han vivido", "vivirán"] },
  { id: 5020, level: "A2", skill: "gramatica", instr: "Escribe el verbo en infinitivo o gerundio", prompt: "Llevo dos años ____ (estudiar) español en la universidad.", accept: ["estudiando"] },
  // ---- B1 ----
  // 27/10: la anterior («Si mañana hace buen tiempo, saldremos…») era de A2.
  { id: 5021, level: "B1", skill: "gramatica", instr: T, prompt: "Cuando ____ buen tiempo, saldremos de excursión.", ok: "haga", mal: ["hacía", "hubiera", "hará"] },
  { id: 5022, level: "B1", skill: "gramatica", instr: H, prompt: "Mi médico me ha recomendado que ____ (hacer) más ejercicio todas las semanas.", accept: ["haga"] },
  { id: 5023, level: "B1", skill: "gramatica", instr: T, prompt: "Le pedí al camarero que me ____ un vaso de agua.", ok: "trajera", mal: ["trae", "traerá", "traiga"] },
  { id: 5024, level: "B1", skill: "gramatica", instr: "Reescribe la oración empezando por «Ojalá»", context: "«Quiero que mañana no llueva en la excursión.»", prompt: "→ Ojalá mañana no ____ en la excursión.", accept: ["llueva"] },
  { id: 5025, level: "B1", skill: "gramatica", instr: "Completa el hueco (pasados)", prompt: "Ayer, mientras yo ____ (cocinar) la cena, sonó el teléfono.", accept: ["cocinaba"] },
  { id: 5026, level: "B1", skill: "gramatica", instr: T, prompt: "No estoy seguro de que este camino ____ el correcto hacia el hotel.", ok: "sea", mal: ["es", "fuera", "sería"] },
  { id: 5027, level: "B1", skill: "gramatica", instr: "Corrige la oración y escríbela", prompt: "«Si tuviera más dinero, me compraré un coche nuevo este mes.»", accept: ["Si tuviera más dinero, me compraría un coche nuevo este mes"] },
  // La hoja del 26/10 da «pudierais» (la fiesta ya pasó); «podáis» (aún no ha sido) también es correcta.
  { id: 5028, level: "B1", skill: "gramatica", instr: "Completa el hueco (valoración con subjuntivo)", prompt: "Es una pena que vosotras no ____ (poder) venir a la fiesta del sábado.", accept: ["pudierais", "pudieseis", "podáis"] },
  { id: 5029, level: "B1", skill: "gramatica", instr: T, prompt: "Llamé a mi hermano para que me ____ a trasladar los muebles.", ok: "ayudara", mal: ["ayude", "ayuda", "ayudaría"] },
  { id: 5030, level: "B1", skill: "gramatica", instr: "Pasa la frase a estilo indirecto", context: "Juan dijo: «Llegaré tarde a la reunión».", prompt: "→ Juan dijo que ____ tarde a la reunión.", accept: ["llegaría"] },
  // ---- B2 ----
  { id: 5031, level: "B2", skill: "gramatica", instr: T, prompt: "Si hubieras llegado a tiempo, no nos ____ el tren.", ok: "habríamos perdido", mal: ["perdiéramos", "hayamos perdido", "perderíamos"] },
  { id: 5032, level: "B2", skill: "gramatica", instr: H, prompt: "Decidió aceptar el trabajo en el extranjero a ____ de estar lejos de su familia.", accept: ["pesar"] },
  { id: 5033, level: "B2", skill: "gramatica", instr: T, prompt: "No creo que María ____ la verdad cuando nos contó lo que sucedió.", ok: "dijera", mal: ["dijo", "dirá", "dice"] },
  { id: 5034, level: "B2", skill: "gramatica", instr: "Reescribe la frase en voz pasiva con «ser»", context: "«Los ingenieros construyeron el puente en 1995.»", prompt: "→ El puente ____ por los ingenieros en 1995.", accept: ["fue construido"] },
  { id: 5035, level: "B2", skill: "gramatica", instr: "Completa el hueco (conectores concesivos)", prompt: "Aun ____ (tener) mucho trabajo por terminar, decidió salir a dar un paseo.", accept: ["teniendo"] },
  { id: 5036, level: "B2", skill: "gramatica", instr: T, prompt: "Te prestaré el libro con tal de que me lo ____ la semana que viene.", ok: "devuelvas", mal: ["devolverás", "devuelves", "devolverías"] },
  { id: 5037, level: "B2", skill: "gramatica", instr: "Localiza el error y escribe la frase corregida", prompt: "«Aunque estudie mucho ayer, no me salió bien el examen.»", accept: ["Aunque estudié mucho ayer, no me salió bien el examen"] },
  { id: 5038, level: "B2", skill: "gramatica", instr: "Completa el hueco (relativo con preposición)", prompt: "La empresa para ____ trabajo está abriendo una nueva sede en México.", accept: ["la que", "la cual"] },
  { id: 5039, level: "B2", skill: "gramatica", instr: T, prompt: "Cuanto más practica el piano, ____ lo hace ante el público.", ok: "mejor", mal: ["más bien", "preferible", "mayor"] },
  { id: 5040, level: "B2", skill: "gramatica", instr: "Reescribe la frase con «al + infinitivo»", context: "«Cuando salí, me encontré con Luis.»", prompt: "→ ____, me encontré con Luis.", accept: ["Al salir"] },
  // ---- C1 ----
  { id: 5041, level: "C1", skill: "gramatica", instr: T, prompt: "Por más que ____ explicárselo, se negó rotundamente a cambiar de opinión.", ok: "intentara", mal: ["intenté", "intentaba", "he intentado"] },
  { id: 5042, level: "C1", skill: "gramatica", instr: H, prompt: "Aunque la situación era crítica, el director no perdió los ____ y tomó decisiones frías y bien calculadas. (Pista: mantener la calma)", accept: ["nervios"] },
  { id: 5043, level: "C1", skill: "gramatica", instr: T, prompt: "El proyecto saldrá adelante, ____ que surja algún imprevisto de última hora.", ok: "a no ser", mal: ["dado", "con tal", "a pesar"] },
  { id: 5044, level: "C1", skill: "gramatica", instr: "Transforma la frase para dar énfasis al momento", context: "«Aprobó el examen y en ese momento lo celebró.»", prompt: "→ Fue entonces ____ celebró haber aprobado el examen.", accept: ["cuando"] },
  { id: 5045, level: "C1", skill: "gramatica", instr: H, prompt: "De haberlo ____ (saber) antes, te habría preparado la habitación de invitados.", accept: ["sabido"] },
  { id: 5046, level: "C1", skill: "gramatica", instr: T, prompt: "Nos recomendó que no hiciéramos comentarios imprudentes, no ____ a ofender a los anfitriones.", ok: "fuera", mal: ["sea", "vaya", "sería"] },
  { id: 5047, level: "C1", skill: "gramatica", instr: "Transforma la frase (pista: «por») y escríbela entera", prompt: "«El coche chocó contra el árbol, siendo trasladado el conductor al hospital dos horas después.»", accept: ["El coche chocó contra el árbol, por lo que el conductor fue trasladado al hospital dos horas después", "El coche chocó contra el árbol por lo que el conductor fue trasladado al hospital dos horas después"] },
  { id: 5048, level: "C1", skill: "gramatica", instr: "Completa el hueco (preposición)", prompt: "Sus ideas no se corresponden ____ las acciones que realiza en su vida cotidiana.", accept: ["con"] },
  { id: 5049, level: "C1", skill: "gramatica", instr: T, prompt: "No es que no ____ ir a tu fiesta, es que justo ese fin de semana estoy fuera.", ok: "quiera", mal: ["quiero", "querré", "quise"] },
  { id: 5050, level: "C1", skill: "gramatica", instr: T, context: "«Según lo que establece la ley actual, la medida no es aplicable.»", prompt: "→ ____ la medida no es aplicable.", ok: "A tenor de lo dispuesto en la ley,", mal: ["Según de lo dispuesto en la ley,", "Con tenor de lo dispuesto en la ley,", "En cambio de lo dispuesto en la ley,"] },
  // ---- C2 ----
  { id: 5051, level: "C2", skill: "gramatica", instr: T, prompt: "Se mostró tan arrogante que terminó por encender los ánimos de los presentes; su actitud fue del todo ____.", ok: "contumaz", mal: ["nimia", "extemporánea", "oportuna"] },
  { id: 5052, level: "C2", skill: "gramatica", instr: H, prompt: "A pesar de sus esfuerzos por disimularlo, la culpabilidad se le notaba a ____ legua.", accept: ["una"] },
  { id: 5053, level: "C2", skill: "gramatica", instr: T, prompt: "Hizo el trabajo con tanta celeridad que apenas le dio tiempo a reparar en los matices, de lo cual se deduce que obró de forma ____.", ok: "somera", mal: ["sesgada", "irrestricta", "pasmosa"] },
  { id: 5054, level: "C2", skill: "gramatica", instr: T, prompt: "Llegaron a un acuerdo mutuo que puso fin al litigio, mas no sin que antes saltaran chispas en la negociación, bien que ____, las aguas volvieran a su cauce.", ok: "a la postre", mal: ["al postre", "de segundas", "en últimas instancias"] },
  { id: 5055, level: "C2", skill: "gramatica", instr: T, prompt: "Sus declaraciones, lejos de amainar la tempestad, no hicieron sino echar más leña al fuego, de suerte que el conflicto cobró tintes ____.", ok: "inusitados", mal: ["baladíes", "fútiles", "inocuos"] },
  { id: 5056, level: "C2", skill: "gramatica", instr: "Transforma con la locución «si bien»", context: "«Aunque es verdad que la propuesta es arriesgada, no deja de ser interesante.»", prompt: "→ Si ____ cierto que la propuesta entraña riesgos, resulta interesante.", accept: ["bien es", "bien sea"] },
  { id: 5061, level: "C2", skill: "gramatica", instr: "Elige la expresión correcta", prompt: "Los alumnos siguieron la explicación del profesor ____.", ok: "a pies juntillas", mal: ["de pe a pa", "a horcajadas", "entre pitos y flautas"] },
  { id: 5057, level: "C2", skill: "gramatica", instr: "Corrige el error de concordancia y escribe la frase", prompt: "«Le informó de que a la reunión asistirán el director junto con sus asesores.»", accept: ["Le informó de que a la reunión asistirá el director junto con sus asesores"] },
  { id: 5058, level: "C2", skill: "gramatica", instr: H, prompt: "No se le puede pedir más; ha demostrado una dedicación a prueba de ____ durante todo el proyecto.", accept: ["bomba"] },
  { id: 5059, level: "C2", skill: "gramatica", instr: T, prompt: "No se puede dar ____ que las negociaciones prosperen; todo depende de que la otra parte no se mantenga en sus ____.", ok: "por sentado / trece", mal: ["tontamente / cabales", "a lo loco / trazas", "por sabido / casillas"] },
  { id: 5060, level: "C2", skill: "gramatica", instr: "Escribe la forma reducida con participio", context: "«Cuando se hubieron analizado todas las propuestas, el tribunal emitió su fallo.»", prompt: "→ ____ todas las propuestas, el tribunal emitió su fallo.", accept: ["Analizadas"] },
];

const LECTURA_A1 = "«Mi nombre es Elena y vivo en un apartamento pequeño en Madrid con mi perro Tobby. Soy enfermera y trabajo en un hospital. Todos los días camino por el parque cerca de mi casa y compro pan fresco en la panadería de la esquina. Los fines de semana me gusta visitar a mis abuelos en el campo y cocinar con ellos.»";
const LECTURA_A2 = "«¡Hola, Lucía! ¿Cómo estás? Te escribo desde Valencia, donde estoy pasando unos días maravillosos. El año pasado no pude viajar por el trabajo, así que este verano decidí tomarme unas buenas vacaciones. El fin de semana pasado visité el centro histórico, fui a la playa y probé una paella deliciosa en un restaurante junto al mar. Me encanta esta ciudad porque hay muchísimas opciones de ocio. El mes que viene voy a empezar un nuevo proyecto profesional en mi empresa, así que el próximo año planeo trasladarme a vivir aquí un tiempo. ¡Ojalá puedas venir a visitarme pronto! Un abrazo, Mateo»";
const LECTURA_B = "«El turismo sostenible ha ganado relevancia en los últimos años como una alternativa consciente al turismo masivo. Esta modalidad busca minimizar el impacto ambiental y sociocultural en las comunidades locales, promoviendo el respeto por el entorno natural y fomentando el desarrollo económico de los pequeños comercios. Viajar de forma responsable implica informarse previamente sobre las costumbres locales y apoyar las iniciativas ecológicas de la zona.»";
const LECTURA_C = "«La preservación de las lenguas minoritarias constituye uno de los desafíos socioculturales más apremiantes de la globalización. La paulatina desaparición de un idioma conlleva no solo la pérdida de un sistema lingüístico singular, sino también el desvanecimiento de la cosmovisión, memoria e identidad colectiva inherentes a su comunidad de hablantes. Garantizar su transmisión intergeneracional requiere políticas lingüísticas rigurosas y un compromiso firme por parte de las instituciones públicas.»";
const P = "Escribe la palabra exacta que falta";
const L = "Lee el texto y responde";

const LECTURA: Fuente[] = [
  // Bloque A1-A2: dos textos (carta de Elena, A1; carta de Mateo, A2); a cada alumno le toca uno al azar.
  { id: 5101, level: "A1", skill: "lectora", instr: L, text: LECTURA_A1, prompt: "¿Con quién vive Elena en Madrid?", ok: "Con su perro Tobby.", mal: ["Con sus abuelos.", "Sola.", "Con sus hermanos."] },
  { id: 5102, level: "A1", skill: "lectora", instr: P, text: LECTURA_A1, prompt: "Elena compra pan fresco en la ____ de la esquina.", accept: ["panadería"] },
  { id: 5103, level: "A1", skill: "lectora", instr: L, text: LECTURA_A1, prompt: "¿Qué hace Elena los fines de semana?", ok: "Visita a sus abuelos y cocina con ellos.", mal: ["Trabaja en la ciudad.", "Viaja al extranjero.", "Se queda descansando en su casa."] },
  { id: 5111, level: "A2", skill: "lectora", instr: L, text: LECTURA_A2, prompt: "¿Qué hizo Mateo el fin de semana pasado?", ok: "Visitó el centro histórico, fue a la playa y comió paella.", mal: ["Empezó un nuevo trabajo.", "Se mudó a un nuevo apartamento.", "Viajó a visitar a Lucía."] },
  { id: 5112, level: "A2", skill: "lectora", instr: L, text: LECTURA_A2, prompt: "¿Por qué no viajó Mateo el año pasado?", ok: "Por motivos de trabajo.", mal: ["Porque estuvo enfermo.", "Porque no tenía dinero.", "Porque prefirió quedarse en casa."] },
  { id: 5113, level: "A2", skill: "lectora", instr: L, text: LECTURA_A2, prompt: "¿Qué piensa hacer Mateo el mes que viene?", ok: "Empezar un proyecto profesional.", mal: ["Abrir un restaurante en la playa.", "Tomarse unas vacaciones más largas.", "Ir a un restaurante."] },
  // Bloque B1-B2
  { id: 5104, level: "B1", skill: "lectora", instr: L, text: LECTURA_B, prompt: "¿Cuál es el objetivo principal del turismo sostenible?", ok: "Minimizar el impacto ambiental y sociocultural en las comunidades.", mal: ["Reducir los costes de viaje para los turistas.", "Aumentar el número de hoteles de lujo en áreas rurales.", "Fomentar la construcción de grandes infraestructuras."] },
  { id: 5105, level: "B2", skill: "lectora", instr: P, text: LECTURA_B, prompt: "El turismo sostenible busca promover el desarrollo económico de los pequeños ____.", accept: ["comercios"] },
  { id: 5106, level: "B2", skill: "lectora", instr: L, text: LECTURA_B, prompt: "Según el texto, ¿qué exige viajar de forma responsable?", ok: "Informarse previamente sobre las costumbres locales e iniciativas ecológicas.", mal: ["Evitar el uso de transporte público durante el viaje.", "Reservar todas las actividades a través de agencias internacionales.", "Viajar únicamente durante las temporadas bajas."] },
  // Bloque C1-C2
  { id: 5107, level: "C1", skill: "lectora", instr: L, text: LECTURA_C, prompt: "¿Qué consecuencia acarrea la pérdida de una lengua minoritaria según el autor?", ok: "El desvanecimiento de la cosmovisión e identidad colectiva de la comunidad.", mal: ["Únicamente un impacto menor en la literatura académica.", "La homogeneización automática del sistema educativo regional.", "El estancamiento del desarrollo económico de las zonas rurales."] },
  { id: 5108, level: "C2", skill: "lectora", instr: "Escribe un sinónimo de la palabra entre comillas", text: LECTURA_C, prompt: "Garantizar la transmisión intergeneracional requiere «políticas» lingüísticas rigurosas.", accept: ["medidas"] },
  { id: 5109, level: "C2", skill: "lectora", instr: L, text: LECTURA_C, prompt: "Según el fragmento, ¿qué es indispensable para salvar estas lenguas?", ok: "Implementar políticas lingüísticas rigurosas y compromiso institucional.", mal: ["Promover el aislamiento cultural de las comunidades hablantes.", "Sustituir los sistemas de enseñanza tradicionales por plataformas digitales.", "Limitar el uso de lenguas mayoritarias en los medios de comunicación."] },
];

// Audios de Carlos V (public/audio/cv/, versión del 26/10). El guion queda por si el audio no carga (voz del navegador).
const AUDIO_A: Audio = {
  src: "/audio/cv/a1-a2.mp3",
  rate: 0.85,
  guion: "¡Hola! Me llamo Carla y vivo en Valencia, una ciudad hermosa en la costa de España. De lunes a viernes me levanto a las siete de la mañana. Primero, tomo un café con leche y tostadas para desayunar. A las ocho y media salgo de casa y voy al trabajo en autobús. Trabajo en una librería pequeña en el centro de la ciudad. Me encanta mi trabajo porque me gusta mucho leer y hablar con los clientes. Por las tardes, después de trabajar, salgo a caminar por el parque o voy al supermercado a hacer la compra. Los fines de semana son diferentes. Los sábados me gusta ir a la playa con mis amigos y comer una buena paella. ¿Y tú? ¿Qué haces los fines de semana?",
};
const AUDIO_B: Audio = {
  src: "/audio/cv/b1-b2.mp3",
  rate: 1,
  guion: "Hoy en día, el trabajo remoto se ha convertido en una opción cada vez más común para millones de personas. Sin embargo, trabajar desde casa no siempre es tan sencillo como parece. Por un lado, ofrece una enorme flexibilidad: nos permite ahorrar tiempo en desplazamientos, pasar más tiempo con la familia y gestionar nuestro propio horario. Pero, por otro lado, exige una gran autodisciplina. Muchos trabajadores confiesan que les cuesta establecer límites claros entre su vida laboral y su vida personal, lo que a menudo provoca estrés y agotamiento. Los expertos recomiendan crear una rutina diaria muy estructurada. Es fundamental habilitar un espacio de trabajo específico dentro del hogar y, sobre todo, aprender a desconectar los dispositivos electrónicos al finalizar la jornada. Al fin y al cabo, el equilibrio entre el rendimiento profesional y el bienestar personal es la clave del éxito en esta modalidad.",
};
const AUDIO_C: Audio = {
  src: "/audio/cv/c1-c2.mp3",
  rate: 1,
  guion: "En la era de la inmediatez digital, asistimos a una paradoja preocupante: nunca habíamos tenido un acceso tan irrestricto a la información y, sin embargo, la capacidad crítica de la sociedad parece resentirse a pasos agigantados. La sobreabundancia de datos, fenómeno que los sociólogos han bautizado como infoxicación, no genera necesariamente ciudadanos más cultos ni mejor informados. Al contrario, el consumo apresurado de contenidos fragmentados en redes sociales fomenta un pensamiento de brocha gorda, incapaz de digerir la complejidad o de matizar los discursos. A esto se suma el sesgo de confirmación, amplificado por los algoritmos, que nos confina en burbujas de eco donde solo escuchamos lo que corrobora nuestras propias premisas. Para contrarrestar esta deriva, se vuelve imperativo reivindicar la lectura reposada y el rigor analítico, no como meros anacronismos académicos, sino como herramientas indispensables de supervivencia democrática.",
};
const E = "Escucha el audio y responde";

const AUDICION: Fuente[] = [
  { id: 5201, level: "A1", skill: "auditiva", instr: E, audio: AUDIO_A, prompt: "¿Cómo va Carla al trabajo todos los días?", ok: "En autobús.", mal: ["En tren.", "Caminando.", "En coche."] },
  { id: 5202, level: "A2", skill: "auditiva", instr: P, audio: AUDIO_A, prompt: "Por las tardes, después de trabajar, Carla va al parque o al ____ a hacer la compra.", accept: ["supermercado"] },
  { id: 5203, level: "A2", skill: "auditiva", instr: E, audio: AUDIO_A, prompt: "¿Por qué le gusta a Carla su trabajo en la librería?", ok: "Porque le gusta leer y hablar con los clientes.", mal: ["Porque está cerca de la playa.", "Porque gana mucho dinero.", "Porque trabaja pocas horas."] },
  { id: 5204, level: "B1", skill: "auditiva", instr: E, audio: AUDIO_B, prompt: "Según el audio, ¿cuál es uno de los principales inconvenientes del teletrabajo?", ok: "La dificultad para separar la vida personal de la laboral.", mal: ["El alto coste de los equipos electrónicos.", "La falta de comunicación con los jefes.", "El aumento de los desplazamientos diarios."] },
  { id: 5205, level: "B2", skill: "auditiva", instr: "Termina la frase", audio: AUDIO_B, prompt: "Para evitar el agotamiento, los expertos recomiendan establecer una rutina estructurada y ____", accept: ["desconectar los dispositivos", "desconectar los dispositivos electrónicos", "aprender a desconectar los dispositivos", "aprender a desconectar los dispositivos electrónicos", "desconectar los dispositivos al finalizar la jornada", "aprender a desconectar los dispositivos electrónicos al finalizar la jornada"] },
  { id: 5206, level: "B2", skill: "auditiva", instr: E, audio: AUDIO_B, prompt: "¿Cuál es el objetivo principal que menciona el locutor al final de la grabación?", ok: "Encontrar un equilibrio entre la productividad y el bienestar.", mal: ["Aumentar las horas de trabajo para rendir más.", "Trabajar siempre desde oficinas compartidas.", "Ahorrar dinero en transporte público."] },
  { id: 5207, level: "C1", skill: "auditiva", instr: E, audio: AUDIO_C, prompt: "¿A qué se refiere el término «infoxicación» según el audio?", ok: "A la saturación provocada por el exceso de información disponible.", mal: ["A la proliferación de virus informáticos en las redes sociales.", "A la falta de tecnología en el ámbito académico.", "A la censura ejercida por los algoritmos en internet."] },
  { id: 5208, level: "C2", skill: "auditiva", instr: "Escribe la expresión exacta que completa la frase", audio: AUDIO_C, prompt: "El consumo de contenidos fragmentados fomenta un pensamiento de ____, incapaz de matizar los discursos.", accept: ["brocha gorda"] },
  { id: 5209, level: "C2", skill: "auditiva", instr: E, audio: AUDIO_C, prompt: "Según el autor, la lectura reposada y el rigor analítico son:", ok: "Elementos esenciales para preservar la salud de la democracia.", mal: ["Costumbres obsoletas que ya no tienen sentido en el siglo XXI.", "Metodologías exclusivas del ámbito universitario.", "Estrategias comerciales para vender más libros impresos."] },
];

export const BANCO_CV: CVItem[] = [...GRAMATICA, ...LECTURA, ...AUDICION].map(item);
const porId = new Map(BANCO_CV.map((q) => [q.id, q]));
const ids = (...xs: number[]) => xs.map((x) => porId.get(x)!);

// Bloques de lectura y audición (correo de Carlos V, 26/10): A1-A2, B1-B2, C1-C2, con 3 preguntas cada uno.
// Lectura A1-A2 tiene dos textos: cada alumno recibe uno de los dos.
export type Bloque = "A" | "B" | "C";
export const BLOQUES: Bloque[] = ["A", "B", "C"];
export const LECTURA_BLOQUES: Record<Bloque, CVItem[][]> = {
  A: [ids(5101, 5102, 5103), ids(5111, 5112, 5113)],
  B: [ids(5104, 5105, 5106)],
  C: [ids(5107, 5108, 5109)],
};
export const AUDICION_BLOQUES: Record<Bloque, CVItem[][]> = {
  A: [ids(5201, 5202, 5203)],
  B: [ids(5204, 5205, 5206)],
  C: [ids(5207, 5208, 5209)],
};
export const GRAMATICA_POR_NIVEL = (nivel: Cefr) => BANCO_CV.filter((q) => q.skill === "gramatica" && q.level === nivel);

/** Respuesta abierta: igual a una válida sin mayúsculas, espacios de más ni signos de puntuación (las tildes cuentan). */
export const normalizar = (s: string) =>
  s.toLocaleLowerCase("es").replace(/[.,;:¡!¿?«»"“”'()\[\]→—-]/g, " ").replace(/\s+/g, " ").trim();
export const acepta = (validas: string[], dada: string) => validas.some((v) => normalizar(v) === normalizar(dada));

// ---------------- Fase 2: tareas de expresión por nivel ----------------
// Correo de Carlos V (26/10): tras gramática, lectura y audición se asigna un nivel provisional y solo se
// muestra UNA tarea escrita y UNA oral de ese nivel. Si el nivel tiene dos tareas, se elige una al azar.
export type TareaEscrita = { id: string; level: Cefr; titulo: string; consigna: string; palabras: [number, number] };
export const TAREAS_ESCRITAS: Record<Cefr, TareaEscrita[]> = {
  A1: [{ id: "E-A1", level: "A1", titulo: "Postal desde el viaje", consigna: "Escribe una postal a un amigo contándole: ¿En qué ciudad estás y cómo es? ¿Qué tiempo hace hoy? ¿Qué vas a visitar esta tarde?", palabras: [40, 60] }],
  A2: [{ id: "E-A2", level: "A2", titulo: "Correo a tu familia de acogida", consigna: "Escribe un correo a tu nueva familia de acogida: ¿A qué te dedicas y cómo es tu rutina diaria? ¿Qué hiciste el pasado fin de semana? ¿Qué aficiones tienes y qué te gustaría hacer con ellos?", palabras: [70, 80] }],
  B1: [
    { id: "E-B1-1", level: "B1", titulo: "Correo a un amigo sobre un problema", consigna: "Escribe a un amigo contándole un imprevisto en un viaje o salida: ¿Qué ocurrió exactamente y cuándo? ¿Cómo lo solucionaste y quién te ayudó? ¿Qué le recomiendas hacer si le pasa algo parecido?", palabras: [100, 120] },
    { id: "E-B1-2", level: "B1", titulo: "Comentario en un foro de salud", consigna: "Escribe un comentario en un foro sobre hábitos saludables: ¿Qué haces en tu día a día para cuidarte? ¿Qué dificultades tienes para comer bien o hacer ejercicio? ¿Qué consejos le darías a un principiante?", palabras: [120, 150] },
  ],
  B2: [
    { id: "E-B2-1", level: "B2", titulo: "Carta de reclamación", consigna: "Escribe una carta formal a una empresa por un servicio contratado que no cumplió lo prometido: ¿Qué fallos específicos tuvo el servicio? ¿Qué perjuicios te causó? ¿Qué solución concreta pides y en qué plazo?", palabras: [150, 180] },
    { id: "E-B2-2", level: "B2", titulo: "Artículo sobre tecnología y jóvenes", consigna: "Escribe un artículo para una revista escolar sobre las pantallas en jóvenes: ¿Qué ventajas e inconvenientes tiene el uso de móviles en clase y en casa? ¿Cómo afecta a sus relaciones sociales? ¿Qué reglas propones para un uso responsable?", palabras: [150, 180] },
  ],
  C1: [
    { id: "E-C1-1", level: "C1", titulo: "Propuesta de sostenibilidad", consigna: "Redacta una propuesta laboral para reducir el uso de plásticos en tu empresa: ¿Cuál es el problema actual en las oficinas? ¿Qué medidas y alternativas concretas propones? ¿Cómo convencerías a los empleados para colaborar?", palabras: [180, 220] },
    { id: "E-C1-2", level: "C1", titulo: "Artículo sobre la vida en los barrios", consigna: "Escribe un artículo de opinión sobre la transformación de los barrios céntricos por el turismo: ¿Cómo afecta el aumento de precios a los vecinos de siempre? ¿Cómo cambia el comercio local? ¿Qué equilibrio propones entre turismo y vida vecinal?", palabras: [180, 220] },
  ],
  C2: [
    { id: "E-C2-1", level: "C2", titulo: "Columna sobre la cultura del envío inmediato", consigna: "Escribe una columna de opinión sobre las compras con entrega en pocas horas: ¿Cómo afecta esta inmediatez a nuestra paciencia y hábitos de consumo? ¿Qué impacto laboral y ambiental tiene en las ciudades? ¿Qué reflexión planteas ante este estilo de vida?", palabras: [200, 250] },
    { id: "E-C2-2", level: "C2", titulo: "Ensayo sobre el teletrabajo y la desconexión", consigna: "Redacta un texto de análisis sobre los límites del teletrabajo: ¿Qué problemas surgen cuando se confunde el espacio laboral con el personal? ¿Por qué es difícil la desconexión digital? ¿Qué modelo propones para equilibrar eficiencia y bienestar?", palabras: [200, 250] },
  ],
};

// Grabación sin preparación. `segundos` = [mínimo, máximo] del documento de Carlos V. C2 usa la tarea de C1 (no trae una propia).
export type TareaOral = { id: string; level: Cefr; titulo: string; consigna: string; segundos: [number, number]; puntos?: string[]; imagenes?: { src: string; alt: string; nombre: string }[] };
const ORAL_A: TareaOral[] = [
  { id: "O-A-1", level: "A2", titulo: "Tu lugar de trabajo o estudio", consigna: "Describe brevemente tu lugar de trabajo o estudio habitual: qué actividades realizas allí normalmente y cómo es el ambiente.", segundos: [60, 180] },
  { id: "O-A-2", level: "A1", titulo: "Preséntate", consigna: "Preséntate brevemente: tu nombre, nacionalidad, profesión, familia y gustos personales.", segundos: [60, 180] },
];
const ORAL_C: TareaOral[] = [
  { id: "O-C1-1", level: "C1", titulo: "El móvil en el aula", consigna: "«Los teléfonos móviles deberían estar prohibidos por completo en las escuelas y universidades durante las horas lectivas.»", segundos: [180, 240], puntos: ["¿Estás a favor o en contra y por qué?", "¿Qué aspectos positivos y negativos tiene el móvil como herramienta educativa?", "Expón tu postura de forma argumentada."] },
  { id: "O-C1-2", level: "C1", titulo: "Turismo masivo y ciudades", consigna: "«El turismo masivo perjudica la calidad de vida de los residentes locales y destruye la identidad de las ciudades.»", segundos: [180, 240], puntos: ["¿Hasta qué punto estás de acuerdo?", "¿Cuáles son los principales beneficios económicos y las desventajas sociales del turismo?", "Argumenta tu respuesta."] },
];
export const TAREAS_ORALES: Record<Cefr, TareaOral[]> = {
  A1: ORAL_A,
  A2: ORAL_A,
  B1: [
    {
      id: "O-B1-1", level: "B1", titulo: "Describe una imagen", consigna: "Elige una de las dos imágenes y descríbela.", segundos: [60, 180],
      puntos: ["¿Qué ves en la imagen?", "¿Qué están haciendo las personas?", "¿Cómo van vestidas?"],
      // Imágenes generadas por Awakelab (el test pedía imágenes que no llegaron).
      imagenes: [
        { src: "/img/cv/restaurante.webp", nombre: "Opción A: restaurante", alt: "Un restaurante tradicional: una pareja come paella en una mesa, un camarero lleva una bandeja con bebidas y al fondo hay familias y un cocinero" },
        { src: "/img/cv/mercado.webp", nombre: "Opción B: mercado tradicional", alt: "Un mercado tradicional cubierto: un frutero pesa naranjas, una señora mayor con abrigo morado y una cesta paga, y un niño con camiseta amarilla come una manzana" },
      ],
    },
  ],
  B2: [
    { id: "O-B2-1", level: "B2", titulo: "Un imprevisto en un viaje", consigna: "Recuerda un viaje o una actividad en la que surgió un problema o imprevisto importante.", segundos: [120, 180], puntos: ["¿Qué ocurrió exactamente y dónde te encontrabas?", "¿Cómo reaccionaste y qué hiciste para resolver la situación?", "¿Qué aprendiste de esa experiencia para el futuro?"] },
    { id: "O-B2-2", level: "B2", titulo: "Mensaje al propietario del apartamento", consigna: "Has alquilado un apartamento para tus vacaciones y, al llegar, no se corresponde con las fotos y faltan servicios básicos (agua caliente o internet). Graba un mensaje de voz al propietario.", segundos: [120, 180], puntos: ["Explica con detalle los problemas que has encontrado.", "Expresa tu malestar y cómo te afecta en tus planes.", "Propón una solución inmediata o exige una compensación."] },
  ],
  C1: ORAL_C,
  C2: ORAL_C,
};

// Rúbricas de Carlos V (hoja de respuestas): escala 0 no apto · 1-2 apto · 3 excelente.
export type Descriptores = [string, string, string]; // [0, 1-2, 3]
export const RUBRICA_ESCRITA: Record<Cefr, Record<"adecuacion" | "coherencia" | "correccion" | "alcance", Descriptores>> = {
  A1: {
    adecuacion: ["No cumple la tarea ni las pautas del género; extensión insuficiente o irrelevante.", "Cumple la consigna y la función comunicativa básica; formato y extensión adecuados al A1.", "Responde con claridad a todos los puntos; registro y formato perfectamente adaptados."],
    coherencia: ["Elementos o frases aisladas sin encadenamiento ni conectores mínimos.", "Enlaza palabras o grupos de palabras con conectores muy básicos (y, o, pero).", "Frases con cohesión continua y coherencia clara con conectores como porque o entonces."],
    correccion: ["Falta de control gramatical; errores continuos que impiden la comprensión básica.", "Control limitado de estructuras sencillas y repertorios memorizados.", "Buen control del presente y concordancias correctas."],
    alcance: ["Vocabulario insuficiente que no transmite el mensaje básico.", "Repertorio básico de palabras concretas y expresiones sobre datos personales.", "Variedad léxica idónea para el A1, términos cotidianos y ortografía correctos."],
  },
  A2: {
    adecuacion: ["No respeta el formato; omite información imprescindible o queda muy por debajo de la extensión.", "Textos breves y sencillos; trata los puntos del guion en registro neutro o informal.", "Cumple plenamente la intención comunicativa con el formato adecuado (correo, nota, ficha)."],
    coherencia: ["Frases inconexas; sin organización del discurso.", "Enlaza oraciones breves con nexos cotidianos (luego, después, y) en secuencia lógica.", "Texto bien estructurado con conectores explícitos (por eso, cuando)."],
    correccion: ["Confusión sistemática en morfología verbal básica y pasados.", "Estructuras sencillas en presente y pasado con corrección razonable; errores no sistemáticos.", "Buen control de pasados (indefinido/perfecto) y concordancias básicas."],
    alcance: ["Léxico insuficiente o interferencias marcadas de otros idiomas.", "Vocabulario suficiente para asuntos cotidianos (rutina, viajes, lugares, personas).", "Notable variedad léxica para el A2 y ortografía correcta en palabras comunes."],
  },
  B1: {
    adecuacion: ["Se desvía del tema; registro inadecuado o extensión insuficiente.", "Textos sencillos y trabados sobre temas conocidos; respeta el género (carta, foro, anécdota).", "Desarrolla las ideas con detalle, gran eficacia comunicativa y registro idóneo."],
    coherencia: ["Sin párrafos o con transiciones bruscas e ilógicas.", "Secuencia lineal y cohesionada de elementos cortos y concretos.", "Párrafos bien delimitados con conectores variados (aunque, por lo tanto, sin embargo)."],
    correccion: ["Errores graves recurrentes en imperfecto/indefinido o concordancia.", "Buen control de estructuras habituales; los errores no impiden la comprensión global.", "Manejo amplio de pasados, condicional e inicio del subjuntivo."],
    alcance: ["Vocabulario impreciso o limitado que obliga a releer.", "Vocabulario suficiente para deseos, experiencias, opiniones e información abstracta sencilla.", "Léxico preciso y variado, expresiones idiomáticas habituales y buena ortografía."],
  },
  B2: {
    adecuacion: ["No adapta el registro; omite aspectos clave del ensayo o la carta formal.", "Textos claros y detallados adaptados al género y al destinatario.", "Argumentación sólida y persuasiva; dominio de las convenciones del B2."],
    coherencia: ["Sin estructura argumentativa; conectores mal empleados.", "Organización clara y repertorio variado de conectores discursivos.", "Transiciones naturales entre párrafos con mecanismos de cohesión complejos."],
    correccion: ["Fallos sistemáticos en subordinadas, condicionales o subjuntivo.", "Alto control gramatical; errores esporádicos que no afectan al mensaje.", "Dominio de estructuras complejas, pasiva, hipótesis y subjuntivo."],
    alcance: ["Vocabulario limitado con repeticiones e imprecisiones.", "Vocabulario amplio sobre temas generales y de su especialidad.", "Gran precisión léxica con locuciones formales y sin circunloquios."],
  },
  C1: {
    adecuacion: ["Tono inadecuado para contextos profesionales o académicos; análisis superficial.", "Textos extensos y elaborados con el tono profesional, periodístico u oficial adecuado.", "Dominio del registro académico e institucional; mensaje persuasivo y sofisticado."],
    coherencia: ["Conexiones débiles en razonamientos complejos.", "Estructura clara con marcadores discursivos variados y anáforas.", "Cohesión natural e imperceptible con fluidez excelente en ideas complejas."],
    correccion: ["Errores impropios de un usuario avanzado en sintaxis compleja.", "Alto grado de corrección constante; errores muy esporádicos.", "Sin errores sistemáticos; manejo flexible de estructuras complejas."],
    alcance: ["Falta de repertorio para temas abstractos; imprecisión que limita el matiz.", "Amplio caudal léxico para formular ideas con precisión y matiz.", "Vocabulario especializado, colocaciones y modismos de nivel C1."],
  },
  C2: {
    adecuacion: ["Tratamiento plano; no transmite matices ni reflexión crítica.", "Registro culto y sofisticado; elaboración sólida y reflexiva.", "Estilo de hablante nativo culto, solvente en ensayo o géneros complejos."],
    coherencia: ["Dificultad para hilvanar ideas complejas en un todo coherente.", "Textos totalmente coherentes con pensamiento abstracto bien articulado.", "Dominio maestro de la cohesión y de recursos estilísticos e implícitos."],
    correccion: ["Construcciones forzadas o descuidos impropios del nivel maestría.", "Control gramatical absoluto, equivalente a un nativo con formación superior.", "Perfección sintáctica y ausencia total de errores."],
    alcance: ["Carencia de vocabulario culto o de diferencias conceptuales finas.", "Caudal léxico amplísimo con locuciones cultas y modismos precisos.", "Dominio ilimitado del léxico, incluidas ironía, metáfora y matices sutiles."],
  },
};

// Expresión e interacción oral (modelo DELE), por tramos.
export const RUBRICA_ORAL: Record<"A" | "B" | "C", Record<"fluidez" | "alcance" | "correccion" | "interaccion", string>> = {
  A: {
    fluidez: "Intervenciones breves con pausas y dudas evidentes. Cohesión con conectores sencillos (y, pero, porque).",
    alcance: "Repertorio básico de palabras y expresiones cotidianas para necesidades concretas.",
    correccion: "Control limitado de estructuras sencillas. Errores sistemáticos en tiempos verbales y concordancia.",
    interaccion: "Responde a preguntas directas sobre temas familiares.",
  },
  B: {
    fluidez: "Discurso continuo y razonablemente fluido, con conectores adecuados para enlazar oraciones claras.",
    alcance: "Léxico amplio para opinar, describir situaciones complejas y evitar rodeos en temas generales.",
    correccion: "Buen control de la morfología y sintaxis usual; los errores no provocan malentendidos.",
    interaccion: "Mantiene el discurso con soltura y adapta el mensaje a la situación (juego de rol, monólogo).",
  },
  C: {
    fluidez: "Fluidez natural y espontánea; discurso perfectamente estructurado y bien articulado.",
    alcance: "Repertorio extenso, preciso y matizado, con modismos, coloquialismos y términos especializados.",
    correccion: "Control alto y constante de estructuras complejas; apenas hay fallos.",
    interaccion: "Argumenta de forma hábil, perspicaz y persuasiva; reformula ante el desacuerdo.",
  },
};
