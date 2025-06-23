import { NextRequest } from "next/server";
import { initiateGoogleAuth } from "@/lib/auth/google";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const returnUrl = searchParams.get("returnUrl");

  return initiateGoogleAuth(returnUrl || undefined);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const returnUrl = body.returnUrl;

  return initiateGoogleAuth(returnUrl);
}
