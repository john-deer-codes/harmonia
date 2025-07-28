// app/api/auth/twitter/route.ts
export const dynamic = "force-dynamic";
import { initiateTwitterAuth } from "@/lib/auth/twitter";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return initiateTwitterAuth(request);
}
