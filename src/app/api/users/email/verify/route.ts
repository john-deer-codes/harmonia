// /app/api/users/email/verify/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { EmailService } from "@/lib/email/emailService";
import { VerificationCodeService } from "@/lib/db/services/verification_codes";

// Initialize the verification service
const verificationService = new VerificationCodeService(prismaDb);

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

    // Store code in database (expires in 15 minutes)
    await verificationService.storeCode(email, code, 15);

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

    // Verify code using database service
    const result = await verificationService.verifyCode(email, code);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Mark email as verified in the database
    await prismaDb.user_tokens.update({
      where: { userId: userData.userId },
      data: {
        email,
        emailVerified: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error verifying code:", error);
    return NextResponse.json(
      { error: "Failed to verify code" },
      { status: 500 }
    );
  }
}
