"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Acceso al gestor de grupos desde /admin, solo donde está activado (GRUPOS_ACTIVO=1: hoy, QA).
export function EnlaceGrupos() {
  const [activo, setActivo] = useState(false);
  useEffect(() => {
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
