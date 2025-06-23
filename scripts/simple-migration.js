const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function simpleMigration() {
  console.log("🚨 SIMPLE PRODUCTION MIGRATION 🚨\n");

  try {
    // Step 1: Get all user_tokens and users to create mappings in memory
    console.log("🔄 Getting user data...");

    const userTokens = await prisma.user_tokens.findMany({
      where: { email: { not: null } },
    });

    const existingUsers = await prisma.users.findMany();

    console.log(`   📊 Found ${userTokens.length} user_tokens with emails`);
    console.log(`   📊 Found ${existingUsers.length} existing users`);

    // Step 2: Create social accounts directly
    console.log("🔄 Creating social accounts...");

    let socialAccountsCreated = 0;

    for (const userToken of userTokens) {
      // Find matching user by email
      const matchingUser = existingUsers.find(
        (u) => u.email === userToken.email
      );

      if (matchingUser) {
        try {
          // Check if social account already exists
          const existingAccount = await prisma.social_accounts.findFirst({
            where: {
              provider: "twitter",
              providerUserId: userToken.userId,
            },
          });

          if (!existingAccount) {
            await prisma.social_accounts.create({
              data: {
                userId: matchingUser.id,
                provider: "twitter",
                providerUserId: userToken.userId,
                username: userToken.username,
                displayName: userToken.name,
                profileImageUrl: userToken.profileImageUrl,
                accessToken: userToken.accessToken,
                refreshToken: userToken.refreshToken,
                expiresAt: userToken.expiresAt
                  ? new Date(parseInt(userToken.expiresAt))
                  : null,
                metadata: {
                  verified: userToken.verified,
                  verifiedType: userToken.verifiedType,
                  subscriptionType: userToken.subscriptionType,
                  followerCount: userToken.followersCount,
                  followingCount: userToken.followingCount,
                  audienceDemography: userToken.audienceDemography,
                },
                isDefault: true,
                isActive: true,
                alias: "Primary Twitter",
              },
            });
            socialAccountsCreated++;
            console.log(
              `   ✅ Created social account for @${userToken.username}`
            );
          } else {
            console.log(
              `   ⚠️  Social account already exists for @${userToken.username}`
            );
          }
        } catch (error) {
          console.log(
            `   ❌ Failed to create social account for @${userToken.username}: ${error.message}`
          );
        }
      } else {
        console.log(`   ⚠️  No matching user found for ${userToken.email}`);
      }
    }

    console.log(`\n   📊 Created ${socialAccountsCreated} social accounts`);

    // Step 3: Update relationships using the in-memory mapping
    console.log("\n🔄 Updating relationships...");

    // Create user mapping for relationships
    const userMapping = {};
    for (const userToken of userTokens) {
      const matchingUser = existingUsers.find(
        (u) => u.email === userToken.email
      );
      if (matchingUser) {
        userMapping[userToken.userId] = matchingUser.id;
      }
    }

    console.log(
      `   📊 Created mapping for ${Object.keys(userMapping).length} users`
    );

    // Update draft_threads
    let updatedDrafts = 0;
    const allDrafts = await prisma.draft_threads.findMany({
      where: { usersId: null },
    });

    for (const draft of allDrafts) {
      if (userMapping[draft.userId]) {
        await prisma.draft_threads.update({
          where: { id: draft.id },
          data: { usersId: userMapping[draft.userId] },
        });
        updatedDrafts++;
      }
    }
    console.log(`   ✅ Updated ${updatedDrafts} draft_threads`);

    // Update user_slots
    let updatedSlots = 0;
    const allSlots = await prisma.user_slots.findMany({
      where: { usersId: null },
    });

    for (const slot of allSlots) {
      if (userMapping[slot.userId]) {
        await prisma.user_slots.update({
          where: { id: slot.id },
          data: { usersId: userMapping[slot.userId] },
        });
        updatedSlots++;
      }
    }
    console.log(`   ✅ Updated ${updatedSlots} user_slots`);

    // Update campaigns
    let updatedCampaigns = 0;
    const allCampaigns = await prisma.campaigns.findMany({
      where: { newOwnerId: null },
    });

    for (const campaign of allCampaigns) {
      if (userMapping[campaign.ownerId]) {
        await prisma.campaigns.update({
          where: { id: campaign.id },
          data: { newOwnerId: userMapping[campaign.ownerId] },
        });
        updatedCampaigns++;
      }
    }
    console.log(`   ✅ Updated ${updatedCampaigns} campaigns`);

    // Step 4: Final verification
    console.log("\n🔍 Final verification...");

    const finalUsers = await prisma.users.count();
    const finalSocialAccounts = await prisma.social_accounts.count();
    const finalDraftsWithNewRel = await prisma.draft_threads.count({
      where: { usersId: { not: null } },
    });
    const finalSlotsWithNewRel = await prisma.user_slots.count({
      where: { usersId: { not: null } },
    });

    console.log(`  • Users: ${finalUsers}`);
    console.log(`  • Social accounts: ${finalSocialAccounts}`);
    console.log(
      `  • Draft threads with new relationships: ${finalDraftsWithNewRel}`
    );
    console.log(
      `  • User slots with new relationships: ${finalSlotsWithNewRel}`
    );

    if (finalUsers === 29 && finalSocialAccounts >= 29) {
      console.log("\n🎉 PRODUCTION MIGRATION COMPLETED SUCCESSFULLY! ✅");
      console.log(
        "🔄 Your database now supports multi-platform authentication!"
      );
    } else {
      console.log(
        "\n⚠️  Migration completed but numbers don't match expected. Please verify."
      );
    }
  } catch (error) {
    console.error("\n💥 MIGRATION FAILED:", error);
  } finally {
    await prisma.$disconnect();
  }
}

simpleMigration();
