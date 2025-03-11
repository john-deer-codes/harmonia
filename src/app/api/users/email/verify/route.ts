// /app/api/users/email/verify/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { EmailService } from "@/lib/email/emailService";
import { nanoid } from "nanoid";

// Store verification codes temporarily (in production, use Redis or similar)
// Format: { email: { code: string, expiresAt: number, attempts: number } }
const verificationCodes = new Map<
  string,
  {
    code: string;
    expiresAt: number;
    attempts: number;
  }
>();

// For sending verification code
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { email } = await req.json();
    if (!email || !email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    // Generate a 6-digit verification code
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Set expiration time (15 minutes)
    const expiresAt = Date.now() + 15 * 60 * 1000;

    // Store code in memory map
    verificationCodes.set(email, { code, expiresAt, attempts: 0 });

    // Send verification email
    await EmailService.sendVerificationCode({
      email,
      name: userData.userData.name,
      code,
      expiresInMinutes: 15,
    });

    // Update user's email in the database (unverified)
    await prismaDb.user_tokens.update({
      where: { userId: userData.userId },
      data: {
        email,
        emailVerified: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error sending verification code:", error);
    return NextResponse.json(
      { error: "Failed to send verification code" },
      { status: 500 }
    );
  }
}

// For verifying the code
export async function PUT(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { email, code } = await req.json();
    if (!email || !code) {
      return NextResponse.json(
        { error: "Email and code are required" },
        { status: 400 }
      );
    }

    // Get verification data
    const verificationData = verificationCodes.get(email);
    if (!verificationData) {
      return NextResponse.json(
        {
          error:
            "No verification code found for this email. Please request a new code.",
        },
        { status: 400 }
      );
    }

    // Check if code is expired
    if (Date.now() > verificationData.expiresAt) {
      verificationCodes.delete(email);
      return NextResponse.json(
        { error: "Verification code has expired. Please request a new code." },
        { status: 400 }
      );
    }

    // Increment attempt counter
    verificationData.attempts += 1;

    // Check for too many attempts (5 max)
    if (verificationData.attempts > 5) {
      verificationCodes.delete(email);
      return NextResponse.json(
        { error: "Too many failed attempts. Please request a new code." },
        { status: 400 }
      );
    }

    // Verify code
    if (verificationData.code !== code) {
      return NextResponse.json(
        { error: "Invalid verification code. Please try again." },
        { status: 400 }
      );
    }

    // Mark email as verified in the database
    await prismaDb.user_tokens.update({
      where: { userId: userData.userId },
      data: {
        email,
        emailVerified: true,
      },
    });

    // Clean up verification data
    verificationCodes.delete(email);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error verifying code:", error);
    return NextResponse.json(
      { error: "Failed to verify code" },
      { status: 500 }
    );
  }
}
