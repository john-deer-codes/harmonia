// app/api/auth/linkedin/callback/route.ts
export const dynamic = "force-dynamic";
import { handleLinkedInCallback } from "@/lib/auth/linkedin";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return handleLinkedInCallback(request);
}
