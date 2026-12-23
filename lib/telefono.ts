// Teléfono en formato internacional (+34600111222), para que en Zoho se vea y se busque igual siempre
// (Carlos V, 23/12/2026: «el teléfono se ve mal formateado»). El prefijo no se adivina: solo se pone solo el
// de España, si vive allí y el número es español. Los demás tienen que escribirlo.

/** «+39 333 123 4567», «0039…» o, viviendo en España, «600 111 222» → «+34600111222». null si falta el prefijo o no es válido. */
export function telefonoInternacional(v: string | null | undefined, pais?: string | null): string | null {
  const s = (v ?? "").replace(/\(0\)/g, "").replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (/^\+34\d+$/.test(s)) return /^\+34[6-9]\d{8}$/.test(s) ? s : null;
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s;
  const es = /^(?:34)?([6-9]\d{8})$/.exec(s);
  return pais === "España" && es ? `+34${es[1]}` : null;
}
