// app/api/auth/tiktok/callback/route.ts
export const dynamic = "force-dynamic";
import { handleTikTokCallback } from "@/lib/auth/tiktok";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return handleTikTokCallback(request);
}
