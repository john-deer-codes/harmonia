export const dynamic = "force-dynamic";
import { initiateInstagramAuth } from "@/lib/auth/instagram";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return initiateInstagramAuth(request);
}
