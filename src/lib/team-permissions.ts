import { prismaDb } from "@/lib/db/prisma_service";
import { SelectedTeam } from "@/types/drafts";

export interface TeamPermissionsResult {
  ownedTeams: SelectedTeam[];
  nonOwnedTeams: SelectedTeam[];
  membershipMap: Map<string, any>;
  userSocialAccounts: any[];
}

export async function getTeamPermissions(
  userId: string,
  selectedTeams: SelectedTeam[],
  socialAccountId?: string
): Promise<TeamPermissionsResult> {
  // Get user's social accounts with owned teams
  const userSocialAccounts = await prismaDb.social_accounts.findMany({
    where: { userId, isActive: true },
    include: {
      owned_teams: {
        select: {
          id: true,
          owner: {
            select: {
              accessToken: true,
              refreshToken: true,
              expiresAt: true,
              userId: true,
              metadata: true,
              providerUserId: true,
            },
          },
        },
      },
    },
  });

  // Get all teams that the user's social accounts own
  const ownedTeamIds = new Set(
    userSocialAccounts.flatMap((sa: { owned_teams: { id: string }[] }) =>
      sa.owned_teams.map((team) => team.id)
    )
  );

  // Split selectedTeams into owned and non-owned
  const ownedTeams: SelectedTeam[] = [];
  const nonOwnedTeams: SelectedTeam[] = [];
  for (const team of selectedTeams) {
    if (ownedTeamIds.has(team.id)) {
      ownedTeams.push(team);
    } else {
      nonOwnedTeams.push(team);
    }
  }

  // Batch fetch memberships for non-owned teams
  let membershipMap = new Map();
  if (nonOwnedTeams.length > 0) {
    const nonOwnedTeamIds = nonOwnedTeams.map((team) => team.id);
    const memberships = await prismaDb.team_members.findMany({
      where: {
        teamId: { in: nonOwnedTeamIds },
        socialAccountId: socialAccountId,
      },
      include: {
        team: {
          select: {
            id: true,
            owner: {
              select: {
                accessToken: true,
                refreshToken: true,
                expiresAt: true,
                userId: true,
                metadata: true,
                providerUserId: true,
              },
            },
          },
        },
      },
    });
    for (const m of memberships) {
      membershipMap.set(m.teamId, m);
    }
  }

  return {
    ownedTeams,
    nonOwnedTeams,
    membershipMap,
    userSocialAccounts,
  };
}

export function validateTeamPermissions(
  nonOwnedTeams: SelectedTeam[],
  membershipMap: Map<string, any>
): { isValid: boolean; errorTeamId?: string } {
  const roleHierarchy: { [key: string]: number } = {
    owner: 7,
    manager: 6,
    admin: 5,
    editor: 4,
    reviewer: 3,
    creator: 2,
    viewer: 1,
  };

  for (const team of nonOwnedTeams) {
    const membership = membershipMap.get(team.id);
    if (
      !membership ||
      !(
        roleHierarchy[membership.role] >= roleHierarchy.creator ||
        membership.canPublishDirectly
      )
    ) {
      return { isValid: false, errorTeamId: team.id };
    }
  }

  return { isValid: true };
}