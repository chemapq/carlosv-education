import { NextResponse } from "next/server";
import { getConfig, setConfig, type Config } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const admin = await requireRole(req, ["admin", "superadmin"]);
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ config: await getConfig() });
}

export async function POST(req: Request) {
  const admin = await requireRole(req, ["admin", "superadmin"]);
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const b = await req.json().catch(() => ({}));
  const c = b.config as Config;
  if (!c || !Array.isArray(c.services)) return NextResponse.json({ error: "invalid_config" }, { status: 400 });

  const clean: Config = {
    currency: c.currency || "EUR",
    certificatePrice: Number(c.certificatePrice) || 0,
    services: c.services.map((s) => ({
      id: String(s.id || "").trim() || Math.random().toString(36).slice(2, 8),
      name: String(s.name || "").slice(0, 120),
      price: Number(s.price) || 0,
      desc: s.desc ? String(s.desc).slice(0, 240) : undefined,
      active: !!s.active,
    })),
    params: c.params && typeof c.params === "object" ? c.params : {},
  };
  return NextResponse.json({ config: await setConfig(clean) });
}
