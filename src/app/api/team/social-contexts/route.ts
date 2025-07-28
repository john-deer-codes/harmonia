import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import SocialAccountTeamService from "@/lib/db/services/social-team-service";

export async function GET(request: NextRequest) {
  try {
    const userSession = await getCurrentUser();
    if (!userSession || !userSession.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contexts =
      await SocialAccountTeamService.getUserSocialAccountContexts(userSession.user.id);

    return NextResponse.json(contexts);
  } catch (error) {
    console.error("Error fetching social account team contexts:", error);
    return NextResponse.json(
      { error: "Failed to fetch social account contexts" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userSession = await getCurrentUser();
    if (!userSession || !userSession.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action, ...data } = body;

    switch (action) {
      case "invite":
        const invite = await SocialAccountTeamService.inviteSocialAccountToTeam(
          {
            ...data,
            createdByUserId: userSession.user.id,
          }
        );
        return NextResponse.json(invite);

      case "accept":
        const membership = await SocialAccountTeamService.acceptTeamInvitation(
          data.token,
          userSession.user.id,
          data.socialAccountId
        );
        return NextResponse.json(membership);

      case "remove":
        await SocialAccountTeamService.removeSocialAccountFromTeam(
          data.teamId,
          data.socialAccountId,
          userSession.user.id
        );
        return NextResponse.json({ success: true });

      case "updateRole":
        await SocialAccountTeamService.updateSocialAccountTeamRole(
          data.teamId,
          data.socialAccountId,
          data.newRole,
          userSession.user.id
        );
        return NextResponse.json({ success: true });

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("Error in social account team action:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
