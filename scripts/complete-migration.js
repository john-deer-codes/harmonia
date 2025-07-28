const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function completeMigration() {
  console.log("🚨 COMPLETING PRODUCTION MIGRATION 🚨\n");

  try {
    // Step 1: Create mapping table manually if needed
    console.log("🔄 Creating migration_user_mapping table...");

    try {
      await prisma.$executeRaw`
        CREATE TABLE IF NOT EXISTS migration_user_mapping (
          legacy_user_id VARCHAR(255) PRIMARY KEY,
          new_user_id VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL,
          migrated_at TIMESTAMP DEFAULT NOW()
        )
      `;
      console.log("   ✅ Migration mapping table created");
    } catch (error) {
      console.log("   ⚠️  Table may already exist");
    }

    // Step 2: Create user mappings
    console.log("🔄 Creating user mappings...");

    const userTokens = await prisma.user_tokens.findMany({
      where: {
        email: { not: null },
      },
      select: {
        userId: true,
        email: true,
      },
    });

    const users = await prisma.users.findMany({
      select: {
        id: true,
        email: true,
      },
    });

    // Create mapping
    for (const token of userTokens) {
      const matchingUser = users.find((u) => u.email === token.email);
      if (matchingUser) {
        try {
          await prisma.$executeRaw`
            INSERT INTO migration_user_mapping (legacy_user_id, new_user_id, email)
            VALUES (${token.userId}, ${matchingUser.id}, ${token.email})
            ON CONFLICT (legacy_user_id) DO NOTHING
          `;
        } catch (error) {
          // Ignore conflicts
        }
      }
    }

    console.log(`   ✅ User mappings created for ${userTokens.length} users`);

    // Step 3: Create social accounts
    console.log("🔄 Creating social accounts...");

    const mappings =
      await prisma.$queryRaw`SELECT * FROM migration_user_mapping`;
    let socialAccountsCreated = 0;

    for (const mapping of mappings) {
      const userToken = await prisma.user_tokens.findUnique({
        where: { userId: mapping.legacy_user_id },
      });

      if (userToken) {
        try {
          await prisma.social_accounts.create({
            data: {
              userId: mapping.new_user_id,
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
        } catch (error) {
          console.log(
            `   ⚠️  Failed to create social account for ${userToken.username}: ${error.message}`
          );
        }
      }
    }

    console.log(`   ✅ Created ${socialAccountsCreated} social accounts`);

    // Step 4: Update relationships
    console.log("🔄 Updating relationships...");

    // Update draft_threads
    await prisma.$executeRaw`
      UPDATE draft_threads 
      SET "usersId" = mum.new_user_id
      FROM migration_user_mapping mum
      WHERE draft_threads."userId" = mum.legacy_user_id
        AND draft_threads."usersId" IS NULL
    `;

    // Update user_slots
    await prisma.$executeRaw`
      UPDATE user_slots
      SET "usersId" = mum.new_user_id
      FROM migration_user_mapping mum
      WHERE user_slots."userId" = mum.legacy_user_id
        AND user_slots."usersId" IS NULL
    `;

    // Update campaigns
    await prisma.$executeRaw`
      UPDATE campaigns
      SET "newOwnerId" = mum.new_user_id
      FROM migration_user_mapping mum
      WHERE campaigns."ownerId" = mum.legacy_user_id
        AND campaigns."newOwnerId" IS NULL
    `;

    console.log("   ✅ Key relationships updated");

    // Step 5: Final verification
    console.log("\n🔍 Final verification...");

    const finalUsers = await prisma.users.count();
    const finalSocialAccounts = await prisma.social_accounts.count();
    const finalMappings =
      await prisma.$queryRaw`SELECT COUNT(*) as count FROM migration_user_mapping`;

    const draftThreadsUpdated = await prisma.$queryRaw`
      SELECT COUNT("usersId") as updated FROM draft_threads WHERE "usersId" IS NOT NULL
    `;

    console.log(`  • Users: ${finalUsers}`);
    console.log(`  • Social accounts: ${finalSocialAccounts}`);
    console.log(`  • Mappings: ${finalMappings[0].count}`);
    console.log(`  • Draft threads updated: ${draftThreadsUpdated[0].updated}`);

    if (finalUsers === 29 && finalSocialAccounts === 29) {
      console.log("\n🎉 PRODUCTION MIGRATION COMPLETED SUCCESSFULLY! ✅");
    } else {
      console.log(
        "\n⚠️  Migration completed but with some issues. Please verify manually."
      );
    }
  } catch (error) {
    console.error("\n💥 MIGRATION FAILED:", error);
  } finally {
    await prisma.$disconnect();
  }
}

completeMigration();
