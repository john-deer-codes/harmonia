export const dynamic = "force-dynamic";
import { initiateLinkedInAuth } from "@/lib/auth/linkedin";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return initiateLinkedInAuth(request);
}
