"use client";

import { useSyncExternalStore } from "react";

const sinCambios = () => () => {};

/**
 * Un valor que solo existe en el navegador (localStorage, la URL, APIs del navegador). En el servidor y al hidratar
 * vale `enServidor`, así que no hay diferencias de hidratación; justo después, el del navegador. Sustituye a leerlo
 * en un efecto con setState. `leer` tiene que devolver un valor estable (texto, número o booleano), no un objeto nuevo.
 */
export function useDelNavegador<T extends string | number | boolean | null>(leer: () => T, enServidor: T): T {
  return useSyncExternalStore(sinCambios, leer, () => enServidor);
}
