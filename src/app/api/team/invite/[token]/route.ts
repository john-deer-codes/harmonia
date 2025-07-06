// /app/api/team/invite/[token]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { teamInvitesService } from "@/lib/db/services";
import { verifyInviteToken } from "@/utils/jwt";
import { getCurrentUser } from "@/lib/session";

// Verify invite token
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const payload = verifyInviteToken(token);

    if (!payload) {
      return NextResponse.json(
        { valid: false, error: "Invalid or expired token" },
        { status: 400 }
      );
    }

    const invite = await teamInvitesService.getInviteByToken(token);
    if (!invite) {
      return NextResponse.json(
        { valid: false, error: "Invite not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      valid: true,
      teamName: invite.team.name,
      role: invite.role,
      handle: payload.handle,
    });
  } catch (error) {
    console.error("Error verifying invite:", error);
    return NextResponse.json(
      { valid: false, error: "Failed to verify invite" },
      { status: 500 }
    );
  }
}

// Accept invite
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { token } = await params;

    try {
      // Accept invite by email - the service will automatically find the matching social account by handle
      const result = await teamInvitesService.acceptInviteByEmail(
        token,
        session.user.email
      );

      if (result.requiresAccountSetup) {
        return NextResponse.json(
          {
            error:
              "Account setup required. Please connect a social account with the invited handle first.",
            requiresAccountSetup: true,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error accepting invite:", error);
      const message =
        error instanceof Error ? error.message : "Failed to accept invite";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  } catch (error) {
    console.error("Unexpected error accepting invite:", error);
    return NextResponse.json(
      { error: "Failed to accept invite" },
      { status: 500 }
    );
  }
}

// Revoke invite
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { token } = await params;

    await teamInvitesService.revokeInvite(token);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error revoking invite:", error);
    return NextResponse.json(
      { error: "Failed to revoke invite" },
      { status: 500 }
    );
  }
}
