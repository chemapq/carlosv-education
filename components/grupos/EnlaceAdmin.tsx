"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Acceso al gestor de grupos desde /admin, solo donde está activado (GRUPOS_ACTIVO=1) y sus pantallas
// se enseñan (NEXT_PUBLIC_GESTOR_GRUPOS=1 al compilar; ver next.config.ts). Hoy, en ningún servidor.
const VISIBLE = process.env.NEXT_PUBLIC_GESTOR_GRUPOS === "1";

export function EnlaceGrupos() {
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    if (!VISIBLE) return;
    fetch("/api/admin/grupos", { cache: "no-store" })
      .then((r) => setActivo(r.ok))
      .catch(() => {});
  }, []);
  if (!activo) return null;
  return (
    <Link href="/admin/grupos" className="btn btn-ghost mb-6 ms-3 inline-flex !py-1.5 text-sm">
      Gestor de grupos →
    </Link>
  );
}
