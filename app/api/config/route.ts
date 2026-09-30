import { NextResponse } from "next/server";
import { getConfig } from "@/lib/db";

export const runtime = "nodejs";

// Catálogo público (servicios activos + precios) para el panel del estudiante.
export async function GET() {
  const c = await getConfig();
  return NextResponse.json({
    currency: c.currency,
    certificatePrice: c.certificatePrice,
    services: c.services.filter((s) => s.active),
    params: c.params,
  });
}
