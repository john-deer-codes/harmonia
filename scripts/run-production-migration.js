const { PrismaClient } = require("@prisma/client");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();

async function executeSQLFile(filePath, description) {
  console.log(`🔄 ${description}...`);

  try {
    const sqlContent = fs.readFileSync(filePath, "utf8");

    // Better SQL parsing - handle comments and multiline statements
    const lines = sqlContent.split("\n");
    let currentStatement = "";
    const statements = [];

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Skip empty lines and comments
      if (!trimmedLine || trimmedLine.startsWith("--")) {
        continue;
      }

      currentStatement += " " + trimmedLine;

      // Check if statement ends with semicolon
      if (trimmedLine.endsWith(";")) {
        statements.push(currentStatement.trim().slice(0, -1)); // Remove semicolon
        currentStatement = "";
      }
    }

    // Add any remaining statement
    if (currentStatement.trim()) {
      statements.push(currentStatement.trim());
    }

    let successCount = 0;

    for (const statement of statements) {
      if (!statement) continue;

      try {
        if (statement.toLowerCase().trim().startsWith("select")) {
          // For SELECT statements, use queryRaw
          const result = await prisma.$queryRawUnsafe(statement);
          if (result && result.length > 0) {
            console.log("   📊 Query result:", result);
          }
        } else {
          // For other statements, use executeRaw
          const result = await prisma.$executeRawUnsafe(statement);
          successCount++;
        }
      } catch (error) {
        console.error(
          `   ⚠️  Statement failed: ${statement.substring(0, 50)}...`
        );
        console.error(`   ❌ Error: ${error.message}`);
        // Don't throw here, continue with next statement
      }
    }

    console.log(
      `   ✅ ${description} completed (${successCount} statements executed)`
    );
    return true;
  } catch (error) {
    console.error(`   ❌ Error in ${description}:`, error.message);
    throw error;
  }
}

async function verifyMigration() {
  console.log("\n🔍 Verifying migration results...");

  try {
    // Check users created
    const usersCount = await prisma.users.count();
    console.log(`  • Users created: ${usersCount}`);

    // Check social accounts created
    const socialAccountsCount = await prisma.social_accounts.count();
    console.log(`  • Social accounts created: ${socialAccountsCount}`);

    // Check mapping table
    try {
      const mappingResult =
        await prisma.$queryRaw`SELECT COUNT(*) as count FROM migration_user_mapping`;
      console.log(`  • User mappings: ${mappingResult[0].count}`);
    } catch (error) {
      console.log(`  • User mappings: table does not exist yet`);
    }

    // Check key relationship migrations
    try {
      const draftThreadsResult = await prisma.$queryRaw`
        SELECT 
          COUNT(*) as total,
          COUNT("usersId") as migrated_relationships
        FROM draft_threads
      `;
      console.log(
        `  • draft_threads: ${draftThreadsResult[0].total} total, ${draftThreadsResult[0].migrated_relationships} migrated`
      );
    } catch (error) {
      console.log(`  • draft_threads: could not verify (${error.message})`);
    }

    // Sample social accounts
    if (socialAccountsCount > 0) {
      const sampleAccounts = await prisma.social_accounts.findMany({
        take: 3,
        include: {
          user: {
            select: {
              email: true,
            },
          },
        },
      });

      console.log("\n📋 Sample migrated accounts:");
      sampleAccounts.forEach((account, i) => {
        console.log(
          `  ${i + 1}. @${account.username} (${account.provider}) → ${account.user.email}`
        );
      });
    }

    return true;
  } catch (error) {
    console.error("❌ Verification failed:", error);
    return false;
  }
}

async function runProductionMigration() {
  const startTime = Date.now();

  console.log("🚨 PRODUCTION MIGRATION STARTING 🚨\n");
  console.log(`⏰ Start time: ${new Date().toISOString()}\n`);

  try {
    // Step 1: Migration 001 - Create users from tokens
    await executeSQLFile(
      "migrations/001_create_users_from_tokens.sql",
      "Migration 001: Create users from tokens"
    );

    // Verify step 1
    const usersCount = await prisma.users.count();
    console.log(`   📊 Users created: ${usersCount}`);

    // Step 2: Migration 002 - Create social accounts
    await executeSQLFile(
      "migrations/002_create_social_accounts.sql",
      "Migration 002: Create social accounts"
    );

    // Verify step 2
    const socialAccountsCount = await prisma.social_accounts.count();
    console.log(`   📊 Social accounts created: ${socialAccountsCount}`);

    // Step 3: Migration 003 - Migrate relationships
    await executeSQLFile(
      "migrations/003_migrate_relationships.sql",
      "Migration 003: Migrate relationships"
    );

    // Step 4: Final verification
    const verificationSuccess = await verifyMigration();

    if (verificationSuccess) {
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      console.log(`\n🎉 PRODUCTION MIGRATION COMPLETED SUCCESSFULLY! ✅`);
      console.log(`⏱️  Total time: ${duration} seconds`);
      console.log(`📅 Completed at: ${new Date().toISOString()}`);
    } else {
      throw new Error("Migration verification failed");
    }
  } catch (error) {
    console.error("\n💥 PRODUCTION MIGRATION FAILED:", error);
    console.error(
      "\n⚠️  To rollback, run: node scripts/rollback-production.js"
    );
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run migration
runProductionMigration();
