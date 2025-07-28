// Test script to directly test team creation functionality
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function testTeamCreationDirectly() {
  try {
    console.log("🧪 Testing team creation directly...\n");

    // Find a social account without a team
    const socialAccount = await prisma.social_accounts.findFirst({
      where: {
        provider: { not: "google" },
        isActive: true,
      },
      include: {
        user: { select: { id: true, email: true, name: true } },
        owned_teams: true,
      },
    });

    if (!socialAccount) {
      console.log("❌ No content social accounts found");
      return;
    }

    console.log(
      `Found social account: ${socialAccount.provider}:${socialAccount.username}`
    );
    console.log(`Existing teams: ${socialAccount.owned_teams.length}`);

    if (socialAccount.owned_teams.length > 0) {
      console.log("✅ Account already has a team");
      return;
    }

    // Import the team service
    const { teamService } = require("../src/lib/db/services");

    console.log("\n🚀 Calling teamService.ensureTeamForSocialAccount...");

    // Test the team creation
    await teamService.ensureTeamForSocialAccount(socialAccount.id);

    console.log("✅ Team creation call completed");

    // Check if team was created
    const updatedAccount = await prisma.social_accounts.findUnique({
      where: { id: socialAccount.id },
      include: {
        owned_teams: {
          include: {
            members: {
              where: { socialAccountId: socialAccount.id },
            },
          },
        },
      },
    });

    if (updatedAccount?.owned_teams.length > 0) {
      const team = updatedAccount.owned_teams[0];
      const membership = team.members[0];

      console.log(`\n✅ Team successfully created!`);
      console.log(`   Team Name: "${team.name}"`);
      console.log(`   Team ID: ${team.id}`);
      console.log(`   Owner Role: ${membership?.role || "unknown"}`);
      console.log(`   Permissions: ${membership ? "Set" : "Missing"}`);
    } else {
      console.log("\n❌ Team was not created");
    }
  } catch (error) {
    console.error("❌ Error testing team creation:", error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testTeamCreationDirectly();
