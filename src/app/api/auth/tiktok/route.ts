export const dynamic = "force-dynamic";
import { initiateTikTokAuth } from "@/lib/auth/tiktok";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return initiateTikTokAuth(request);
}
