// Utilidades de texto puras (server-safe, sin "use client").
// Compartidas entre el reconocimiento de voz (cliente) y la
// corrección de respuestas abiertas (servidor).

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quita acentos (diacríticos combinantes)
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // quita puntuación
    .replace(/\s+/g, " ")
    .trim();
}
