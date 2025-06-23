const { PrismaClient } = require("@prisma/client");
const fs = require("fs");

const prisma = new PrismaClient();

async function rollbackProduction() {
  console.log("🚨 PRODUCTION ROLLBACK STARTING 🚨\n");
  console.log(`⏰ Start time: ${new Date().toISOString()}\n`);

  try {
    console.log("🔄 Executing rollback...");

    const rollbackSQL = fs.readFileSync("migrations/rollback.sql", "utf8");

    // Split SQL content and execute each statement
    const statements = rollbackSQL
      .split(";")
      .map((stmt) => stmt.trim())
      .filter((stmt) => stmt.length > 0 && !stmt.startsWith("--"));

    for (const statement of statements) {
      if (statement.toLowerCase().includes("select")) {
        const result = await prisma.$queryRawUnsafe(statement);
        if (result && result.length > 0) {
          console.log("   📊 Rollback verification:", result);
        }
      } else {
        await prisma.$executeRawUnsafe(statement);
      }
    }

    console.log("\n🔍 Verifying rollback...");

    // Verify rollback
    const usersCount = await prisma.users.count();
    const socialAccountsCount = await prisma.social_accounts.count();
    const userTokensCount = await prisma.user_tokens.count();

    console.log(`  • users remaining: ${usersCount}`);
    console.log(`  • social_accounts remaining: ${socialAccountsCount}`);
    console.log(`  • user_tokens preserved: ${userTokensCount}`);

    if (usersCount === 0 && socialAccountsCount === 0 && userTokensCount > 0) {
      console.log("\n✅ PRODUCTION ROLLBACK COMPLETED SUCCESSFULLY!");
      console.log("🔄 Your application should now work with the legacy system");
    } else {
      console.log(
        "\n⚠️  Rollback may not be complete. Please verify manually."
      );
    }
  } catch (error) {
    console.error("\n💥 ROLLBACK FAILED:", error);
    console.error("⚠️  Manual intervention may be required");
  } finally {
    await prisma.$disconnect();
  }
}

rollbackProduction();
