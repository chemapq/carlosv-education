// Países para los desplegables de residencia y nacionalidad (petición de Carlos V, 12/11: evitar
// duplicados en el CRM). Se guarda el nombre en español, el mismo para todos los idiomas de la web;
// el desplegable lo muestra traducido con Intl.DisplayNames, sin listas por idioma.
const CODIGOS =
  "AF AX AL DE AD AO AI AQ AG SA DZ AR AM AW AU AT AZ BS BD BB BH BE BZ BJ BM BY BO BQ BA BW BR BN BG BF BI BT CV KH CM CA QA TD CL CN CY VA CO KM CG CD KP KR CI CR HR CU CW DK DM EC EG SV AE ER SK SI ES US EE SZ ET PH FI FJ FR GA GM GE GH GI GD GR GL GP GU GT GF GG GN GQ GW GY HT HN HK HU IN ID IQ IR IE BV IM CX NF IS KY CC CK FO GS HM FK MP MH UM PN SB TC VG VI IL IT JM JP JE JO KZ KE KG KI XK KW LA LS LV LB LR LY LI LT LU MO MK MG MY MW MV ML MT MA MQ MU MR YT MX FM MD MC MN ME MS MZ MM NA NR NP NI NE NG NU NO NC NZ OM NL PK PW PS PA PG PY PE PF PL PT PR GB CF CZ DO RE RW RO RU EH WS AS BL KN SM MF PM VC SH LC ST SN RS SC SL SG SX SY SO LK ZA SD SS SE CH SR SJ TH TW TZ TJ IO TF TL TG TK TO TT TN TM TR TV UA UG UY UZ VU VE VN WF YE DJ ZM ZW".split(" ");

const nombres = (lang: string) => {
  try {
    return new Intl.DisplayNames([lang, "es"], { type: "region" });
  } catch {
    return new Intl.DisplayNames(["es"], { type: "region" });
  }
};

/** { valor: nombre en español (lo que se guarda), etiqueta: nombre en el idioma de la página }, ordenado por etiqueta. */
export function paises(lang: string): { valor: string; etiqueta: string }[] {
  const es = nombres("es");
  const loc = nombres(lang);
  return CODIGOS.map((c) => ({ valor: es.of(c) ?? c, etiqueta: loc.of(c) ?? c })).sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, lang));
}

export const SEXOS = ["mujer", "hombre", "no_indica"] as const;
export type Sexo = (typeof SEXOS)[number];
