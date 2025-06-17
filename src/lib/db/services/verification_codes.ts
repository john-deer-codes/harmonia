import { PrismaClient } from "@prisma/client";

export class VerificationCodeService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Store a verification code for an email
   */
  async storeCode(
    email: string,
    code: string,
    expiresInMinutes: number = 15
  ): Promise<void> {
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    await this.prisma.verification_codes.upsert({
      where: { email },
      update: {
        code,
        expiresAt,
        attempts: 0, // Reset attempts on new code
      },
      create: {
        email,
        code,
        expiresAt,
        attempts: 0,
      },
    });
  }

  /**
   * Verify a code and return result
   */
  async verifyCode(
    email: string,
    code: string
  ): Promise<{
    success: boolean;
    error?: string;
  }> {
    const verification = await this.prisma.verification_codes.findUnique({
      where: { email },
    });

    if (!verification) {
      return {
        success: false,
        error:
          "No verification code found for this email. Please request a new code.",
      };
    }

    // Check if expired
    if (verification.expiresAt < new Date()) {
      await this.prisma.verification_codes.delete({ where: { email } });
      return {
        success: false,
        error: "Verification code has expired. Please request a new code.",
      };
    }

    // Increment attempts
    const updatedVerification = await this.prisma.verification_codes.update({
      where: { email },
      data: { attempts: verification.attempts + 1 },
    });

    // Check for too many attempts
    if (updatedVerification.attempts > 5) {
      await this.prisma.verification_codes.delete({ where: { email } });
      return {
        success: false,
        error: "Too many failed attempts. Please request a new code.",
      };
    }

    // Check code
    if (verification.code !== code) {
      return {
        success: false,
        error: "Invalid verification code. Please try again.",
      };
    }

    // Success - clean up
    await this.prisma.verification_codes.delete({ where: { email } });
    return { success: true };
  }

  /**
   * Clean up expired codes (call this periodically)
   */
  async cleanupExpired(): Promise<number> {
    const result = await this.prisma.verification_codes.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });
    return result.count;
  }

  /**
   * Get remaining attempts for an email
   */
  async getRemainingAttempts(email: string): Promise<number> {
    const verification = await this.prisma.verification_codes.findUnique({
      where: { email },
    });

    if (!verification || verification.expiresAt < new Date()) {
      return 0;
    }

    return Math.max(0, 5 - verification.attempts);
  }
}
