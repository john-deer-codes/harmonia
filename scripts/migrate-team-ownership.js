const { PrismaClient } = require("@prisma/client");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();

async function runTeamOwnershipMigration() {
  console.log("🚀 Starting team ownership migration...");

  try {
    // Step 1: Add ownerSocialAccountId to teams table
    console.log("   Adding ownerSocialAccountId column to teams table...");
    await prisma.$executeRaw`
      ALTER TABLE teams 
      ADD COLUMN IF NOT EXISTS "ownerSocialAccountId" TEXT;
    `;

    // Step 2: Create index for the new field
    console.log("   Creating index for ownerSocialAccountId...");
    await prisma.$executeRaw`
      CREATE INDEX IF NOT EXISTS "teams_ownerSocialAccountId_idx" ON teams("ownerSocialAccountId");
    `;

    // Step 3: Create foreign key constraint for social account ownership (if it doesn't exist)
    console.log("   Adding foreign key constraint...");
    try {
      await prisma.$executeRaw`
        ALTER TABLE teams 
        ADD CONSTRAINT "teams_ownerSocialAccountId_fkey" 
        FOREIGN KEY ("ownerSocialAccountId") REFERENCES social_accounts(id) ON DELETE SET NULL;
      `;
    } catch (error) {
      if (error.message.includes("already exists")) {
        console.log("     Foreign key constraint already exists, skipping...");
      } else {
        throw error;
      }
    }

    // Step 4: Create temporary migration tracking table for team ownership
    console.log("   Creating migration tracking table...");
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS team_ownership_migration (
        id SERIAL PRIMARY KEY,
        team_id TEXT,
        old_owner_user_id TEXT,
        new_owner_social_account_id TEXT,
        migration_strategy TEXT DEFAULT 'default_account',
        migrated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;

    // Step 5: Clear any existing migration data for this run
    console.log("   Clearing existing migration data...");
    await prisma.$executeRaw`
      DELETE FROM team_ownership_migration;
    `;

    // Step 6: Migrate existing team ownership to default content social accounts (excluding Google)
    console.log("   Migrating existing team ownership...");
    const migrationResult = await prisma.$executeRaw`
      INSERT INTO team_ownership_migration (
        team_id,
        old_owner_user_id,
        new_owner_social_account_id
      )
      SELECT 
        t.id as team_id,
        t."newOwnerId" as old_owner_user_id,
        sa.id as new_owner_social_account_id
      FROM teams t
      LEFT JOIN social_accounts sa ON sa."userId" = t."newOwnerId" 
        AND sa."isDefault" = true 
        AND sa."isActive" = true
        AND sa.provider != 'google'  -- Exclude Google accounts from team ownership
      WHERE t."newOwnerId" IS NOT NULL 
        AND (t."ownerSocialAccountId" IS NULL OR t."ownerSocialAccountId" = '');
    `;

    console.log(`     Found ${migrationResult} teams to migrate...`);

    // Step 7: Update teams with new social account ownership
    console.log("   Updating teams with social account ownership...");
    const updateResult = await prisma.$executeRaw`
      UPDATE teams 
      SET "ownerSocialAccountId" = tom.new_owner_social_account_id
      FROM team_ownership_migration tom
      WHERE teams.id = tom.team_id 
        AND tom.new_owner_social_account_id IS NOT NULL
        AND (teams."ownerSocialAccountId" IS NULL OR teams."ownerSocialAccountId" = '');
    `;

    console.log(
      `     Updated ${updateResult} teams with social account ownership...`
    );

    // Verify the migration
    console.log("\n✅ Migration completed! Verifying results...");

    const results = await prisma.$queryRaw`
      SELECT 
        (SELECT COUNT(*) FROM teams WHERE "ownerSocialAccountId" IS NOT NULL) as teams_with_social_account_owners,
        (SELECT COUNT(*) FROM teams WHERE "newOwnerId" IS NOT NULL AND ("ownerSocialAccountId" IS NULL OR "ownerSocialAccountId" = '')) as teams_with_user_owners_only,
        (SELECT COUNT(*) FROM team_ownership_migration) as migration_records_created
    `;

    console.log("\n📊 Migration Results:");
    console.table(results);

    console.log("\n🎉 Team ownership migration completed successfully!");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runTeamOwnershipMigration()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { runTeamOwnershipMigration };
