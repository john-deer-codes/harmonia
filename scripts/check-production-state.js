const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function checkProductionState() {
  try {
    console.log("🔍 Checking Production Database State...\n");

    // Check user_tokens
    const userTokensCount = await prisma.user_tokens.count();
    const userTokensWithEmail = await prisma.user_tokens.count({
      where: {
        email: {
          not: null,
          not: "",
        },
      },
    });

    console.log("📊 Current State:");
    console.log(
      `  • user_tokens: ${userTokensCount} total, ${userTokensWithEmail} with email`
    );

    // Check new tables
    const usersCount = await prisma.users.count();
    const socialAccountsCount = await prisma.social_accounts.count();

    console.log(`  • users: ${usersCount}`);
    console.log(`  • social_accounts: ${socialAccountsCount}`);

    // Check if migration mapping table exists
    try {
      const mappingCount =
        await prisma.$queryRaw`SELECT COUNT(*) as count FROM migration_user_mapping`;
      console.log(`  • migration_user_mapping: ${mappingCount[0].count}`);
    } catch (error) {
      console.log(`  • migration_user_mapping: table does not exist`);
    }

    // Sample data from user_tokens
    if (userTokensCount > 0) {
      const sampleUsers = await prisma.user_tokens.findMany({
        take: 3,
        select: {
          userId: true,
          username: true,
          email: true,
          name: true,
        },
      });

      console.log("\n📋 Sample Users:");
      sampleUsers.forEach((user, i) => {
        console.log(
          `  ${i + 1}. @${user.username} (${user.name}) - ${user.email || "no email"}`
        );
      });
    }

    console.log("\n✅ Production state check complete");
  } catch (error) {
    console.error("❌ Error checking production state:", error);
  } finally {
    await prisma.$disconnect();
  }
}

checkProductionState();
