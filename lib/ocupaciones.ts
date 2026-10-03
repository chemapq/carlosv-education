// Ocupaciones de destino para el diagnóstico profesional (MAP Habilidades, ESCO).
// Punto de partida para validar con Juan Antonio Bardón y Mar. `esco` es el nombre EXACTO
// de la ocupación en ESCO (español): la búsqueda de MAP por «camarero» devuelve primero
// «camarero de pisos», así que se elige la fila con ese nombre. `sector` enlaza con
// lib/routes.ts, que fija el nivel MCER que pide el sector (MAP no mide idioma).

import type { Lang } from "./i18n";

export type Ocupacion = { key: string; sector: string; esco: string; label: Record<Lang, string> };

export const OCUPACIONES: Ocupacion[] = [
  { key: "enfermeria", sector: "health", esco: "enfermero responsable de cuidados generales/enfermera responsable de cuidados generales", label: { es: "Enfermería", en: "Nursing", fr: "Infirmier/ère", pt: "Enfermagem", de: "Pflegefachkraft", it: "Infermiere/a", zh: "护士", ja: "看護師", hi: "नर्सिंग", ko: "간호사", ru: "Медсестра / медбрат", ar: "التمريض", sv: "Sjuksköterska" } },
  { key: "auxiliar_enfermeria", sector: "health", esco: "auxiliar de enfermería", label: { es: "Auxiliar de enfermería", en: "Nursing assistant", fr: "Aide-soignant(e)", pt: "Auxiliar de enfermagem", de: "Pflegehilfskraft", it: "Operatore socio-sanitario", zh: "护理助理", ja: "看護助手", hi: "नर्सिंग सहायक", ko: "간호조무사", ru: "Младший медперсонал", ar: "مساعد تمريض", sv: "Undersköterska" } },
  { key: "camarero", sector: "hospitality", esco: "camarero/camarera", label: { es: "Camarero/a", en: "Waiter / waitress", fr: "Serveur/euse", pt: "Empregado/a de mesa", de: "Kellner/in", it: "Cameriere/a", zh: "餐厅服务员", ja: "ウェイター", hi: "वेटर", ko: "웨이터", ru: "Официант", ar: "نادل", sv: "Servitör" } },
  { key: "cocinero", sector: "hospitality", esco: "cocinero/cocinera", label: { es: "Cocinero/a", en: "Cook / chef", fr: "Cuisinier/ère", pt: "Cozinheiro/a", de: "Koch / Köchin", it: "Cuoco/a", zh: "厨师", ja: "調理師", hi: "रसोइया", ko: "요리사", ru: "Повар", ar: "طاهٍ", sv: "Kock" } },
  { key: "recepcionista", sector: "hospitality", esco: "recepcionista de alojamientos turísticos", label: { es: "Recepcionista de hotel", en: "Hotel receptionist", fr: "Réceptionniste d'hôtel", pt: "Rececionista de hotel", de: "Hotelrezeptionist/in", it: "Receptionist d'albergo", zh: "酒店前台", ja: "ホテルの受付", hi: "होटल रिसेप्शनिस्ट", ko: "호텔 리셉셔니스트", ru: "Администратор гостиницы", ar: "موظف استقبال فندق", sv: "Hotellreceptionist" } },
  { key: "desarrollador", sector: "tech", esco: "desarrollador de software/desarrolladora de software", label: { es: "Desarrollo de software", en: "Software developer", fr: "Développeur/euse logiciel", pt: "Programador/a de software", de: "Softwareentwickler/in", it: "Sviluppatore software", zh: "软件开发", ja: "ソフトウェア開発者", hi: "सॉफ़्टवेयर डेवलपर", ko: "소프트웨어 개발자", ru: "Разработчик ПО", ar: "مطوّر برمجيات", sv: "Systemutvecklare" } },
  { key: "electricista", sector: "trades", esco: "electricista", label: { es: "Electricista", en: "Electrician", fr: "Électricien/ne", pt: "Eletricista", de: "Elektriker/in", it: "Elettricista", zh: "电工", ja: "電気工事士", hi: "इलेक्ट्रीशियन", ko: "전기 기사", ru: "Электрик", ar: "كهربائي", sv: "Elektriker" } },
  { key: "fontanero", sector: "trades", esco: "fontanero/fontanera", label: { es: "Fontanero/a", en: "Plumber", fr: "Plombier/ère", pt: "Canalizador/a", de: "Installateur/in", it: "Idraulico/a", zh: "水管工", ja: "配管工", hi: "प्लंबर", ko: "배관공", ru: "Сантехник", ar: "سبّاك", sv: "Rörmokare" } },
  { key: "profesor_idiomas", sector: "education", esco: "profesor de escuela de idiomas/profesora de escuela de idiomas", label: { es: "Profesor/a de idiomas", en: "Language teacher", fr: "Professeur de langues", pt: "Professor/a de línguas", de: "Sprachlehrer/in", it: "Insegnante di lingue", zh: "语言教师", ja: "語学教師", hi: "भाषा शिक्षक", ko: "어학 강사", ru: "Преподаватель языков", ar: "مدرّس لغات", sv: "Språklärare" } },
  { key: "comercial", sector: "business", esco: "representante comercial", label: { es: "Comercial / ventas", en: "Sales representative", fr: "Commercial(e)", pt: "Comercial / vendas", de: "Vertrieb", it: "Commerciale / vendite", zh: "销售代表", ja: "営業職", hi: "बिक्री प्रतिनिधि", ko: "영업 담당자", ru: "Менеджер по продажам", ar: "مندوب مبيعات", sv: "Säljare" } },
];

export const ocupacion = (key: string) => OCUPACIONES.find((o) => o.key === key);
