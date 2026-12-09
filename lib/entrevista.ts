// ============================================================
// Entrevista de orientación — Carlos V Education
// Guion fijo, escrito a mano en los 13 idiomas: la asesoría va en el idioma
// del alumno (como haría un asesor de la escuela) y suena igual con o sin IA.
// El español está en frases cortas (≈A2) porque también sirve para practicar.
// ============================================================

import type { Lang } from "./i18n";
import type { Cefr } from "./questions";

type ML = Record<Lang, string>;

// La orientación sirve para vender el curso (documento «Digitalización: Test de Nivel» y briefing
// del 30/9): primero el perfil del alumno, después qué necesita del español.
export const PASOS = ["perfil", "goal", "when", "length", "level", "place", "more"] as const;
export type Paso = (typeof PASOS)[number];

/** Perfiles del briefing del 30/9. */
export const PERFILES = ["estudiante", "profesional", "universitario", "senior", "erasmus"] as const;
/** Qué necesita del español; los ids son los objetivos que entiende recommendCourse. */
export const NECESIDADES = ["mejorar", "cert_prof", "nacionalidad", "pce"] as const;

export type Respuestas = {
  perfil?: (typeof PERFILES)[number];
  goal?: (typeof NECESIDADES)[number];
  goalMore?: string;
  when?: "asap" | "3m" | "later" | "unknown";
  length?: "2w" | "4w" | "3m" | "6m";
  level?: Cefr; // nivel tras confirmarlo o estimarlo en la entrevista
  levelFromTest?: boolean;
  place?: "madrid" | "sevilla" | "malaga" | "unknown";
  more?: string;
};


const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export function moverNivel(l: Cefr, d: -1 | 0 | 1): Cefr {
  return NIVELES[Math.max(0, Math.min(NIVELES.length - 1, NIVELES.indexOf(l) + d))];
}

/** Duración → sub-objetivo y semanas que entiende recommendCourse. */
export function duracion(len: Respuestas["length"]): { sub: "subir-nivel" | "unas-semanas"; weeks: number } {
  if (len === "2w") return { sub: "unas-semanas", weeks: 2 };
  if (len === "4w") return { sub: "unas-semanas", weeks: 4 };
  return { sub: "subir-nivel", weeks: 4 };
}

export const SEDE_DE: Record<NonNullable<Respuestas["place"]>, string> = {
  madrid: "madrid-moncloa",
  sevilla: "sevilla",
  malaga: "malaga",
  unknown: "madrid-moncloa",
};

const T: Record<string, ML> = {
  title: { es: "Entrevista de orientación", en: "Guidance interview", fr: "Entretien d'orientation", pt: "Entrevista de orientação", de: "Beratungsgespräch", it: "Colloquio di orientamento", zh: "咨询面谈", ja: "カウンセリング面談", hi: "मार्गदर्शन साक्षात्कार", ko: "상담 인터뷰", ru: "Консультация", ar: "مقابلة إرشادية", sv: "Vägledningssamtal" },
  lead: {
    es: "Unas preguntas cortas para recomendarte el curso que mejor encaja contigo. Unos 5 minutos.",
    en: "A few short questions to recommend the course that suits you best. About 5 minutes.",
    fr: "Quelques questions courtes pour vous recommander le cours qui vous convient le mieux. Environ 5 minutes.",
    pt: "Algumas perguntas curtas para lhe recomendar o curso mais adequado. Cerca de 5 minutos.",
    de: "Ein paar kurze Fragen, damit wir dir den passenden Kurs empfehlen können. Etwa 5 Minuten.",
    it: "Alcune domande brevi per consigliarti il corso più adatto a te. Circa 5 minuti.",
    zh: "几个简短的问题，帮你找到最合适的课程。大约 5 分钟。",
    ja: "最適なコースをご提案するための短い質問です。所要時間は約5分です。",
    hi: "कुछ छोटे सवाल, ताकि हम आपके लिए सबसे सही कोर्स सुझा सकें। लगभग 5 मिनट।",
    ko: "가장 잘 맞는 과정을 추천해 드리기 위한 짧은 질문입니다. 약 5분 걸립니다.",
    ru: "Несколько коротких вопросов, чтобы подобрать вам подходящий курс. Около 5 минут.",
    ar: "بضعة أسئلة قصيرة لنقترح عليك الدورة الأنسب لك. حوالي 5 دقائق.",
    sv: "Några korta frågor så att vi kan rekommendera den kurs som passar dig bäst. Cirka 5 minuter.",
  },
  intro: {
    es: "Hola, soy tu asesor de Carlos V Education. Te voy a hacer unas preguntas cortas, unos cinco minutos, para recomendarte el mejor curso para ti. Puedes contestar escribiendo o hablando. Tómate tu tiempo: no hay prisa.",
    en: "Hello, I'm your advisor at Carlos V Education. I'll ask you a few short questions, about five minutes, to recommend the best course for you. You can answer by typing or speaking. Take your time: there's no rush.",
    fr: "Bonjour, je suis votre conseiller chez Carlos V Education. Je vais vous poser quelques questions courtes, environ cinq minutes, pour vous recommander le meilleur cours pour vous. Vous pouvez répondre à l'écrit ou à l'oral. Prenez votre temps : rien ne presse.",
    pt: "Olá, sou o seu orientador da Carlos V Education. Vou fazer-lhe algumas perguntas curtas, cerca de cinco minutos, para lhe recomendar o melhor curso. Pode responder por escrito ou a falar. Leve o tempo que precisar: não há pressa.",
    de: "Hallo, ich bin dein Berater bei Carlos V Education. Ich stelle dir ein paar kurze Fragen, etwa fünf Minuten, um dir den besten Kurs zu empfehlen. Du kannst schreiben oder sprechen. Lass dir Zeit: Es gibt keine Eile.",
    it: "Ciao, sono il tuo consulente di Carlos V Education. Ti farò alcune domande brevi, circa cinque minuti, per consigliarti il corso migliore per te. Puoi rispondere scrivendo o parlando. Prenditi il tuo tempo: non c'è fretta.",
    zh: "你好，我是 Carlos V Education 的课程顾问。我会问你几个简短的问题，大约五分钟，然后为你推荐最合适的课程。你可以打字回答，也可以直接说。慢慢来，不用着急。",
    ja: "こんにちは、Carlos V Education のアドバイザーです。最適なコースをご提案するため、5分ほどで終わる短い質問をいくつかします。文字でも音声でもお答えいただけます。急がなくて大丈夫です。",
    hi: "नमस्ते, मैं Carlos V Education में आपका सलाहकार हूँ। आपके लिए सबसे अच्छा कोर्स सुझाने के लिए मैं कुछ छोटे सवाल पूछूँगा, लगभग पाँच मिनट। आप लिखकर या बोलकर जवाब दे सकते हैं। आराम से जवाब दीजिए, कोई जल्दी नहीं है।",
    ko: "안녕하세요, Carlos V Education 상담사입니다. 가장 잘 맞는 과정을 추천해 드리기 위해 5분 정도 짧은 질문을 몇 가지 드릴게요. 글로 쓰셔도 되고 말로 답하셔도 됩니다. 천천히 하셔도 괜찮아요.",
    ru: "Здравствуйте, я ваш консультант в Carlos V Education. Я задам вам несколько коротких вопросов, примерно на пять минут, чтобы подобрать лучший курс. Можно отвечать письменно или голосом. Не торопитесь.",
    ar: "مرحبًا، أنا مستشارك في Carlos V Education. سأطرح عليك بعض الأسئلة القصيرة، حوالي خمس دقائق، لأقترح عليك أفضل دورة لك. يمكنك الإجابة كتابةً أو بالكلام. خذ وقتك، لا داعي للعجلة.",
    sv: "Hej, jag är din rådgivare på Carlos V Education. Jag ställer några korta frågor, ungefär fem minuter, för att kunna rekommendera den bästa kursen för dig. Du kan svara skriftligt eller muntligt. Ta den tid du behöver, det är ingen brådska.",
  },
  start: { es: "Empezar la entrevista", en: "Start the interview", fr: "Commencer l'entretien", pt: "Começar a entrevista", de: "Gespräch starten", it: "Inizia il colloquio", zh: "开始面谈", ja: "面談を始める", hi: "साक्षात्कार शुरू करें", ko: "인터뷰 시작", ru: "Начать", ar: "ابدأ المقابلة", sv: "Starta samtalet" },
  q_goal: {
    es: "¿Qué necesitas del español?",
    en: "What do you need Spanish for?",
    fr: "De quoi avez-vous besoin en espagnol ?",
    pt: "Para que precisa do espanhol?",
    de: "Wofür brauchst du Spanisch?",
    it: "Per che cosa ti serve lo spagnolo?",
    zh: "你学西班牙语主要需要什么？",
    ja: "スペイン語で何が必要ですか？",
    hi: "आपको स्पेनिश किस लिए चाहिए?",
    ko: "스페인어로 무엇이 필요하신가요?",
    ru: "Для чего вам нужен испанский?",
    ar: "ما الذي تحتاجه من الإسبانية؟",
    sv: "Vad behöver du spanskan till?",
  },
  q_goal_more: { es: "Si quieres, cuéntame un poco más (opcional)", en: "If you like, tell me a bit more (optional)", fr: "Si vous le souhaitez, dites-m'en un peu plus (facultatif)", pt: "Se quiser, conte-me um pouco mais (opcional)", de: "Wenn du magst, erzähl mir ein bisschen mehr (optional)", it: "Se vuoi, raccontami qualcosa in più (facoltativo)", zh: "如果愿意，可以多说一点（可选）", ja: "よろしければ、もう少し詳しく教えてください（任意）", hi: "चाहें तो थोड़ा और बताइए (वैकल्पिक)", ko: "원하시면 조금 더 이야기해 주세요 (선택)", ru: "Если хотите, расскажите чуть подробнее (необязательно)", ar: "إن أردت، أخبرني بالمزيد (اختياري)", sv: "Om du vill, berätta lite mer (valfritt)" },
  q_perfil: {
    es: "Para empezar: ¿cuál de estos perfiles te describe mejor?",
    en: "To begin: which of these profiles describes you best?",
    fr: "Pour commencer : lequel de ces profils vous correspond le mieux ?",
    pt: "Para começar: qual destes perfis o descreve melhor?",
    de: "Zum Anfang: Welches dieser Profile beschreibt dich am besten?",
    it: "Per cominciare: quale di questi profili ti descrive meglio?",
    zh: "首先：以下哪种情况最符合你？",
    ja: "まず、次のうちどれがあなたに最も当てはまりますか？",
    hi: "शुरुआत में: इनमें से कौन-सा प्रोफ़ाइल आपसे सबसे ज़्यादा मेल खाता है?",
    ko: "먼저, 다음 중 어떤 경우에 가장 가까우신가요?",
    ru: "Для начала: какой из этих вариантов вам ближе всего?",
    ar: "لنبدأ: أيّ هذه الفئات تصفك أفضل؟",
    sv: "Till att börja med: vilken av de här profilerna passar dig bäst?",
  },
  p_estudiante: { es: "Estudiante de colegio o instituto", en: "School student", fr: "Élève (collège ou lycée)", pt: "Estudante do ensino básico ou secundário", de: "Schüler/in", it: "Studente delle scuole", zh: "中小学生", ja: "中学生・高校生", hi: "स्कूल का छात्र", ko: "중고등학생", ru: "Школьник", ar: "طالب مدرسة", sv: "Skolelev" },
  p_profesional: { es: "Profesional", en: "Working professional", fr: "Professionnel(le)", pt: "Profissional", de: "Berufstätig", it: "Professionista", zh: "在职人士", ja: "社会人", hi: "कामकाजी पेशेवर", ko: "직장인", ru: "Работающий специалист", ar: "مهني", sv: "Yrkesverksam" },
  p_universitario: { es: "Universitario", en: "University student", fr: "Étudiant(e) à l'université", pt: "Universitário", de: "Student/in", it: "Universitario", zh: "大学生", ja: "大学生", hi: "विश्वविद्यालय छात्र", ko: "대학생", ru: "Студент вуза", ar: "طالب جامعي", sv: "Universitetsstudent" },
  p_senior: { es: "Senior (más de 55 años)", en: "Senior (over 55)", fr: "Senior (plus de 55 ans)", pt: "Sénior (mais de 55 anos)", de: "Senior (über 55)", it: "Senior (oltre i 55 anni)", zh: "长者（55 岁以上）", ja: "シニア（55歳以上）", hi: "वरिष्ठ (55 वर्ष से अधिक)", ko: "시니어 (55세 이상)", ru: "Старше 55 лет", ar: "كبار السن (أكثر من 55 عامًا)", sv: "Senior (över 55)" },
  p_erasmus: { es: "Erasmus o intercambio", en: "Erasmus or exchange student", fr: "Erasmus ou échange", pt: "Erasmus ou intercâmbio", de: "Erasmus oder Austausch", it: "Erasmus o scambio", zh: "伊拉斯谟或交换生", ja: "エラスムス・交換留学", hi: "इरास्मस या एक्सचेंज छात्र", ko: "에라스무스·교환학생", ru: "Erasmus или обмен", ar: "إيراسموس أو تبادل طلابي", sv: "Erasmus eller utbyte" },
  g_mejorar: { es: "Aprender o mejorar mi español", en: "Learn or improve my Spanish", fr: "Apprendre ou améliorer mon espagnol", pt: "Aprender ou melhorar o meu espanhol", de: "Spanisch lernen oder verbessern", it: "Imparare o migliorare il mio spagnolo", zh: "学习或提高西班牙语", ja: "スペイン語を学ぶ・上達させる", hi: "स्पेनिश सीखना या सुधारना", ko: "스페인어 배우기·실력 향상", ru: "Выучить или улучшить испанский", ar: "تعلّم الإسبانية أو تحسينها", sv: "Lära mig eller förbättra min spanska" },
  g_cert_prof: { es: "Preparar el DELE o el SIELE", en: "Prepare for the DELE or SIELE exam", fr: "Préparer le DELE ou le SIELE", pt: "Preparar o DELE ou o SIELE", de: "Auf DELE oder SIELE vorbereiten", it: "Preparare il DELE o il SIELE", zh: "备考 DELE 或 SIELE", ja: "DELE・SIELE の対策", hi: "DELE या SIELE की तैयारी", ko: "DELE·SIELE 시험 준비", ru: "Подготовиться к DELE или SIELE", ar: "التحضير لامتحان DELE أو SIELE", sv: "Förbereda DELE eller SIELE" },
  g_nacionalidad: { es: "La nacionalidad española (CCSE)", en: "Spanish nationality (CCSE)", fr: "La nationalité espagnole (CCSE)", pt: "A nacionalidade espanhola (CCSE)", de: "Spanische Staatsbürgerschaft (CCSE)", it: "La cittadinanza spagnola (CCSE)", zh: "申请西班牙国籍（CCSE）", ja: "スペイン国籍の取得（CCSE）", hi: "स्पेनिश नागरिकता (CCSE)", ko: "스페인 국적 취득 (CCSE)", ru: "Гражданство Испании (CCSE)", ar: "الجنسية الإسبانية (CCSE)", sv: "Spanskt medborgarskap (CCSE)" },
  g_pce: { es: "Entrar en una universidad española (PCE)", en: "Get into a Spanish university (PCE)", fr: "Entrer dans une université espagnole (PCE)", pt: "Entrar numa universidade espanhola (PCE)", de: "An eine spanische Uni (PCE)", it: "Entrare in un'università spagnola (PCE)", zh: "进入西班牙大学（PCE）", ja: "スペインの大学に入学（PCE）", hi: "स्पेनिश विश्वविद्यालय में प्रवेश (PCE)", ko: "스페인 대학 입학 (PCE)", ru: "Поступить в испанский вуз (PCE)", ar: "الالتحاق بجامعة إسبانية (PCE)", sv: "Komma in på ett spanskt universitet (PCE)" },
  q_when: { es: "¿Cuándo te gustaría empezar?", en: "When would you like to start?", fr: "Quand aimeriez-vous commencer ?", pt: "Quando gostaria de começar?", de: "Wann möchtest du anfangen?", it: "Quando ti piacerebbe iniziare?", zh: "你希望什么时候开始？", ja: "いつ頃から始めたいですか？", hi: "आप कब शुरू करना चाहेंगे?", ko: "언제 시작하고 싶으신가요?", ru: "Когда вы хотели бы начать?", ar: "متى تودّ أن تبدأ؟", sv: "När skulle du vilja börja?" },
  a_when_asap: { es: "Lo antes posible", en: "As soon as possible", fr: "Dès que possible", pt: "O mais cedo possível", de: "So bald wie möglich", it: "Il prima possibile", zh: "越快越好", ja: "できるだけ早く", hi: "जितनी जल्दी हो सके", ko: "가능한 한 빨리", ru: "Как можно скорее", ar: "في أقرب وقت ممكن", sv: "Så snart som möjligt" },
  a_when_3m: { es: "En los próximos 3 meses", en: "In the next 3 months", fr: "Dans les 3 prochains mois", pt: "Nos próximos 3 meses", de: "In den nächsten 3 Monaten", it: "Nei prossimi 3 mesi", zh: "未来 3 个月内", ja: "3か月以内", hi: "अगले 3 महीनों में", ko: "3개월 이내", ru: "В ближайшие 3 месяца", ar: "خلال الأشهر الثلاثة القادمة", sv: "Inom 3 månader" },
  a_when_later: { es: "Más adelante", en: "Later on", fr: "Plus tard", pt: "Mais tarde", de: "Später", it: "Più avanti", zh: "以后再说", ja: "もっと先", hi: "बाद में", ko: "나중에", ru: "Позже", ar: "لاحقًا", sv: "Längre fram" },
  a_when_unknown: { es: "Todavía no lo sé", en: "I don't know yet", fr: "Je ne sais pas encore", pt: "Ainda não sei", de: "Weiß ich noch nicht", it: "Non lo so ancora", zh: "还不确定", ja: "まだ決めていません", hi: "अभी पता नहीं", ko: "아직 모르겠어요", ru: "Пока не знаю", ar: "لا أعرف بعد", sv: "Vet inte än" },
  q_length: { es: "¿Cuánto tiempo podrías estudiar con nosotros?", en: "How long could you study with us?", fr: "Combien de temps pourriez-vous étudier avec nous ?", pt: "Quanto tempo poderia estudar connosco?", de: "Wie lange könntest du bei uns lernen?", it: "Per quanto tempo potresti studiare con noi?", zh: "你可以和我们学习多长时间？", ja: "どのくらいの期間、私たちと一緒に学べそうですか？", hi: "आप हमारे साथ कितने समय तक पढ़ सकते हैं?", ko: "저희와 얼마 동안 공부하실 수 있나요?", ru: "Сколько времени вы могли бы у нас учиться?", ar: "كم من الوقت يمكنك الدراسة معنا؟", sv: "Hur länge skulle du kunna studera hos oss?" },
  a_len_2w: { es: "1 o 2 semanas", en: "1 or 2 weeks", fr: "1 ou 2 semaines", pt: "1 ou 2 semanas", de: "1 oder 2 Wochen", it: "1 o 2 settimane", zh: "1 到 2 周", ja: "1〜2週間", hi: "1 या 2 हफ़्ते", ko: "1~2주", ru: "1–2 недели", ar: "أسبوع أو أسبوعان", sv: "1 eller 2 veckor" },
  a_len_4w: { es: "3 o 4 semanas", en: "3 or 4 weeks", fr: "3 ou 4 semaines", pt: "3 ou 4 semanas", de: "3 oder 4 Wochen", it: "3 o 4 settimane", zh: "3 到 4 周", ja: "3〜4週間", hi: "3 या 4 हफ़्ते", ko: "3~4주", ru: "3–4 недели", ar: "3 أو 4 أسابيع", sv: "3 eller 4 veckor" },
  a_len_3m: { es: "De 1 a 3 meses", en: "1 to 3 months", fr: "De 1 à 3 mois", pt: "De 1 a 3 meses", de: "1 bis 3 Monate", it: "Da 1 a 3 mesi", zh: "1 到 3 个月", ja: "1〜3か月", hi: "1 से 3 महीने", ko: "1~3개월", ru: "От 1 до 3 месяцев", ar: "من شهر إلى 3 أشهر", sv: "1 till 3 månader" },
  a_len_6m: { es: "Más de 3 meses", en: "More than 3 months", fr: "Plus de 3 mois", pt: "Mais de 3 meses", de: "Mehr als 3 Monate", it: "Più di 3 mesi", zh: "3 个月以上", ja: "3か月以上", hi: "3 महीने से ज़्यादा", ko: "3개월 이상", ru: "Больше 3 месяцев", ar: "أكثر من 3 أشهر", sv: "Mer än 3 månader" },
  q_level_known: {
    es: "Según tu test, tu nivel de español es {level}. ¿Crees que es tu nivel?",
    en: "According to your test, your Spanish level is {level}. Do you think that's right?",
    fr: "D'après votre test, votre niveau d'espagnol est {level}. Pensez-vous que c'est juste ?",
    pt: "Segundo o seu teste, o seu nível de espanhol é {level}. Acha que corresponde?",
    de: "Laut deinem Test ist dein Spanischniveau {level}. Passt das deiner Meinung nach?",
    it: "Secondo il tuo test, il tuo livello di spagnolo è {level}. Ti sembra giusto?",
    zh: "根据你的测试，你的西班牙语水平是 {level}。你觉得准确吗？",
    ja: "テストの結果、あなたのスペイン語レベルは {level} です。ご自身の感覚と合っていますか？",
    hi: "आपके टेस्ट के अनुसार आपका स्पेनिश स्तर {level} है। क्या आपको यह सही लगता है?",
    ko: "테스트 결과 스페인어 레벨은 {level}입니다. 맞다고 생각하시나요?",
    ru: "По результатам теста ваш уровень испанского — {level}. Как вы считаете, это так?",
    ar: "بحسب اختبارك، مستواك في الإسبانية هو {level}. هل تراه مناسبًا؟",
    sv: "Enligt ditt test är din spanska på nivå {level}. Stämmer det, tycker du?",
  },
  a_lvl_yes: { es: "Sí, encaja", en: "Yes, that's right", fr: "Oui, c'est juste", pt: "Sim, corresponde", de: "Ja, passt", it: "Sì, è giusto", zh: "是的，准确", ja: "はい、合っています", hi: "हाँ, सही है", ko: "네, 맞아요", ru: "Да, верно", ar: "نعم، مناسب", sv: "Ja, det stämmer" },
  a_lvl_higher: { es: "Creo que es más alto", en: "I think it's higher", fr: "Je pense qu'il est plus élevé", pt: "Acho que é mais alto", de: "Ich glaube, höher", it: "Credo sia più alto", zh: "我觉得更高", ja: "もう少し高いと思います", hi: "मुझे लगता है ज़्यादा है", ko: "더 높은 것 같아요", ru: "Думаю, выше", ar: "أظنه أعلى", sv: "Jag tror den är högre" },
  a_lvl_lower: { es: "Creo que es más bajo", en: "I think it's lower", fr: "Je pense qu'il est plus bas", pt: "Acho que é mais baixo", de: "Ich glaube, niedriger", it: "Credo sia più basso", zh: "我觉得更低", ja: "もう少し低いと思います", hi: "मुझे लगता है कम है", ko: "더 낮은 것 같아요", ru: "Думаю, ниже", ar: "أظنه أقل", sv: "Jag tror den är lägre" },
  q_level_unknown: { es: "¿Has estudiado español antes?", en: "Have you studied Spanish before?", fr: "Avez-vous déjà étudié l'espagnol ?", pt: "Já estudou espanhol antes?", de: "Hast du schon einmal Spanisch gelernt?", it: "Hai già studiato spagnolo?", zh: "你以前学过西班牙语吗？", ja: "以前スペイン語を勉強したことはありますか？", hi: "क्या आपने पहले स्पेनिश पढ़ी है?", ko: "전에 스페인어를 공부해 본 적이 있나요?", ru: "Вы раньше изучали испанский?", ar: "هل درست الإسبانية من قبل؟", sv: "Har du studerat spanska tidigare?" },
  a_lvl_none: { es: "Nunca", en: "Never", fr: "Jamais", pt: "Nunca", de: "Noch nie", it: "Mai", zh: "从没学过", ja: "一度もない", hi: "कभी नहीं", ko: "전혀 없어요", ru: "Никогда", ar: "أبدًا", sv: "Aldrig" },
  a_lvl_little: { es: "Un poco", en: "A little", fr: "Un peu", pt: "Um pouco", de: "Ein bisschen", it: "Un po'", zh: "学过一点", ja: "少しだけ", hi: "थोड़ा-सा", ko: "조금", ru: "Немного", ar: "قليلًا", sv: "Lite grann" },
  a_lvl_some: { es: "Bastante: me defiendo", en: "Quite a bit: I get by", fr: "Assez : je me débrouille", pt: "Bastante: desenrasco-me", de: "Einiges: Ich komme zurecht", it: "Abbastanza: me la cavo", zh: "学过不少，能应付", ja: "ある程度は話せる", hi: "काफ़ी: काम चला लेता/लेती हूँ", ko: "꽤 했어요: 의사소통은 돼요", ru: "Довольно много: могу объясниться", ar: "إلى حدّ ما: أتدبّر أموري", sv: "En del: jag klarar mig" },
  a_lvl_lots: { es: "Mucho: hablo con soltura", en: "A lot: I speak fluently", fr: "Beaucoup : je parle avec aisance", pt: "Muito: falo com fluência", de: "Viel: Ich spreche fließend", it: "Molto: parlo con scioltezza", zh: "学了很多，说得很流利", ja: "たくさん：流暢に話せる", hi: "बहुत: धाराप्रवाह बोलता/बोलती हूँ", ko: "많이 했어요: 유창하게 말해요", ru: "Много: говорю свободно", ar: "كثيرًا: أتحدث بطلاقة", sv: "Mycket: jag talar flytande" },
  q_place: { es: "¿En qué ciudad te gustaría estudiar?", en: "Which city would you like to study in?", fr: "Dans quelle ville aimeriez-vous étudier ?", pt: "Em que cidade gostaria de estudar?", de: "In welcher Stadt möchtest du lernen?", it: "In quale città ti piacerebbe studiare?", zh: "你想在哪个城市学习？", ja: "どの都市で学びたいですか？", hi: "आप किस शहर में पढ़ना चाहेंगे?", ko: "어느 도시에서 공부하고 싶으신가요?", ru: "В каком городе вы хотели бы учиться?", ar: "في أي مدينة تودّ الدراسة؟", sv: "I vilken stad skulle du vilja studera?" },
  q_more: {
    es: "Por último: ¿hay algo más que quieras contarme? Una duda, una fecha importante…",
    en: "Finally: is there anything else you'd like to tell me? A question, an important date…",
    fr: "Pour finir : souhaitez-vous ajouter quelque chose ? Une question, une date importante…",
    pt: "Por último: há mais alguma coisa que queira contar-me? Uma dúvida, uma data importante…",
    de: "Zum Schluss: Möchtest du mir noch etwas sagen? Eine Frage, ein wichtiges Datum …",
    it: "Infine: c'è qualcos'altro che vuoi dirmi? Un dubbio, una data importante…",
    zh: "最后，你还有什么想告诉我的吗？比如疑问或重要的日期……",
    ja: "最後に、ほかに伝えたいことはありますか？質問や大切な日程など…",
    hi: "आख़िर में: क्या आप कुछ और बताना चाहेंगे? कोई सवाल, कोई ज़रूरी तारीख़…",
    ko: "마지막으로, 더 하고 싶은 말씀이 있나요? 궁금한 점이나 중요한 날짜 등…",
    ru: "И последнее: хотите что-то добавить? Вопрос, важная дата…",
    ar: "أخيرًا: هل هناك شيء آخر تودّ إخباري به؟ سؤال أو موعد مهم…",
    sv: "Till sist: finns det något mer du vill berätta? En fråga, ett viktigt datum …",
  },
  nothing_more: { es: "Nada más", en: "Nothing else", fr: "Rien d'autre", pt: "Mais nada", de: "Nichts weiter", it: "Nient'altro", zh: "没有了", ja: "特にありません", hi: "और कुछ नहीं", ko: "없어요", ru: "Больше ничего", ar: "لا شيء آخر", sv: "Inget mer" },
  summary_intro: { es: "Gracias. Esto es lo que he entendido:", en: "Thank you. This is what I understood:", fr: "Merci. Voici ce que j'ai compris :", pt: "Obrigado. Isto é o que percebi:", de: "Danke. Das habe ich verstanden:", it: "Grazie. Ecco cosa ho capito:", zh: "谢谢。我理解的是：", ja: "ありがとうございます。内容をまとめると次のとおりです。", hi: "धन्यवाद। मैंने यह समझा:", ko: "감사합니다. 제가 이해한 내용은 다음과 같아요.", ru: "Спасибо. Вот что я понял:", ar: "شكرًا لك. هذا ما فهمته:", sv: "Tack. Så här har jag förstått det:" },
  confirm_q: { es: "¿Es correcto?", en: "Is that right?", fr: "Est-ce correct ?", pt: "Está correto?", de: "Stimmt das?", it: "È corretto?", zh: "对吗？", ja: "これでよろしいですか？", hi: "क्या यह सही है?", ko: "맞나요?", ru: "Всё верно?", ar: "هل هذا صحيح؟", sv: "Stämmer det?" },
  yes_ok: { es: "Sí, es correcto", en: "Yes, that's right", fr: "Oui, c'est correct", pt: "Sim, está correto", de: "Ja, stimmt", it: "Sì, è corretto", zh: "是的，没错", ja: "はい、大丈夫です", hi: "हाँ, सही है", ko: "네, 맞아요", ru: "Да, верно", ar: "نعم، صحيح", sv: "Ja, det stämmer" },
  change: { es: "Quiero cambiar algo", en: "I want to change something", fr: "Je veux modifier quelque chose", pt: "Quero mudar algo", de: "Ich möchte etwas ändern", it: "Voglio cambiare qualcosa", zh: "我想修改", ja: "修正したい点があります", hi: "मैं कुछ बदलना चाहता/चाहती हूँ", ko: "바꾸고 싶은 게 있어요", ru: "Хочу кое-что изменить", ar: "أريد تغيير شيء", sv: "Jag vill ändra något" },
  lbl_goal: { es: "Necesita", en: "Needs", fr: "Besoin", pt: "Precisa de", de: "Braucht", it: "Esigenza", zh: "需求", ja: "目的", hi: "ज़रूरत", ko: "필요", ru: "Цель", ar: "الحاجة", sv: "Behov" },
  lbl_perfil: { es: "Perfil", en: "Profile", fr: "Profil", pt: "Perfil", de: "Profil", it: "Profilo", zh: "情况", ja: "プロフィール", hi: "प्रोफ़ाइल", ko: "프로필", ru: "Профиль", ar: "الفئة", sv: "Profil" },
  lbl_when: { es: "Cuándo", en: "When", fr: "Quand", pt: "Quando", de: "Wann", it: "Quando", zh: "开始时间", ja: "開始時期", hi: "कब", ko: "시작 시기", ru: "Когда", ar: "متى", sv: "När" },
  lbl_length: { es: "Duración", en: "Length", fr: "Durée", pt: "Duração", de: "Dauer", it: "Durata", zh: "时长", ja: "期間", hi: "अवधि", ko: "기간", ru: "Срок", ar: "المدة", sv: "Längd" },
  lbl_level: { es: "Nivel de español", en: "Spanish level", fr: "Niveau d'espagnol", pt: "Nível de espanhol", de: "Spanischniveau", it: "Livello di spagnolo", zh: "西班牙语水平", ja: "スペイン語レベル", hi: "स्पेनिश स्तर", ko: "스페인어 레벨", ru: "Уровень испанского", ar: "مستوى الإسبانية", sv: "Spanskanivå" },
  lbl_place: { es: "Ciudad", en: "City", fr: "Ville", pt: "Cidade", de: "Stadt", it: "Città", zh: "城市", ja: "都市", hi: "शहर", ko: "도시", ru: "Город", ar: "المدينة", sv: "Stad" },
  lbl_more: { es: "Otros comentarios", en: "Other comments", fr: "Autres remarques", pt: "Outros comentários", de: "Weitere Hinweise", it: "Altri commenti", zh: "其他说明", ja: "その他", hi: "अन्य टिप्पणियाँ", ko: "기타 의견", ru: "Другое", ar: "ملاحظات أخرى", sv: "Övrigt" },
  estimated: { es: "estimado en la entrevista", en: "estimated in the interview", fr: "estimé lors de l'entretien", pt: "estimado na entrevista", de: "im Gespräch geschätzt", it: "stimato nel colloquio", zh: "面谈中估计", ja: "面談での推定", hi: "साक्षात्कार में अनुमानित", ko: "인터뷰에서 추정", ru: "оценка по беседе", ar: "تقدير من المقابلة", sv: "uppskattad i samtalet" },
  ctl_repeat: { es: "Repetir", en: "Repeat", fr: "Répéter", pt: "Repetir", de: "Wiederholen", it: "Ripeti", zh: "重复", ja: "もう一度", hi: "दोहराएँ", ko: "다시 듣기", ru: "Повторить", ar: "أعد", sv: "Upprepa" },
  ctl_slower: { es: "Más despacio", en: "Slower", fr: "Plus lentement", pt: "Mais devagar", de: "Langsamer", it: "Più lentamente", zh: "慢一点", ja: "ゆっくり", hi: "धीरे", ko: "더 천천히", ru: "Медленнее", ar: "أبطأ", sv: "Långsammare" },
  ctl_voice: { es: "Leer en voz alta", en: "Read aloud", fr: "Lire à voix haute", pt: "Ler em voz alta", de: "Vorlesen", it: "Leggi ad alta voce", zh: "朗读", ja: "読み上げ", hi: "ज़ोर से पढ़ें", ko: "소리 내어 읽기", ru: "Читать вслух", ar: "القراءة بصوت عالٍ", sv: "Läs upp" },
  ctl_auto: { es: "Leer cada pregunta en voz alta", en: "Read each question aloud", fr: "Lire chaque question à voix haute", pt: "Ler cada pergunta em voz alta", de: "Jede Frage vorlesen", it: "Leggi ogni domanda ad alta voce", zh: "朗读每个问题", ja: "質問を毎回読み上げる", hi: "हर सवाल ज़ोर से पढ़ें", ko: "질문을 매번 소리 내어 읽기", ru: "Читать каждый вопрос вслух", ar: "اقرأ كل سؤال بصوت عالٍ", sv: "Läs upp varje fråga" },
  ctl_speak: { es: "Responder hablando", en: "Answer by speaking", fr: "Répondre à l'oral", pt: "Responder a falar", de: "Mündlich antworten", it: "Rispondi a voce", zh: "语音回答", ja: "音声で答える", hi: "बोलकर जवाब दें", ko: "말로 답하기", ru: "Ответить голосом", ar: "أجب بالكلام", sv: "Svara muntligt" },
  ctl_done: { es: "He terminado", en: "I'm done", fr: "J'ai terminé", pt: "Terminei", de: "Ich bin fertig", it: "Ho finito", zh: "我说完了", ja: "話し終わりました", hi: "मैंने बोल लिया", ko: "다 말했어요", ru: "Я закончил", ar: "انتهيت", sv: "Jag är klar" },
  ctl_listening: {
    es: "Te escucho. Habla con calma; cuando termines, pulsa «He terminado».",
    en: "I'm listening. Speak calmly; when you finish, press \"I'm done\".",
    fr: "Je vous écoute. Parlez calmement ; quand vous avez fini, appuyez sur « J'ai terminé ».",
    pt: "Estou a ouvir. Fale com calma; quando terminar, carregue em «Terminei».",
    de: "Ich höre zu. Sprich in Ruhe; wenn du fertig bist, tippe auf „Ich bin fertig“.",
    it: "Ti ascolto. Parla con calma; quando hai finito, premi «Ho finito».",
    zh: "我在听。慢慢说，说完后请点“我说完了”。",
    ja: "お聞きしています。落ち着いて話してください。話し終わったら「話し終わりました」を押してください。",
    hi: "मैं सुन रहा हूँ। आराम से बोलिए; बोल लेने पर «मैंने बोल लिया» दबाइए।",
    ko: "듣고 있어요. 천천히 말씀하시고, 끝나면 「다 말했어요」를 눌러 주세요.",
    ru: "Я слушаю. Говорите спокойно; когда закончите, нажмите «Я закончил».",
    ar: "أنا أستمع. تحدّث بهدوء، وعندما تنتهي اضغط «انتهيت».",
    sv: "Jag lyssnar. Prata i lugn och ro; när du är klar trycker du på ”Jag är klar”.",
  },
  ctl_next: { es: "Siguiente", en: "Next", fr: "Suivant", pt: "Seguinte", de: "Weiter", it: "Avanti", zh: "下一步", ja: "次へ", hi: "आगे", ko: "다음", ru: "Далее", ar: "التالي", sv: "Nästa" },
  ctl_skip: { es: "Prefiero no contestar", en: "I'd rather not answer", fr: "Je préfère ne pas répondre", pt: "Prefiro não responder", de: "Möchte ich nicht beantworten", it: "Preferisco non rispondere", zh: "我不想回答", ja: "回答しない", hi: "जवाब नहीं देना चाहता/चाहती", ko: "답하지 않을래요", ru: "Не хочу отвечать", ar: "أفضّل عدم الإجابة", sv: "Vill hellre inte svara" },
  ctl_back: { es: "Atrás", en: "Back", fr: "Retour", pt: "Voltar", de: "Zurück", it: "Indietro", zh: "返回", ja: "戻る", hi: "पीछे", ko: "이전", ru: "Назад", ar: "رجوع", sv: "Tillbaka" },
  placeholder: { es: "Escribe aquí tu respuesta…", en: "Type your answer here…", fr: "Écrivez votre réponse ici…", pt: "Escreva aqui a sua resposta…", de: "Schreib hier deine Antwort …", it: "Scrivi qui la tua risposta…", zh: "在这里输入你的回答……", ja: "ここに回答を入力してください…", hi: "अपना जवाब यहाँ लिखें…", ko: "여기에 답을 입력하세요…", ru: "Напишите ответ здесь…", ar: "اكتب إجابتك هنا…", sv: "Skriv ditt svar här …" },
  step_interview: { es: "Entrevista", en: "Interview", fr: "Entretien", pt: "Entrevista", de: "Gespräch", it: "Colloquio", zh: "面谈", ja: "面談", hi: "साक्षात्कार", ko: "인터뷰", ru: "Беседа", ar: "المقابلة", sv: "Samtal" },
  step_summary: { es: "Resumen", en: "Summary", fr: "Résumé", pt: "Resumo", de: "Zusammenfassung", it: "Riepilogo", zh: "总结", ja: "まとめ", hi: "सारांश", ko: "요약", ru: "Итог", ar: "الملخص", sv: "Sammanfattning" },
  step_plan: { es: "Tu plan", en: "Your plan", fr: "Votre plan", pt: "O seu plano", de: "Dein Plan", it: "Il tuo piano", zh: "你的计划", ja: "あなたのプラン", hi: "आपकी योजना", ko: "나의 플랜", ru: "Ваш план", ar: "خطتك", sv: "Din plan" },
  progress: { es: "Pregunta {n} de {total}", en: "Question {n} of {total}", fr: "Question {n} sur {total}", pt: "Pergunta {n} de {total}", de: "Frage {n} von {total}", it: "Domanda {n} di {total}", zh: "第 {n} 题，共 {total} 题", ja: "質問 {n} / {total}", hi: "सवाल {n} / {total}", ko: "질문 {n} / {total}", ru: "Вопрос {n} из {total}", ar: "السؤال {n} من {total}", sv: "Fråga {n} av {total}" },
  plan_title: { es: "Tu plan recomendado", en: "Your recommended plan", fr: "Votre plan recommandé", pt: "O seu plano recomendado", de: "Dein empfohlener Plan", it: "Il tuo piano consigliato", zh: "为你推荐的计划", ja: "おすすめプラン", hi: "आपके लिए सुझाई गई योजना", ko: "추천 플랜", ru: "Рекомендованный план", ar: "خطتك المقترحة", sv: "Din rekommenderade plan" },
  plan_course: { es: "Curso recomendado", en: "Recommended course", fr: "Cours recommandé", pt: "Curso recomendado", de: "Empfohlener Kurs", it: "Corso consigliato", zh: "推荐课程", ja: "おすすめコース", hi: "सुझाया गया कोर्स", ko: "추천 과정", ru: "Рекомендуемый курс", ar: "الدورة المقترحة", sv: "Rekommenderad kurs" },
  plan_book: { es: "Ver precio y reservar", en: "See price and book", fr: "Voir le prix et réserver", pt: "Ver preço e reservar", de: "Preis ansehen und buchen", it: "Vedi prezzo e prenota", zh: "查看价格并预订", ja: "料金を見て予約する", hi: "क़ीमत देखें और बुक करें", ko: "가격 보고 예약하기", ru: "Цена и бронирование", ar: "عرض السعر والحجز", sv: "Se pris och boka" },
  plan_test: { es: "Hacer el test de nivel", en: "Take the level test", fr: "Passer le test de niveau", pt: "Fazer o teste de nível", de: "Einstufungstest machen", it: "Fai il test di livello", zh: "参加水平测试", ja: "レベルテストを受ける", hi: "लेवल टेस्ट दें", ko: "레벨 테스트 보기", ru: "Пройти тест уровня", ar: "أجرِ اختبار المستوى", sv: "Gör nivåtestet" },
  plan_person: { es: "Hablar con una persona del equipo", en: "Talk to someone from our team", fr: "Parler à une personne de l'équipe", pt: "Falar com alguém da equipa", de: "Mit jemandem aus dem Team sprechen", it: "Parla con una persona del team", zh: "联系我们的工作人员", ja: "スタッフと話す", hi: "हमारी टीम से बात करें", ko: "담당자와 상담하기", ru: "Поговорить с сотрудником", ar: "تحدّث مع أحد أعضاء الفريق", sv: "Prata med någon i teamet" },
  plan_no_test: {
    es: "Todavía no has hecho el test de nivel. Hazlo para afinar el plan: dura unos 15 minutos.",
    en: "You haven't taken the level test yet. Take it to fine-tune your plan: it takes about 15 minutes.",
    fr: "Vous n'avez pas encore passé le test de niveau. Faites-le pour affiner votre plan : il dure environ 15 minutes.",
    pt: "Ainda não fez o teste de nível. Faça-o para afinar o plano: demora cerca de 15 minutos.",
    de: "Du hast den Einstufungstest noch nicht gemacht. Mach ihn, um den Plan genauer zu machen: Er dauert etwa 15 Minuten.",
    it: "Non hai ancora fatto il test di livello. Fallo per perfezionare il piano: dura circa 15 minuti.",
    zh: "你还没有参加水平测试。完成测试可以让计划更准确，大约需要 15 分钟。",
    ja: "まだレベルテストを受けていません。プランをより正確にするために受けてみてください。所要時間は約15分です。",
    hi: "आपने अभी लेवल टेस्ट नहीं दिया है। योजना को और सटीक बनाने के लिए इसे दें: लगभग 15 मिनट लगते हैं।",
    ko: "아직 레벨 테스트를 보지 않으셨어요. 플랜을 더 정확하게 하려면 테스트를 보세요. 약 15분 걸립니다.",
    ru: "Вы ещё не прошли тест уровня. Пройдите его, чтобы уточнить план: это около 15 минут.",
    ar: "لم تُجرِ اختبار المستوى بعد. أجرِه لتدقيق الخطة: يستغرق حوالي 15 دقيقة.",
    sv: "Du har inte gjort nivåtestet än. Gör det för att finjustera planen: det tar cirka 15 minuter.",
  },
  plan_restart: { es: "Repetir la entrevista", en: "Repeat the interview", fr: "Refaire l'entretien", pt: "Repetir a entrevista", de: "Gespräch wiederholen", it: "Ripeti il colloquio", zh: "重新面谈", ja: "面談をやり直す", hi: "साक्षात्कार दोबारा करें", ko: "인터뷰 다시 하기", ru: "Пройти заново", ar: "أعد المقابلة", sv: "Gör om samtalet" },
  plan_practice: {
    es: "¿Quieres practicar? Haz la misma entrevista en español, despacio.",
    en: "Want to practise? Do the same interview in Spanish, slowly.",
    fr: "Envie de pratiquer ? Refaites le même entretien en espagnol, lentement.",
    pt: "Quer praticar? Faça a mesma entrevista em espanhol, devagar.",
    de: "Lust zu üben? Mach dasselbe Gespräch langsam auf Spanisch.",
    it: "Vuoi fare pratica? Rifai lo stesso colloquio in spagnolo, lentamente.",
    zh: "想练习吗？用西班牙语慢慢再做一次同样的面谈。",
    ja: "練習してみませんか？同じ面談をスペイン語でゆっくり行えます。",
    hi: "अभ्यास करना चाहेंगे? यही साक्षात्कार धीरे-धीरे स्पेनिश में करें।",
    ko: "연습해 보시겠어요? 같은 인터뷰를 스페인어로 천천히 해 보세요.",
    ru: "Хотите попрактиковаться? Пройдите ту же беседу на испанском, медленно.",
    ar: "هل تريد التدرّب؟ أعد المقابلة نفسها بالإسبانية ببطء.",
    sv: "Vill du öva? Gör samma samtal på spanska, i lugnt tempo.",
  },
  practice_btn: { es: "Practicar en español", en: "Practise in Spanish", fr: "Pratiquer en espagnol", pt: "Praticar em espanhol", de: "Auf Spanisch üben", it: "Pratica in spagnolo", zh: "用西班牙语练习", ja: "スペイン語で練習", hi: "स्पेनिश में अभ्यास करें", ko: "스페인어로 연습하기", ru: "Практика на испанском", ar: "تدرّب بالإسبانية", sv: "Öva på spanska" },

  // ---------- Diagnóstico profesional (MAP Habilidades) ----------
  dp_title: { es: "Diagnóstico profesional (opcional)", en: "Professional check (optional)", fr: "Diagnostic professionnel (facultatif)", pt: "Diagnóstico profissional (opcional)", de: "Berufliche Analyse (optional)", it: "Diagnosi professionale (facoltativa)", zh: "职业诊断（可选）", ja: "職業診断（任意）", hi: "पेशेवर जाँच (वैकल्पिक)", ko: "직무 진단 (선택)", ru: "Профессиональная диагностика (по желанию)", ar: "تشخيص مهني (اختياري)", sv: "Yrkesanalys (valfritt)" },
  dp_lead: {
    es: "Si quieres trabajar en España, sube tu CV. Te diremos qué habilidades ya tienes para ese trabajo y cuáles te conviene reforzar.",
    en: "If you want to work in Spain, upload your CV. We'll tell you which skills you already have for that job and which ones to strengthen.",
    fr: "Si vous voulez travailler en Espagne, téléversez votre CV. Nous vous dirons quelles compétences vous avez déjà pour ce métier et lesquelles renforcer.",
    pt: "Se quer trabalhar em Espanha, carregue o seu CV. Dizemos-lhe que competências já tem para esse trabalho e quais deve reforçar.",
    de: "Wenn du in Spanien arbeiten möchtest, lade deinen Lebenslauf hoch. Wir zeigen dir, welche Kompetenzen du für den Beruf schon hast und welche du stärken solltest.",
    it: "Se vuoi lavorare in Spagna, carica il tuo CV. Ti diremo quali competenze hai già per quel lavoro e quali conviene rafforzare.",
    zh: "如果你想在西班牙工作，可以上传简历。我们会告诉你这份工作需要的技能中哪些你已经具备，哪些需要加强。",
    ja: "スペインで働きたい場合は履歴書をアップロードしてください。その仕事に必要なスキルのうち、すでに持っているものと強化すべきものをお伝えします。",
    hi: "अगर आप स्पेन में काम करना चाहते हैं, तो अपना CV अपलोड करें। हम बताएँगे कि उस काम के लिए कौन-से कौशल आपके पास हैं और किन्हें मज़बूत करना चाहिए।",
    ko: "스페인에서 일하고 싶다면 이력서를 올려 주세요. 그 직무에 필요한 역량 중 이미 갖춘 것과 보완할 것을 알려 드립니다.",
    ru: "Если хотите работать в Испании, загрузите резюме. Мы покажем, какие навыки для этой работы у вас уже есть, а какие стоит усилить.",
    ar: "إذا كنت تريد العمل في إسبانيا، ارفع سيرتك الذاتية. سنخبرك بالمهارات التي تملكها لهذا العمل وبتلك التي يُستحسن تقويتها.",
    sv: "Om du vill arbeta i Spanien kan du ladda upp ditt cv. Vi visar vilka kompetenser du redan har för jobbet och vilka du bör stärka.",
  },
  dp_occ: { es: "¿En qué te gustaría trabajar?", en: "What would you like to work as?", fr: "Quel métier aimeriez-vous exercer ?", pt: "Em que gostaria de trabalhar?", de: "Als was möchtest du arbeiten?", it: "Che lavoro ti piacerebbe fare?", zh: "你想从事什么工作？", ja: "どんな仕事をしたいですか？", hi: "आप क्या काम करना चाहेंगे?", ko: "어떤 일을 하고 싶으신가요?", ru: "Кем вы хотели бы работать?", ar: "ما العمل الذي تودّ القيام به؟", sv: "Vad skulle du vilja arbeta som?" },
  dp_cv: { es: "Tu CV (PDF, Word o texto; máximo 5 MB)", en: "Your CV (PDF, Word or text; max. 5 MB)", fr: "Votre CV (PDF, Word ou texte ; 5 Mo max.)", pt: "O seu CV (PDF, Word ou texto; máx. 5 MB)", de: "Dein Lebenslauf (PDF, Word oder Text; max. 5 MB)", it: "Il tuo CV (PDF, Word o testo; max 5 MB)", zh: "你的简历（PDF、Word 或文本，最大 5 MB）", ja: "履歴書（PDF・Word・テキスト、最大5MB）", hi: "आपका CV (PDF, Word या टेक्स्ट; अधिकतम 5 MB)", ko: "이력서 (PDF, Word 또는 텍스트, 최대 5MB)", ru: "Резюме (PDF, Word или текст; до 5 МБ)", ar: "سيرتك الذاتية (PDF أو Word أو نص؛ 5 ميغابايت كحدّ أقصى)", sv: "Ditt cv (PDF, Word eller text; max 5 MB)" },
  dp_email: { es: "Tu email", en: "Your email", fr: "Votre e-mail", pt: "O seu email", de: "Deine E-Mail", it: "La tua email", zh: "你的邮箱", ja: "メールアドレス", hi: "आपका ईमेल", ko: "이메일", ru: "Ваш e-mail", ar: "بريدك الإلكتروني", sv: "Din e-post" },
  dp_consent: {
    es: "Acepto que mi CV se envíe a MindColab, proveedor de Carlos V Education, solo para analizar mis habilidades profesionales. Puedo borrarlo cuando quiera.",
    en: "I agree that my CV is sent to MindColab, a provider of Carlos V Education, only to analyse my professional skills. I can delete it at any time.",
    fr: "J'accepte que mon CV soit envoyé à MindColab, prestataire de Carlos V Education, uniquement pour analyser mes compétences professionnelles. Je peux le supprimer à tout moment.",
    pt: "Aceito que o meu CV seja enviado à MindColab, fornecedor da Carlos V Education, apenas para analisar as minhas competências profissionais. Posso apagá-lo quando quiser.",
    de: "Ich bin einverstanden, dass mein Lebenslauf an MindColab, einen Dienstleister von Carlos V Education, gesendet wird – nur zur Analyse meiner beruflichen Kompetenzen. Ich kann ihn jederzeit löschen.",
    it: "Accetto che il mio CV venga inviato a MindColab, fornitore di Carlos V Education, solo per analizzare le mie competenze professionali. Posso cancellarlo quando voglio.",
    zh: "我同意将简历发送给 Carlos V Education 的服务商 MindColab，仅用于分析我的职业技能。我可以随时删除。",
    ja: "履歴書を Carlos V Education の委託先である MindColab に送信し、職業スキルの分析のみに使用することに同意します。いつでも削除できます。",
    hi: "मैं सहमत हूँ कि मेरा CV केवल मेरे पेशेवर कौशल के विश्लेषण के लिए Carlos V Education के सेवा-प्रदाता MindColab को भेजा जाए। मैं इसे कभी भी हटा सकता/सकती हूँ।",
    ko: "제 이력서를 Carlos V Education의 위탁업체인 MindColab에 보내 직무 역량 분석에만 사용하는 데 동의합니다. 언제든지 삭제할 수 있습니다.",
    ru: "Я согласен(на), что моё резюме будет передано MindColab, подрядчику Carlos V Education, только для анализа профессиональных навыков. Я могу удалить его в любой момент.",
    ar: "أوافق على إرسال سيرتي الذاتية إلى MindColab، مزوّد خدمات Carlos V Education، لتحليل مهاراتي المهنية فقط. يمكنني حذفها في أي وقت.",
    sv: "Jag godkänner att mitt cv skickas till MindColab, en leverantör till Carlos V Education, enbart för att analysera mina yrkeskompetenser. Jag kan radera det när som helst.",
  },
  dp_send: { es: "Analizar mi CV", en: "Analyse my CV", fr: "Analyser mon CV", pt: "Analisar o meu CV", de: "Lebenslauf analysieren", it: "Analizza il mio CV", zh: "分析我的简历", ja: "履歴書を分析する", hi: "मेरा CV जाँचें", ko: "이력서 분석하기", ru: "Проанализировать резюме", ar: "حلّل سيرتي الذاتية", sv: "Analysera mitt cv" },
  dp_wait: {
    es: "Estamos analizando tu CV. Tarda unos minutos: puedes seguir mirando tu plan.",
    en: "We're analysing your CV. It takes a few minutes: feel free to keep looking at your plan.",
    fr: "Nous analysons votre CV. Cela prend quelques minutes : vous pouvez continuer à consulter votre plan.",
    pt: "Estamos a analisar o seu CV. Demora alguns minutos: pode continuar a ver o seu plano.",
    de: "Wir analysieren deinen Lebenslauf. Das dauert ein paar Minuten – du kannst dir solange deinen Plan ansehen.",
    it: "Stiamo analizzando il tuo CV. Ci vuole qualche minuto: puoi continuare a guardare il tuo piano.",
    zh: "正在分析你的简历，需要几分钟。你可以继续查看你的计划。",
    ja: "履歴書を分析しています。数分かかりますので、その間プランをご覧ください。",
    hi: "हम आपका CV जाँच रहे हैं। इसमें कुछ मिनट लगते हैं, तब तक आप अपनी योजना देख सकते हैं।",
    ko: "이력서를 분석하고 있어요. 몇 분 걸리니 그동안 플랜을 살펴보세요.",
    ru: "Анализируем резюме. Это займёт несколько минут — пока можете посмотреть свой план.",
    ar: "نحلّل سيرتك الذاتية. يستغرق ذلك بضع دقائق، ويمكنك متابعة الاطلاع على خطتك.",
    sv: "Vi analyserar ditt cv. Det tar några minuter – du kan titta på din plan så länge.",
  },
  dp_cover: { es: "Según tu CV, encajas con el {pct} % de las habilidades que pide «{occ}» (estimación).", en: "Based on your CV, you match {pct}% of the skills required for “{occ}” (estimate).", fr: "D'après votre CV, vous correspondez à {pct} % des compétences demandées pour « {occ} » (estimation).", pt: "Segundo o seu CV, corresponde a {pct} % das competências pedidas para «{occ}» (estimativa).", de: "Laut deinem Lebenslauf erfüllst du {pct} % der Kompetenzen für „{occ}“ (Schätzung).", it: "In base al tuo CV, corrispondi al {pct}% delle competenze richieste per «{occ}» (stima).", zh: "根据你的简历，你符合“{occ}”所需技能的 {pct}%（估算）。", ja: "履歴書から見ると、「{occ}」に必要なスキルの {pct}% に当てはまります（推定）。", hi: "आपके CV के अनुसार, आप «{occ}» के लिए ज़रूरी कौशलों में से {pct}% से मेल खाते हैं (अनुमान)।", ko: "이력서 기준으로 「{occ}」에 필요한 역량의 {pct}%에 해당합니다 (추정).", ru: "По вашему резюме вы соответствуете {pct}% навыков, нужных для «{occ}» (оценка).", ar: "بحسب سيرتك الذاتية، تتوافق مع {pct}٪ من المهارات المطلوبة لوظيفة «{occ}» (تقدير).", sv: "Enligt ditt cv matchar du {pct} % av kompetenserna som krävs för ”{occ}” (uppskattning)." },
  dp_have: { es: "Lo que ya tienes", en: "What you already have", fr: "Ce que vous avez déjà", pt: "O que já tem", de: "Was du schon mitbringst", it: "Cosa hai già", zh: "你已具备的", ja: "すでに持っているスキル", hi: "जो आपके पास पहले से है", ko: "이미 갖춘 역량", ru: "Что у вас уже есть", ar: "ما تملكه بالفعل", sv: "Det du redan har" },
  dp_missing: { es: "Lo que te conviene reforzar", en: "What to strengthen", fr: "Ce qu'il vaut mieux renforcer", pt: "O que deve reforçar", de: "Was du stärken solltest", it: "Cosa conviene rafforzare", zh: "建议加强的", ja: "強化するとよいスキル", hi: "जिसे मज़बूत करना चाहिए", ko: "보완하면 좋은 역량", ru: "Что стоит усилить", ar: "ما يُستحسن تقويته", sv: "Det du bör stärka" },
  dp_es_note: { es: "Las habilidades aparecen en español, como en el marco europeo ESCO.", en: "Skills are shown in Spanish, as in the European ESCO framework.", fr: "Les compétences sont en espagnol, comme dans le référentiel européen ESCO.", pt: "As competências aparecem em espanhol, como no quadro europeu ESCO.", de: "Die Kompetenzen stehen auf Spanisch, wie im europäischen ESCO-Rahmen.", it: "Le competenze sono in spagnolo, come nel quadro europeo ESCO.", zh: "技能名称为西班牙语，与欧洲 ESCO 框架一致。", ja: "スキル名は欧州の ESCO 枠組みに合わせてスペイン語で表示されます。", hi: "कौशल स्पेनिश में दिखाए जाते हैं, जैसे यूरोपीय ESCO ढाँचे में।", ko: "역량은 유럽 ESCO 체계에 따라 스페인어로 표시됩니다.", ru: "Навыки указаны на испанском, как в европейском классификаторе ESCO.", ar: "تظهر المهارات بالإسبانية كما في الإطار الأوروبي ESCO.", sv: "Kompetenserna visas på spanska, som i det europeiska ramverket ESCO." },
  dp_delete: { es: "Borrar mi CV y el diagnóstico", en: "Delete my CV and the result", fr: "Supprimer mon CV et le diagnostic", pt: "Apagar o meu CV e o diagnóstico", de: "Lebenslauf und Ergebnis löschen", it: "Cancella il mio CV e la diagnosi", zh: "删除我的简历和诊断结果", ja: "履歴書と診断結果を削除する", hi: "मेरा CV और परिणाम हटाएँ", ko: "이력서와 진단 결과 삭제", ru: "Удалить резюме и результат", ar: "احذف سيرتي الذاتية والنتيجة", sv: "Radera mitt cv och resultatet" },
  dp_deleted: { es: "Borrado.", en: "Deleted.", fr: "Supprimé.", pt: "Apagado.", de: "Gelöscht.", it: "Cancellato.", zh: "已删除。", ja: "削除しました。", hi: "हटा दिया गया।", ko: "삭제했습니다.", ru: "Удалено.", ar: "تم الحذف.", sv: "Raderat." },
  dp_deleted_pending: {
    es: "Lo hemos borrado de nuestra base. En nuestro proveedor (MindColab) queda pendiente de eliminar: lo pedimos nosotros.",
    en: "We've deleted it from our database. Deletion at our provider (MindColab) is pending: we'll request it.",
    fr: "Nous l'avons supprimé de notre base. La suppression chez notre prestataire (MindColab) est en attente : nous la demandons.",
    pt: "Apagámo-lo da nossa base. A eliminação no nosso fornecedor (MindColab) está pendente: somos nós que a pedimos.",
    de: "Wir haben es aus unserer Datenbank gelöscht. Die Löschung bei unserem Dienstleister (MindColab) steht noch aus – wir beantragen sie.",
    it: "Lo abbiamo cancellato dal nostro database. La cancellazione presso il nostro fornitore (MindColab) è in sospeso: la chiediamo noi.",
    zh: "我们已从数据库中删除。服务商（MindColab）处的删除尚待完成，由我们负责申请。",
    ja: "当社のデータベースからは削除しました。委託先（MindColab）での削除は手続き中で、当社から依頼します。",
    hi: "हमने इसे अपने डेटाबेस से हटा दिया है। हमारे सेवा-प्रदाता (MindColab) के यहाँ हटाना बाकी है: इसका अनुरोध हम करेंगे।",
    ko: "저희 데이터베이스에서는 삭제했습니다. 위탁업체(MindColab)에서의 삭제는 대기 중이며 저희가 요청합니다.",
    ru: "Мы удалили данные из нашей базы. Удаление у нашего подрядчика (MindColab) ещё не выполнено: мы его запросим.",
    ar: "حذفناه من قاعدة بياناتنا. الحذف لدى مزوّدنا (MindColab) قيد الانتظار، ونحن من سيطلبه.",
    sv: "Vi har raderat det ur vår databas. Raderingen hos vår leverantör (MindColab) återstår – vi begär den.",
  },
  dp_error: { es: "No hemos podido analizar el CV. Inténtalo más tarde o habla con el equipo.", en: "We couldn't analyse the CV. Try again later or talk to our team.", fr: "Nous n'avons pas pu analyser le CV. Réessayez plus tard ou contactez l'équipe.", pt: "Não conseguimos analisar o CV. Tente mais tarde ou fale com a equipa.", de: "Wir konnten den Lebenslauf nicht analysieren. Versuch es später noch einmal oder sprich mit dem Team.", it: "Non siamo riusciti ad analizzare il CV. Riprova più tardi o parla con il team.", zh: "无法分析简历。请稍后再试，或联系我们的工作人员。", ja: "履歴書を分析できませんでした。後でもう一度お試しいただくか、スタッフにご相談ください。", hi: "हम CV की जाँच नहीं कर पाए। बाद में फिर कोशिश करें या टीम से बात करें।", ko: "이력서를 분석하지 못했어요. 나중에 다시 시도하거나 담당자와 상담해 주세요.", ru: "Не удалось проанализировать резюме. Попробуйте позже или свяжитесь с нами.", ar: "لم نتمكن من تحليل السيرة الذاتية. حاول لاحقًا أو تحدّث مع الفريق.", sv: "Vi kunde inte analysera cv:t. Försök igen senare eller prata med teamet." },
  dp_limit: { es: "Hoy ya has hecho varios diagnósticos. Vuelve mañana o habla con el equipo.", en: "You've already done several checks today. Come back tomorrow or talk to our team.", fr: "Vous avez déjà fait plusieurs diagnostics aujourd'hui. Revenez demain ou contactez l'équipe.", pt: "Hoje já fez vários diagnósticos. Volte amanhã ou fale com a equipa.", de: "Du hast heute schon mehrere Analysen gemacht. Komm morgen wieder oder sprich mit dem Team.", it: "Oggi hai già fatto diverse diagnosi. Torna domani o parla con il team.", zh: "你今天已经做过多次诊断。请明天再来，或联系我们的工作人员。", ja: "本日はすでに何度か診断を行っています。明日またお試しいただくか、スタッフにご相談ください。", hi: "आज आप कई बार जाँच कर चुके हैं। कल फिर आएँ या टीम से बात करें।", ko: "오늘은 이미 여러 번 진단하셨어요. 내일 다시 오시거나 담당자와 상담해 주세요.", ru: "Сегодня вы уже несколько раз проходили диагностику. Возвращайтесь завтра или свяжитесь с нами.", ar: "أجريت عدة تشخيصات اليوم. عُد غدًا أو تحدّث مع الفريق.", sv: "Du har redan gjort flera analyser i dag. Kom tillbaka i morgon eller prata med teamet." },
  dp_failed: { es: "El análisis no ha salido bien. Prueba con el CV en PDF o Word.", en: "The analysis didn't work. Try your CV as a PDF or Word file.", fr: "L'analyse n'a pas abouti. Essayez avec votre CV en PDF ou Word.", pt: "A análise não correu bem. Experimente o CV em PDF ou Word.", de: "Die Analyse hat nicht geklappt. Versuch es mit dem Lebenslauf als PDF oder Word.", it: "L'analisi non è riuscita. Prova con il CV in PDF o Word.", zh: "分析没有成功。请尝试上传 PDF 或 Word 格式的简历。", ja: "分析がうまくいきませんでした。PDFまたはWord形式の履歴書でお試しください。", hi: "जाँच ठीक से नहीं हुई। अपना CV PDF या Word में आज़माएँ।", ko: "분석이 제대로 되지 않았어요. PDF나 Word 형식으로 다시 올려 주세요.", ru: "Анализ не удался. Попробуйте загрузить резюме в PDF или Word.", ar: "لم ينجح التحليل. جرّب السيرة الذاتية بصيغة PDF أو Word.", sv: "Analysen gick inte bra. Prova med ditt cv som PDF eller Word." },
};

/** Claves del guion: la voz de Cristina (lib/vozPermitidos.ts) solo locuta las de la entrevista. */
export const CLAVES_ENTREVISTA = Object.keys(T);

/** Texto del guion en el idioma pedido (cae a inglés y luego a español). */
export function et(lang: string, key: string, vars?: Record<string, string | number>): string {
  const e = T[key];
  let s = e ? (e as Record<string, string>)[lang] ?? e.en ?? e.es : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
