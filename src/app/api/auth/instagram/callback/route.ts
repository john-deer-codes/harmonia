export const dynamic = "force-dynamic";
import { handleInstagramCallback } from "@/lib/auth/instagram";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return handleInstagramCallback(request);
}
