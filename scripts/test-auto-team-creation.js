// Test script for auto team creation functionality
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function testAutoTeamCreation() {
  try {
    console.log("🧪 Testing auto team creation functionality...\n");

    // Check existing social accounts and their teams
    console.log("📊 Current state:");

    const socialAccounts = await prisma.social_accounts.findMany({
      where: {
        provider: { not: "google" },
        isActive: true,
      },
      include: {
        user: { select: { email: true, name: true } },
        owned_teams: true,
      },
    });

    console.log(`Found ${socialAccounts.length} content social accounts`);

    for (const account of socialAccounts) {
      const teamExists = account.owned_teams.length > 0;
      console.log(
        `  ${account.provider}:${account.username} - Team: ${teamExists ? "✅" : "❌"}`
      );

      if (teamExists) {
        const team = account.owned_teams[0];
        console.log(`    Team: "${team.name}" (ID: ${team.id})`);

        // Check team membership
        const membership = await prisma.team_members.findFirst({
          where: {
            teamId: team.id,
            socialAccountId: account.id,
          },
        });

        console.log(
          `    Owner membership: ${membership?.role === "owner" ? "✅" : "❌"}`
        );
      }
    }

    // Summary
    const accountsWithTeams = socialAccounts.filter(
      (acc) => acc.owned_teams.length > 0
    ).length;
    const accountsWithoutTeams = socialAccounts.length - accountsWithTeams;

    console.log("\n📈 Summary:");
    console.log(`  Accounts with teams: ${accountsWithTeams}`);
    console.log(`  Accounts without teams: ${accountsWithoutTeams}`);

    if (accountsWithoutTeams > 0) {
      console.log(
        "\n⚠️  Some social accounts are missing teams. Run the migration or connect new accounts to test auto-creation."
      );
    } else {
      console.log("\n✅ All social accounts have teams!");
    }
  } catch (error) {
    console.error("❌ Error testing auto team creation:", error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testAutoTeamCreation();
