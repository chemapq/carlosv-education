import { NextResponse } from "next/server";
import { currentUser, publicUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = await currentUser(req);
  return NextResponse.json({ user: u ? publicUser(u) : null });
}
