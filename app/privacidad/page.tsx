"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";

// Texto legal de Escuela de Idiomas Carlos V (versión final, 29/10). Va literal y solo en español:
// cualquier cambio lo decide Carlos V como responsable del tratamiento.
type Bloque = { t?: string; p?: string[]; li?: [string, string][] };

const POLITICA: Bloque[] = [
  {
    p: [
      "Los datos recabados a través de los formularios de recogida de datos del sitio web, la plataforma LMS, la plataforma test.carlosveducation.es, la aplicación móvil Carlos V Education y otras vías serán incorporados a un sistema de tratamiento de datos de carácter personal del cual es responsable Escuela de Idiomas Carlos V SL (en adelante, “EICV”).",
      "Como Responsable del Tratamiento, a EICV le corresponde la gestión de los consentimientos, la información a los alumnos, el establecimiento de las bases jurídicas y la recabación de las autorizaciones de padres o tutores en el caso de menores de edad.",
      "Aceptando la presente política, el usuario consiente que sus datos sean tratados con la finalidad de prestarle los servicios educativos solicitados y enviarle información sobre productos y/o servicios relativos a EICV o de las empresas afectas o colaboradoras a través de cualquier medio, utilizando estadísticas, análisis y segmentación de medios con fines comerciales, a fin de poder adecuarlos a sus necesidades. Todo ello con las garantías legales y de seguridad que impone el Reglamento (UE) 2016/679 (RGPD), la Ley Orgánica 3/2018, de 5 de diciembre, de Protección de Datos Personales y garantía de los derechos digitales, y la Ley 34/2002, de 11 de julio, de servicios de la sociedad de la información y de comercio electrónico.",
    ],
  },
  { t: "Información básica y detallada sobre protección de datos" },
  {
    t: "Responsable del tratamiento de datos",
    p: ["La sociedad responsable de sus datos es Escuela de Idiomas Carlos V, S.L. (EICV), con domicilio en Avda. República Argentina 27B, 1ª planta, módulo B, 41011 Sevilla, CIF B90154055. Si se le plantea cualquier cuestión relativa al tratamiento de sus datos de carácter personal, puede contactar con la sociedad a través del correo electrónico: info@carlosveducation.com."],
  },
  {
    t: "Qué datos tratamos",
    p: ["Para la prestación de los servicios en nuestra plataforma LMS y en test.carlosveducation.es, tratamos:"],
    li: [
      ["", "Datos de cuenta (nombre, email, teléfono, idioma)."],
      ["", "Tu objetivo de aprendizaje, resultados de evaluaciones e historial de progreso."],
      ["Grabación de voz en test.carlosveducation.es:", "Se registra tu voz para evaluar tu expresión oral. Esta grabación tiene un fin estrictamente evaluativo y no constituye un dato biométrico, ya que no se utiliza para identificar al alumno, sino para calificar su nivel de idioma."],
      ["", "En el caso de certificación, y solo con tu consentimiento explícito (categoría especial, art. 9 RGPD): tu documento de identidad y una imagen de tu rostro para verificar tu identidad. El cotejo facial se realiza en tu propio dispositivo; solo se guarda la foto de referencia y un resumen del cotejo, sin enviar datos biométricos a terceros."],
      ["", "Si reservas un curso, los datos de reserva y pago son recabados y gestionados directamente por la pasarela de pagos PayPal."],
    ],
  },
  {
    t: "Finalidad del tratamiento",
    p: ["La finalidad del tratamiento de los datos corresponde a la gestión integral de tu aprendizaje y la comunicación contigo. Específicamente, utilizamos tus datos para:"],
    li: [
      ["", "Evaluar tu nivel de español, orientarte, recomendarte cursos y gestionar tu reserva."],
      ["", "Verificar tu identidad durante los procesos de certificación."],
      ["", "Enviarte información comercial sobre productos y/o servicios relativos a EICV, utilizando estadísticas, análisis y segmentación para adecuarlos a tus necesidades."],
      ["Uso de Inteligencia Artificial (IA):", "Durante la prueba en test.carlosveducation.es, se realiza una precorrección asistida por inteligencia artificial utilizando la tecnología de Anthropic (proveedor ubicado en EE. UU.). Los datos procesados para esta precorrección, incluidas las respuestas y la grabación de voz, se envían de forma estrictamente anonimizada. En ningún caso se transfiere tu nombre, email ni ningún otro dato personal identificativo a este proveedor."],
      ["Intervención de Awakelab, S.L.:", "Para la prestación de los servicios tecnológicos contratados, Escuela de Idiomas Carlos V, S.L. cuenta con Awakelab, S.L. como encargado del tratamiento, de conformidad con el artículo 28 del RGPD. Awakelab trata los datos personales por cuenta de Escuela de Idiomas Carlos V, S.L., siguiendo sus instrucciones documentadas y exclusivamente para las finalidades vinculadas a la prestación de los servicios contratados, sin utilizarlos para fines propios. Su intervención comprende las operaciones de tratamiento necesarias para el funcionamiento, mantenimiento y soporte de las plataformas y herramientas tecnológicas contratadas, en los términos establecidos en el correspondiente contrato de encargo del tratamiento. Awakelab podrá recurrir a otros proveedores que actúen como subencargados del tratamiento, previa autorización del responsable y con sujeción a las garantías exigidas por el RGPD."],
    ],
  },
  {
    t: "Legitimación",
    p: ["La base legal para el tratamiento de los datos es el consentimiento explícito de las personas interesadas para el registro en la plataforma, la realización de pruebas de nivel, el tratamiento de datos para certificación y el envío de comunicaciones comerciales. Asimismo, el tratamiento está legitimado por la ejecución del contrato de prestación de servicios educativos (LMS)."],
  },
  {
    t: "Almacenamiento y conservación de datos",
    p: ["Los datos de cuenta de test.carlosveducation.es, voz y resultados de la plataforma LMS se almacenan de forma cifrada y segura en servidores de AWS gestionados por Awakelab, S.L., ubicados dentro de la Unión Europea (región eu-west-3, París). Los datos personales proporcionados se conservarán durante el tiempo necesario para cumplir con la finalidad para la que se recaban y para determinar las posibles responsabilidades que se pudieran derivar, además de los períodos establecidos en la normativa de archivos y documentación."],
  },
  {
    t: "Comunicación de datos",
    p: [
      "Con carácter general, no se comunicarán los datos personales a terceros, salvo obligación legal o necesidad estricta para la prestación del servicio. Entre estas excepciones se encuentran las comunicaciones a Cuerpos de Seguridad del Estado o Juzgados, la pasarela de pagos PayPal (para la gestión de cobros) y el envío de datos anonimizados al proveedor de IA Anthropic (EE. UU.) para la evaluación de nivel, garantizando que no se transmite información que te identifique.",
      "El acceso a los datos personales por parte de Awakelab, S.L., en su condición de encargado del tratamiento, se realiza por cuenta de Escuela de Idiomas Carlos V, S.L. y no constituye una comunicación de datos a terceros, de conformidad con el artículo 28 del RGPD.",
    ],
  },
  {
    t: "Derechos de las personas interesadas",
    p: ["El usuario podrá revocar el consentimiento prestado en cualquier momento. Para solicitar el acceso, la rectificación, supresión, portabilidad o limitación del tratamiento de los datos personales, o para oponerse al tratamiento, puede dirigir un escrito a Escuela de Idiomas Carlos V, S.L., sita en Av. República Argentina 27B – 1ª Planta, Módulo B – Sevilla (41011), o a través del correo electrónico info@carlosveducation.com, identificándose debidamente e indicando de forma visible el derecho concreto que ejerce. Además, el interesado puede dirigirse a la Agencia Española de Protección de Datos (AEPD) para obtener información adicional o presentar una reclamación."],
  },
  {
    t: "Menores",
    p: ["Los menores de edad no podrán usar los servicios disponibles a través de la Web, test.carlosveducation.es o la plataforma LMS sin la previa autorización de sus padres, tutores o representantes legales. EICV, como Responsable del Tratamiento, se encarga de recabar dichas autorizaciones. Los tutores legales serán los únicos responsables de todos los actos realizados por los menores a su cargo, incluyendo la cumplimentación de formularios con datos personales y la marcación de casillas de consentimiento."],
  },
  {
    t: "Propiedad intelectual e industrial",
    p: ["El diseño del portal, la plataforma, sus códigos fuente, así como los logos, marcas y demás signos distintivos que aparecen en el mismo pertenecen a EICV (o a sus proveedores tecnológicos en lo que corresponda) y están protegidos por los correspondientes derechos de propiedad intelectual e industrial."],
  },
  {
    t: "Responsabilidad de los contenidos",
    p: ["EICV no se hace responsable de la legalidad de sitios web de terceros desde los que pueda accederse al portal, ni de aquellos que pudieran estar vinculados o enlazados desde este. EICV se reserva el derecho a realizar cambios en el sitio web sin previo aviso para mantener actualizada su información. EICV no será responsable del uso que terceros hagan de la información publicada en el portal, ni de los daños o pérdidas que, de forma directa o indirecta, produzcan perjuicios provocados por el uso de dicha información."],
  },
  {
    t: "Ley aplicable y jurisdicción",
    p: ["La ley aplicable en caso de disputa o conflicto de interpretación de los términos que conforman este aviso legal, así como cualquier cuestión relacionada con los servicios del presente portal, será la ley española. Los usuarios y la empresa EICV someten todas las interpretaciones o conflictos que pudieran surgir a los Juzgados y Tribunales de Sevilla."],
  },
];

export default function PrivacidadPage() {
  const { t, lang, dir } = useI18n();
  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-12 md:py-16" lang="es" dir="ltr">
        <span className="eyebrow text-brand">{t("priv.eyebrow")}</span>
        <h1 className="display-lg mt-2">Política de privacidad</h1>
        {lang !== "es" && <p className="mt-4 text-sm text-ink-soft" lang={lang}>{t("priv.soloEs")}</p>}

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-ink-soft">
          {POLITICA.map((b, i) => (
            <section key={i}>
              {b.t && <h2 className="mb-2 text-base font-medium text-ink">{b.t}</h2>}
              {b.p?.map((p, j) => <p key={j} className="mt-2">{p}</p>)}
              {b.li && (
                <ul className="mt-2 list-disc space-y-1.5 ps-5">
                  {b.li.map(([fuerte, resto], j) => (
                    <li key={j}>{fuerte && <strong className="text-ink">{fuerte} </strong>}{resto}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
