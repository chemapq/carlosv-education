// ============================================================
// Orientación dinámica — Carlos V Education
// Heurística que convierte objetivo + texto libre en una ruta
// formativa concreta (idioma → acreditación → sector → trámites
// → empleo). Traducido a 11 idiomas. Pensado para enchufar Claude
// API en producción (/api/orientacion): la heurística es el fallback.
// ============================================================

import { Cefr } from "./questions";

export type GoalTag = "work" | "study" | "visa" | "tourism" | "business";

type ML = { es: string; en: string; ar: string; zh: string; sv: string; fr: string; pt: string; de: string; it: string; ru: string; ja: string; hi: string; ko: string };
const pick = (lang: string, m: ML): string => (m as Record<string, string>)[lang] ?? m.es;

export type Sector = {
  key: string;
  label: ML;
  keywords: string[];
  regulated: boolean;
  targetLevel: Cefr;
  demand: "alta" | "media";
};

export const SECTORS: Sector[] = [
  { key: "health", label: { es: "Sanidad y cuidados", en: "Healthcare", ar: "الصحة والرعاية", zh: "医疗与护理", sv: "Vård och omsorg", fr: "Santé et soins", pt: "Saúde e cuidados", de: "Gesundheit und Pflege", it: "Sanità e assistenza", ru: "Здравоохранение и уход", ja: "医療・介護", hi: "स्वास्थ्य और देखभाल", ko: "의료·돌봄" }, keywords: ["enferm", "médic", "medic", "doctor", "sanitari", "fisio", "farmac", "salud", "nurse", "geriat", "cuidador", "dependencia"], regulated: true, targetLevel: "B2", demand: "alta" },
  { key: "hospitality", label: { es: "Hostelería y turismo", en: "Hospitality & tourism", ar: "الضيافة والسياحة", zh: "酒店与旅游", sv: "Hotell och turism", fr: "Hôtellerie et tourisme", pt: "Hotelaria e turismo", de: "Gastgewerbe und Tourismus", it: "Ospitalità e turismo", ru: "Гостеприимство и туризм", ja: "ホスピタリティ・観光", hi: "आतिथ्य और पर्यटन", ko: "호스피탈리티·관광" }, keywords: ["cocin", "chef", "camarer", "hotel", "restaurant", "hosteler", "turism", "barista", "recepcion", "waiter", "waitress", "hospitality", "cook", "serveu", "cuisin", "camerier", "kellner", "koch"], regulated: false, targetLevel: "B1", demand: "alta" },
  { key: "tech", label: { es: "Tecnología y datos", en: "Technology & data", ar: "التكنولوجيا والبيانات", zh: "科技与数据", sv: "Teknik och data", fr: "Technologie et données", pt: "Tecnologia e dados", de: "Technologie und Daten", it: "Tecnologia e dati", ru: "Технологии и данные", ja: "テクノロジー・データ", hi: "तकनीक और डेटा", ko: "기술·데이터" }, keywords: ["program", "software", "desarroll", "developer", "inform", "datos", "data", "ciber", "it ", "tecnolog", "diseñ web"], regulated: false, targetLevel: "B1", demand: "alta" },
  { key: "trades", label: { es: "Oficios e industria", en: "Trades & industry", ar: "الحرف والصناعة", zh: "技工与工业", sv: "Hantverk och industri", fr: "Métiers et industrie", pt: "Ofícios e indústria", de: "Handwerk und Industrie", it: "Mestieri e industria", ru: "Ремёсла и промышленность", ja: "技能職・産業", hi: "शिल्प और उद्योग", ko: "기능직·산업" }, keywords: ["electric", "fontan", "soldad", "mecán", "obra", "construc", "logíst", "almacén", "carretill", "transport"], regulated: false, targetLevel: "B1", demand: "alta" },
  { key: "education", label: { es: "Educación", en: "Education", ar: "التعليم", zh: "教育", sv: "Utbildning", fr: "Éducation", pt: "Educação", de: "Bildung", it: "Istruzione", ru: "Образование", ja: "教育", hi: "शिक्षा", ko: "교육" }, keywords: ["profesor", "maestr", "docent", "enseñ", "teacher", "educación"], regulated: true, targetLevel: "C1", demand: "media" },
  { key: "business", label: { es: "Negocios y administración", en: "Business & admin", ar: "الأعمال والإدارة", zh: "商业与行政", sv: "Affärer och administration", fr: "Affaires et administration", pt: "Negócios e administração", de: "Wirtschaft und Verwaltung", it: "Affari e amministrazione", ru: "Бизнес и администрирование", ja: "ビジネス・管理", hi: "व्यापार और प्रशासन", ko: "비즈니스·행정" }, keywords: ["empresa", "negocio", "emprend", "marketing", "ventas", "comercio", "administr", "finanz", "contab", "business"], regulated: false, targetLevel: "B2", demand: "media" },
  { key: "academic", label: { es: "Acceso académico", en: "Academic access", ar: "الالتحاق الأكاديمي", zh: "学术入学", sv: "Akademiskt tillträde", fr: "Accès académique", pt: "Acesso académico", de: "Akademischer Zugang", it: "Accesso accademico", ru: "Доступ к учёбе", ja: "学術進学", hi: "शैक्षणिक प्रवेश", ko: "학술 진학" }, keywords: ["universidad", "máster", "master", "grado", "doctor", "estudi", "beca", "investig"], regulated: false, targetLevel: "B2", demand: "media" },
];

export type RouteStep = { icon: string; title: string; desc: string; tag: string };
export type Route = { headline: string; sectorLabel: string; steps: RouteStep[]; note: string };

const TAG = {
  foundation: { es: "Cimiento", en: "Foundation", ar: "الأساس", zh: "基础", sv: "Grund", fr: "Base", pt: "Base", de: "Grundlage", it: "Base", ru: "Основа", ja: "土台", hi: "नींव", ko: "기초" },
  paperwork: { es: "Trámite", en: "Paperwork", ar: "إجراءات", zh: "手续", sv: "Formaliteter", fr: "Démarche", pt: "Trâmite", de: "Formalität", it: "Pratica", ru: "Документы", ja: "手続き", hi: "प्रक्रिया", ko: "수속" },
  accreditation: { es: "Acreditación", en: "Accreditation", ar: "اعتماد", zh: "认证", sv: "Ackreditering", fr: "Certification", pt: "Acreditação", de: "Akkreditierung", it: "Accreditamento", ru: "Аккредитация", ja: "認定", hi: "मान्यता", ko: "인증" },
  academic: { es: "Académico", en: "Academic", ar: "أكاديمي", zh: "学术", sv: "Akademiskt", fr: "Académique", pt: "Académico", de: "Akademisch", it: "Accademico", ru: "Учёба", ja: "学術", hi: "शैक्षणिक", ko: "학술" },
  employability: { es: "Empleabilidad", en: "Employability", ar: "قابلية التوظيف", zh: "就业能力", sv: "Anställbarhet", fr: "Employabilité", pt: "Empregabilidade", de: "Beschäftigungsfähigkeit", it: "Occupabilità", ru: "Трудоустройство", ja: "就業力", hi: "रोज़गार-योग्यता", ko: "취업 역량" },
  guidance: { es: "Orientación", en: "Guidance", ar: "توجيه", zh: "指导", sv: "Vägledning", fr: "Orientation", pt: "Orientação", de: "Beratung", it: "Orientamento", ru: "Консультация", ja: "ガイダンス", hi: "मार्गदर्शन", ko: "가이드" },
  jobs: { es: "Empleo", en: "Jobs", ar: "عمل", zh: "就业", sv: "Jobb", fr: "Emploi", pt: "Emprego", de: "Job", it: "Lavoro", ru: "Работа", ja: "就職", hi: "रोज़गार", ko: "취업" },
  culture: { es: "Cultura", en: "Culture", ar: "ثقافة", zh: "文化", sv: "Kultur", fr: "Culture", pt: "Cultura", de: "Kultur", it: "Cultura", ru: "Культура", ja: "文化", hi: "संस्कृति", ko: "문화" },
} satisfies Record<string, ML>;

function detectSector(text: string): Sector | null {
  const t = text.toLowerCase();
  return SECTORS.find((s) => s.keywords.some((k) => t.includes(k))) ?? null;
}

export function buildRoute(opts: { goals: GoalTag[]; text: string; level?: Cefr; lang: string }): Route {
  const { goals, text, level, lang } = opts;
  const sector = detectSector(text);
  const target = sector?.targetLevel ?? (goals.includes("study") || goals.includes("business") ? "B2" : "B1");
  const sectorLabel = sector
    ? pick(lang, sector.label)
    : pick(lang, { es: "Perfil general", en: "General profile", ar: "ملف عام", zh: "综合概况", sv: "Allmän profil", fr: "Profil général", pt: "Perfil geral", de: "Allgemeines Profil", it: "Profilo generale", ru: "Общий профиль", ja: "一般プロフィール", hi: "सामान्य प्रोफ़ाइल", ko: "일반 프로필" });

  const steps: RouteStep[] = [];

  // 1) Idioma — siempre el cimiento
  steps.push({
    icon: "🗣️",
    title: pick(lang, { es: `Español hasta ${target}`, en: `Spanish up to ${target}`, ar: `الإسبانية حتى ${target}`, zh: `西班牙语至 ${target}`, sv: `Spanska upp till ${target}`, fr: `Espagnol jusqu'au ${target}`, pt: `Espanhol até ${target}`, de: `Spanisch bis ${target}`, it: `Spagnolo fino al ${target}`, ru: `Испанский до ${target}`, ja: `スペイン語を${target}まで`, hi: `${target} तक स्पेनिश`, ko: `${target}까지 스페인어` }),
    desc: level
      ? pick(lang, {
          es: `Partes de un nivel ${level}. Diseñamos un plan intensivo para alcanzar ${target}, el nivel que tu objetivo necesita.`,
          en: `You start at ${level}. We design an intensive plan to reach ${target}, the level your goal requires.`,
          ar: `تبدأ من مستوى ${level}. نصمّم خطة مكثّفة للوصول إلى ${target}، المستوى الذي يتطلبه هدفك.`,
          zh: `你的起点是 ${level}。我们为你制定强化计划，达到目标所需的 ${target} 级别。`,
          sv: `Du börjar på ${level}. Vi utformar en intensiv plan för att nå ${target}, nivån ditt mål kräver.`,
          fr: `Vous partez d'un niveau ${level}. Nous concevons un plan intensif pour atteindre ${target}, le niveau requis par votre objectif.`,
          pt: `Parte de um nível ${level}. Desenhamos um plano intensivo para alcançar ${target}, o nível que o seu objetivo exige.`,
          de: `Sie starten auf Niveau ${level}. Wir erstellen einen Intensivplan, um ${target} zu erreichen — das von Ihrem Ziel geforderte Niveau.`,
          it: `Parti da un livello ${level}. Progettiamo un piano intensivo per raggiungere ${target}, il livello richiesto dal tuo obiettivo.`,
          ru: `Вы начинаете с уровня ${level}. Мы составим интенсивный план, чтобы достичь ${target} — уровня, нужного для вашей цели.`,
          ja: `現在のレベルは${level}。目標に必要な${target}に到達する集中プランを設計します。`, hi: `आपका वर्तमान स्तर ${level} है। आपके लक्ष्य के लिए आवश्यक ${target} तक पहुँचने हेतु हम एक सघन योजना बनाते हैं।`, ko: `현재 레벨은 ${level}입니다. 목표에 필요한 ${target}에 도달하도록 집중 플랜을 설계합니다.`,
        })
      : pick(lang, {
          es: `Cursos por niveles MCER en inmersión en España, presenciales u online, hasta ${target}.`,
          en: `CEFR-level immersion courses in Spain, on-site or online, up to ${target}.`,
          ar: `دورات حسب مستويات الإطار الأوروبي بالانغماس في إسبانيا، حضوريًا أو عبر الإنترنت، حتى ${target}.`,
          zh: `在西班牙的 CEFR 分级沉浸式课程，线下或线上，直到 ${target}。`,
          sv: `CEFR-nivåkurser med språkbad i Spanien, på plats eller online, upp till ${target}.`,
          fr: `Cours par niveaux CECR en immersion en Espagne, en présentiel ou en ligne, jusqu'au ${target}.`,
          pt: `Cursos por níveis QECR em imersão em Espanha, presenciais ou online, até ${target}.`,
          de: `GER-Niveaukurse mit Sprachbad in Spanien, vor Ort oder online, bis ${target}.`,
          it: `Corsi per livelli QCER in immersione in Spagna, in presenza o online, fino al ${target}.`,
          ru: `Курсы по уровням CEFR с погружением в Испании, очно или онлайн, до ${target}.`,
          ja: `スペインでのCEFRレベル別イマージョン講座（対面・オンライン）、${target}まで。`, hi: `स्पेन में CEFR स्तर-वार इमर्शन कोर्स (आमने-सामने या ऑनलाइन), ${target} तक।`, ko: `스페인에서의 CEFR 레벨별 몰입 강좌(대면·온라인), ${target}까지.`,
        }),
    tag: pick(lang, TAG.foundation),
  });

  // 2) Acreditación oficial
  if (goals.includes("visa")) {
    steps.push({
      icon: "📜",
      title: pick(lang, { es: "Acreditación oficial (DELE + CCSE)", en: "Official accreditation (DELE + CCSE)", ar: "اعتماد رسمي (DELE + CCSE)", zh: "官方认证（DELE + CCSE）", sv: "Officiell ackreditering (DELE + CCSE)", fr: "Accréditation officielle (DELE + CCSE)", pt: "Acreditação oficial (DELE + CCSE)", de: "Offizielle Akkreditierung (DELE + CCSE)", it: "Accreditamento ufficiale (DELE + CCSE)", ru: "Официальная аккредитация (DELE + CCSE)", ja: "公式認定（DELE + CCSE）", hi: "आधिकारिक मान्यता (DELE + CCSE)", ko: "공식 인증 (DELE + CCSE)" }),
      desc: pick(lang, {
        es: "Para nacionalidad o residencia: DELE A2+ y la prueba CCSE de conocimientos constitucionales.",
        en: "For nationality or residence: DELE A2+ and the CCSE constitutional-knowledge test.",
        ar: "للجنسية أو الإقامة: شهادة DELE A2+ واختبار CCSE للمعارف الدستورية. مركز امتحانات معتمد من معهد ثربانتس.",
        zh: "用于国籍或居留：DELE A2+ 及 CCSE 宪法常识考试。塞万提斯学院认证的考点。",
        sv: "För medborgarskap eller uppehåll: DELE A2+ och CCSE-provet i konstitutionell kunskap.",
        fr: "Pour la nationalité ou la résidence : DELE A2+ et l'examen CCSE de connaissances constitutionnelles.",
        pt: "Para nacionalidade ou residência: DELE A2+ e o exame CCSE de conhecimentos constitucionais.",
        de: "Für Staatsbürgerschaft oder Aufenthalt: DELE A2+ und die CCSE-Prüfung zu Verfassungskenntnissen.",
        it: "Per la cittadinanza o la residenza: DELE A2+ e l'esame CCSE di conoscenze costituzionali.",
        ru: "Для гражданства или вида на жительство: DELE A2+ и экзамен CCSE по знанию конституции. Экзаменационный центр, аккредитованный Институтом Сервантеса.",
        ja: "国籍・在留向け：DELE A2+ と憲法知識試験CCSE。セルバンテス文化センター認定の試験会場。", hi: "नागरिकता या निवास हेतु: DELE A2+ और संवैधानिक ज्ञान परीक्षा CCSE। इंस्टीट्यूटो सर्वांतेस द्वारा मान्यता प्राप्त परीक्षा केंद्र।", ko: "국적·체류용: DELE A2+ 및 헌법지식 시험 CCSE. 세르반테스 문화원 인증 시험장.",
      }),
      tag: pick(lang, TAG.paperwork),
    });
  } else {
    steps.push({
      icon: "📜",
      title: pick(lang, { es: `Certifícate: DELE / SIELE ${target}`, en: `Get certified: DELE / SIELE ${target}`, ar: `احصل على شهادة: DELE / SIELE ${target}`, zh: `获得证书：DELE / SIELE ${target}`, sv: `Certifiera dig: DELE / SIELE ${target}`, fr: `Certifiez-vous : DELE / SIELE ${target}`, pt: `Certifique-se: DELE / SIELE ${target}`, de: `Zertifizieren Sie sich: DELE / SIELE ${target}`, it: `Certificati: DELE / SIELE ${target}`, ru: `Получите сертификат: DELE / SIELE ${target}`, ja: `資格取得：DELE / SIELE ${target}`, hi: `प्रमाणन प्राप्त करें: DELE / SIELE ${target}`, ko: `자격 취득: DELE / SIELE ${target}` }),
      desc: pick(lang, {
        es: "Preparación y examen oficial. El certificado da validez internacional a tu nivel ante empresas y universidades.",
        en: "Official prep and exam. The certificate gives your level international validity for employers and universities.",
        ar: "تحضير وامتحان رسمي. تمنح الشهادة مستواك اعترافًا دوليًا أمام الشركات والجامعات.",
        zh: "官方备考与考试。证书让你的水平在企业和大学面前获得国际认可。",
        sv: "Officiell förberedelse och prov. Certifikatet ger din nivå internationell giltighet hos arbetsgivare och universitet.",
        fr: "Préparation et examen officiel. Le certificat donne à votre niveau une validité internationale auprès des entreprises et universités.",
        pt: "Preparação e exame oficial. O certificado dá validade internacional ao seu nível perante empresas e universidades.",
        de: "Vorbereitung und offizielle Prüfung. Das Zertifikat verleiht Ihrem Niveau internationale Gültigkeit bei Unternehmen und Universitäten.",
        it: "Preparazione ed esame ufficiale. Il certificato dà validità internazionale al tuo livello presso aziende e università.",
        ru: "Подготовка и официальный экзамен. Сертификат придаёт вашему уровню международную силу для работодателей и вузов.",
        ja: "公式の準備と試験。証明書はあなたのレベルに企業・大学での国際的な通用力を与えます。", hi: "आधिकारिक तैयारी और परीक्षा। प्रमाणपत्र आपके स्तर को कंपनियों और विश्वविद्यालयों के समक्ष अंतरराष्ट्रीय मान्यता देता है।", ko: "공식 준비와 시험. 인증서는 기업과 대학에서 당신의 레벨에 국제적 효력을 부여합니다.",
      }),
      tag: pick(lang, TAG.accreditation),
    });
  }

  // 3) Formación sectorial / académica
  if (goals.includes("study") || sector?.key === "academic") {
    steps.push({
      icon: "🎓",
      title: pick(lang, { es: "Acceso a universidad española", en: "Access to Spanish university", ar: "الالتحاق بالجامعات الإسبانية", zh: "进入西班牙大学", sv: "Tillträde till spanskt universitet", fr: "Accès à l'université espagnole", pt: "Acesso à universidade espanhola", de: "Zugang zur spanischen Universität", it: "Accesso all'università spagnola", ru: "Поступление в испанский вуз", ja: "スペインの大学への進学", hi: "स्पेनिश विश्वविद्यालय में प्रवेश", ko: "스페인 대학 진학" }),
      desc: pick(lang, {
        es: "Español académico, preparación de admisión y homologación de estudios previos para grado, máster o doctorado.",
        en: "Academic Spanish, admission prep and recognition of prior studies for bachelor's, master's or PhD.",
        ar: "إسبانية أكاديمية، وتحضير للقبول، ومعادلة الدراسات السابقة للبكالوريوس أو الماجستير أو الدكتوراه.",
        zh: "学术西班牙语、入学准备及既往学历认证，适用于本科、硕士或博士。",
        sv: "Akademisk spanska, antagningsförberedelse och erkännande av tidigare studier för kandidat, master eller doktorand.",
        fr: "Espagnol académique, préparation à l'admission et reconnaissance des études antérieures pour licence, master ou doctorat.",
        pt: "Espanhol académico, preparação de admissão e reconhecimento de estudos anteriores para licenciatura, mestrado ou doutoramento.",
        de: "Akademisches Spanisch, Zulassungsvorbereitung und Anerkennung früherer Abschlüsse für Bachelor, Master oder Promotion.",
        it: "Spagnolo accademico, preparazione all'ammissione e riconoscimento degli studi precedenti per laurea, master o dottorato.",
        ru: "Академический испанский, подготовка к поступлению и признание предыдущего образования для бакалавриата, магистратуры или докторантуры.",
        ja: "学術スペイン語、出願準備、学士・修士・博士向けの既修学歴の認定。", hi: "शैक्षणिक स्पेनिश, प्रवेश तैयारी और स्नातक, स्नातकोत्तर या डॉक्टरेट हेतु पूर्व अध्ययन की मान्यता।", ko: "학술 스페인어, 입학 준비, 학사·석사·박사 과정을 위한 기존 학력 인정.",
      }),
      tag: pick(lang, TAG.academic),
    });
  } else if (sector) {
    const dc = sector.demand === "alta"
      ? pick(lang, { es: ", uno de los de mayor demanda de empleo en España", en: ", one of the highest-demand fields for jobs in Spain", ar: "، أحد أكثر القطاعات طلبًا للعمل في إسبانيا", zh: "，西班牙就业需求最高的领域之一", sv: ", ett av de mest efterfrågade yrkesområdena i Spanien", fr: ", l'un des secteurs les plus demandés pour l'emploi en Espagne", pt: ", um dos setores com maior procura de emprego em Espanha", de: ", einer der gefragtesten Beschäftigungsbereiche in Spanien", it: ", uno dei settori più richiesti per il lavoro in Spagna", ru: ", одна из самых востребованных сфер занятости в Испании", ja: "（スペインで最も求人需要の高い分野の一つ）", hi: ", जो स्पेन में रोज़गार की सर्वाधिक माँग वाले क्षेत्रों में से एक है", ko: ", 스페인에서 채용 수요가 가장 높은 분야 중 하나" })
      : "";
    steps.push({
      icon: "🧰",
      title: pick(lang, { es: `Español profesional · ${sectorLabel}`, en: `Professional Spanish · ${sectorLabel}`, ar: `إسبانية مهنية · ${sectorLabel}`, zh: `职业西班牙语 · ${sectorLabel}`, sv: `Yrkesspanska · ${sectorLabel}`, fr: `Espagnol professionnel · ${sectorLabel}`, pt: `Espanhol profissional · ${sectorLabel}`, de: `Berufsspanisch · ${sectorLabel}`, it: `Spagnolo professionale · ${sectorLabel}`, ru: `Профессиональный испанский · ${sectorLabel}`, ja: `専門スペイン語 · ${sectorLabel}`, hi: `पेशेवर स्पेनिश · ${sectorLabel}`, ko: `전문 스페인어 · ${sectorLabel}` }),
      desc: pick(lang, {
        es: `Vocabulario y comunicación del sector${dc}. Combinable con certificados de profesionalidad.`,
        en: `Sector-specific vocabulary and communication${dc}. Combinable with vocational certificates.`,
        ar: `مفردات وتواصل خاص بالقطاع${dc}. ويمكن دمجه مع شهادات الكفاءة المهنية.`,
        zh: `行业专属词汇与沟通${dc}。可与职业资格证书结合。`,
        sv: `Branschspecifikt ordförråd och kommunikation${dc}. Kan kombineras med yrkescertifikat.`,
        fr: `Vocabulaire et communication du secteur${dc}. Combinable avec des certificats professionnels.`,
        pt: `Vocabulário e comunicação do setor${dc}. Combinável com certificados de profissionalidade.`,
        de: `Fachvokabular und Kommunikation der Branche${dc}. Kombinierbar mit Berufszertifikaten.`,
        it: `Lessico e comunicazione del settore${dc}. Combinabile con certificati di professionalità.`,
        ru: `Лексика и коммуникация отрасли${dc}. Сочетается с профессиональными сертификатами.`,
        ja: `業界の語彙とコミュニケーション${dc}。職業資格と組み合わせ可能。`, hi: `क्षेत्र-विशिष्ट शब्दावली और संवाद${dc}। व्यावसायिक प्रमाणपत्रों के साथ संयोजित किया जा सकता है।`, ko: `업계 특화 어휘와 커뮤니케이션${dc}. 직업 자격증과 결합 가능.`,
      }),
      tag: pick(lang, TAG.employability),
    });
  } else {
    steps.push({
      icon: "🧭",
      title: pick(lang, { es: "Define tu sector con un asesor", en: "Define your sector with an advisor", ar: "حدّد قطاعك مع مستشار", zh: "与顾问一起确定你的领域", sv: "Definiera din bransch med en rådgivare", fr: "Définissez votre secteur avec un conseiller", pt: "Defina o seu setor com um consultor", de: "Bestimmen Sie Ihre Branche mit einem Berater", it: "Definisci il tuo settore con un consulente", ru: "Определите сферу с консультантом", ja: "アドバイザーと分野を決める", hi: "सलाहकार के साथ अपना क्षेत्र तय करें", ko: "상담사와 분야 정하기" }),
      desc: pick(lang, {
        es: "Una sesión de orientación para concretar el itinerario profesional con mayor demanda según tu perfil.",
        en: "A guidance session to pinpoint the highest-demand professional itinerary for your profile.",
        ar: "جلسة توجيه لتحديد المسار المهني الأكثر طلبًا وفقًا لملفك.",
        zh: "一次指导会谈，根据你的情况确定需求最高的职业路径。",
        sv: "En vägledningssession för att fastställa den mest efterfrågade yrkesvägen för din profil.",
        fr: "Une séance d'orientation pour préciser le parcours professionnel le plus demandé selon votre profil.",
        pt: "Uma sessão de orientação para concretizar o itinerário profissional com maior procura segundo o seu perfil.",
        de: "Eine Beratungssitzung, um den gefragtesten Berufsweg für Ihr Profil zu bestimmen.",
        it: "Una sessione di orientamento per definire il percorso professionale più richiesto in base al tuo profilo.",
        ru: "Консультация, чтобы определить самый востребованный профессиональный маршрут под ваш профиль.",
        ja: "あなたのプロフィールに合った最も需要の高い職業ルートを定めるガイダンス面談。", hi: "आपकी प्रोफ़ाइल के अनुरूप सर्वाधिक माँग वाला पेशेवर मार्ग तय करने हेतु एक मार्गदर्शन सत्र।", ko: "당신의 프로필에 맞는 수요가 가장 높은 직업 경로를 정하는 가이드 상담.",
      }),
      tag: pick(lang, TAG.guidance),
    });
  }

  // 4) Trámites / homologación
  if (sector?.regulated) {
    steps.push({
      icon: "⚖️",
      title: pick(lang, { es: "Homologación de tu titulación", en: "Recognition of your qualification", ar: "معادلة شهادتك", zh: "你的学历认证", sv: "Erkännande av din examen", fr: "Reconnaissance de votre diplôme", pt: "Reconhecimento da sua qualificação", de: "Anerkennung Ihres Abschlusses", it: "Riconoscimento del tuo titolo", ru: "Признание вашего диплома", ja: "学歴・資格の認証", hi: "आपकी योग्यता की मान्यता", ko: "학력·자격 인증" }),
      desc: pick(lang, {
        es: `${sectorLabel} es profesión regulada en España: acompañamos la homologación de tu título y los requisitos de colegiación.`,
        en: `${sectorLabel} is a regulated profession in Spain: we support the recognition of your degree and registration requirements.`,
        ar: `${sectorLabel} مهنة منظَّمة في إسبانيا: نرافقك في معادلة شهادتك ومتطلبات التسجيل المهني.`,
        zh: `${sectorLabel}在西班牙属受监管职业：我们协助你完成学历认证与行业注册要求。`,
        sv: `${sectorLabel} är ett reglerat yrke i Spanien: vi hjälper dig med erkännande av din examen och registreringskrav.`,
        fr: `${sectorLabel} est une profession réglementée en Espagne : nous accompagnons la reconnaissance de votre diplôme et les conditions d'inscription à l'ordre.`,
        pt: `${sectorLabel} é profissão regulamentada em Espanha: acompanhamos o reconhecimento do seu título e os requisitos de inscrição na ordem.`,
        de: `${sectorLabel} ist in Spanien ein reglementierter Beruf: Wir begleiten die Anerkennung Ihres Abschlusses und die Voraussetzungen für die Kammerzulassung.`,
        it: `${sectorLabel} è una professione regolamentata in Spagna: ti accompagniamo nel riconoscimento del titolo e nei requisiti di iscrizione all'albo.`,
        ru: `${sectorLabel} — регулируемая профессия в Испании: мы сопровождаем признание вашего диплома и требования профессиональной регистрации.`,
        ja: `${sectorLabel}はスペインの規制職種です。学歴の認証と専門登録の要件をサポートします。`, hi: `${sectorLabel} स्पेन में एक विनियमित पेशा है: हम आपकी डिग्री की मान्यता और पेशेवर पंजीकरण की शर्तों में सहायता करते हैं।`, ko: `${sectorLabel}은(는) 스페인의 규제 직종입니다. 학력 인정과 전문 등록 요건을 지원합니다.`,
      }),
      tag: pick(lang, TAG.paperwork),
    });
  } else if (goals.includes("work")) {
    steps.push({
      icon: "🛂",
      title: pick(lang, { es: "Vía de residencia y trabajo", en: "Residence & work pathway", ar: "مسار الإقامة والعمل", zh: "居留与工作途径", sv: "Väg till uppehåll och arbete", fr: "Voie de résidence et de travail", pt: "Via de residência e trabalho", de: "Aufenthalts- und Arbeitsweg", it: "Via di residenza e lavoro", ru: "Путь к ВНЖ и работе", ja: "在留・就労ルート", hi: "निवास और रोज़गार मार्ग", ko: "체류·취업 경로" }),
      desc: pick(lang, {
        es: "Orientación sobre arraigo, autorización por cuenta ajena o visado de búsqueda de empleo según tu situación.",
        en: "Guidance on arraigo, employee work authorisation or job-seeker visa depending on your situation.",
        ar: "إرشاد حول تصاريح الإقامة (arraigo) أو تصريح العمل لدى الغير أو تأشيرة البحث عن عمل حسب وضعك.",
        zh: "根据你的情况，提供关于居留许可（arraigo）、受雇工作许可或求职签证的指导。",
        sv: "Vägledning om arraigo, arbetstillstånd som anställd eller jobbsökarvisum beroende på din situation.",
        fr: "Conseils sur l'arraigo, l'autorisation de travail salarié ou le visa de recherche d'emploi selon votre situation.",
        pt: "Orientação sobre arraigo, autorização de trabalho por conta de outrem ou visto de procura de emprego segundo a sua situação.",
        de: "Beratung zu Arraigo, Arbeitserlaubnis als Angestellte:r oder Jobsuche-Visum je nach Ihrer Situation.",
        it: "Orientamento su arraigo, autorizzazione al lavoro dipendente o visto per la ricerca di lavoro in base alla tua situazione.",
        ru: "Консультация по arraigo, разрешению на работу по найму или визе для поиска работы в зависимости от ситуации.",
        ja: "状況に応じて、arraigo（定着許可）、被雇用就労許可、求職ビザについて案内します。", hi: "आपकी स्थिति के अनुसार arraigo (निवास अनुमति), नियोजित कार्य प्राधिकरण या नौकरी-खोज वीज़ा पर मार्गदर्शन।", ko: "상황에 따라 arraigo(정착 허가), 고용 취업 허가 또는 구직 비자를 안내합니다.",
      }),
      tag: pick(lang, TAG.paperwork),
    });
  }

  // 5) Cierre cultural (turismo) — la ruta ya NO incluye conexión con el empleo
  if (goals.includes("tourism")) {
    steps.push({
      icon: "🎒",
      title: pick(lang, { es: "Inmersión cultural", en: "Cultural immersion", ar: "انغماس ثقافي", zh: "文化沉浸", sv: "Kulturell fördjupning", fr: "Immersion culturelle", pt: "Imersão cultural", de: "Kulturelles Eintauchen", it: "Immersione culturale", ru: "Культурное погружение", ja: "文化体験プログラム", hi: "सांस्कृतिक विसर्जन", ko: "문화 체험 프로그램" }),
      desc: pick(lang, {
        es: "Programas de español + cultura, gastronomía y viajes por España para aprender viviendo el idioma.",
        en: "Spanish + culture, gastronomy and travel programmes across Spain — learn by living the language.",
        ar: "برامج الإسبانية + الثقافة والمطبخ والسفر عبر إسبانيا للتعلّم من خلال عيش اللغة.",
        zh: "西班牙语 + 文化、美食与西班牙各地旅行项目——在生活中学习语言。",
        sv: "Spanska + kultur, gastronomi och resor i Spanien — lär dig genom att leva språket.",
        fr: "Programmes d'espagnol + culture, gastronomie et voyages à travers l'Espagne pour apprendre en vivant la langue.",
        pt: "Programas de espanhol + cultura, gastronomia e viagens por Espanha para aprender vivendo o idioma.",
        de: "Programme aus Spanisch + Kultur, Gastronomie und Reisen durch Spanien — Lernen, indem man die Sprache lebt.",
        it: "Programmi di spagnolo + cultura, gastronomia e viaggi per la Spagna per imparare vivendo la lingua.",
        ru: "Программы испанского + культура, гастрономия и путешествия по Испании — учитесь, проживая язык.",
        ja: "スペイン語＋文化・美食・スペイン各地の旅。言語を生活しながら学びます。", hi: "स्पेनिश + संस्कृति, खानपान और स्पेन भर की यात्राएँ — भाषा को जीते हुए सीखें।", ko: "스페인어 + 문화·미식·스페인 각지 여행. 언어를 생활하며 배웁니다.",
      }),
      tag: pick(lang, TAG.culture),
    });
  }

  const headline = goals.length
    ? pick(lang, { es: "Esta es tu ruta sugerida", en: "Here's your suggested path", ar: "هذا هو مسارك المقترح", zh: "这是为你建议的路径", sv: "Här är din föreslagna väg", fr: "Voici votre parcours suggéré", pt: "Este é o seu percurso sugerido", de: "Das ist Ihr empfohlener Weg", it: "Ecco il tuo percorso suggerito", ru: "Вот ваш предлагаемый маршрут", ja: "これがあなたへの提案プランです", hi: "यह है आपका सुझाया गया मार्ग", ko: "이것이 당신을 위한 제안 경로입니다" })
    : pick(lang, { es: "Una ruta para empezar", en: "A path to get started", ar: "مسار للبدء", zh: "一条入门路径", sv: "En väg att börja med", fr: "Un parcours pour commencer", pt: "Um percurso para começar", de: "Ein Weg zum Einstieg", it: "Un percorso per iniziare", ru: "Маршрут для начала", ja: "始めるためのプラン", hi: "शुरुआत के लिए एक मार्ग", ko: "시작을 위한 경로" });

  const note = pick(lang, {
    es: "Ruta orientativa generada con tus respuestas. Un asesor de Carlos V la ajustará a tu caso real.",
    en: "Indicative path generated from your answers. A Carlos V advisor will tailor it to your real situation.",
    ar: "مسار إرشادي مُولَّد من إجاباتك. سيقوم مستشار من Carlos V بتكييفه مع حالتك الفعلية.",
    zh: "根据你的回答生成的参考路径。Carlos V 的顾问会根据你的实际情况进行调整。",
    sv: "Vägledande väg genererad från dina svar. En rådgivare från Carlos V anpassar den till din verkliga situation.",
    fr: "Parcours indicatif généré à partir de vos réponses. Un conseiller de Carlos V l'adaptera à votre situation réelle.",
    pt: "Percurso orientativo gerado a partir das suas respostas. Um consultor da Carlos V irá adaptá-lo ao seu caso real.",
    de: "Orientierender Weg, erstellt aus Ihren Antworten. Ein Berater von Carlos V passt ihn an Ihre reale Situation an.",
    it: "Percorso indicativo generato dalle tue risposte. Un consulente di Carlos V lo adatterà alla tua situazione reale.",
    ru: "Ориентировочный маршрут на основе ваших ответов. Консультант Carlos V адаптирует его под вашу реальную ситуацию.",
    ja: "回答から生成した目安のプランです。Carlos V のアドバイザーが実際の状況に合わせて調整します。", hi: "आपके उत्तरों से बनी एक संकेतात्मक योजना। Carlos V का सलाहकार इसे आपकी वास्तविक स्थिति के अनुसार ढालेगा।", ko: "답변으로 생성한 참고용 경로입니다. Carlos V 상담사가 실제 상황에 맞게 조정합니다.",
  });

  return { headline, sectorLabel, steps, note };
}
