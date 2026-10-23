import { NextResponse } from "next/server";
import { aprobadas } from "@/lib/bancoIA";

export const runtime = "nodejs";

// GET /api/banco — preguntas aprobadas en la bandeja de revisión; el test las suma al banco fijo.
export async function GET() {
  return NextResponse.json({ items: await aprobadas().catch(() => []) });
}
