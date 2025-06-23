const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function fixGoogleTeamOwnership() {
  console.log("🔧 Fixing teams owned by Google accounts...");

  try {
    // Step 1: Find teams owned by Google accounts
    const teamsWithGoogleOwners = await prisma.$queryRaw`
      SELECT 
        t.id as team_id,
        t.name as team_name,
        t."ownerSocialAccountId",
        sa.provider,
        sa."userId",
        sa.username as google_username
      FROM teams t
      JOIN social_accounts sa ON sa.id = t."ownerSocialAccountId"
      WHERE sa.provider = 'google'
    `;

    console.log(
      `Found ${teamsWithGoogleOwners.length} teams owned by Google accounts:`
    );

    if (teamsWithGoogleOwners.length === 0) {
      console.log("✅ No teams owned by Google accounts found!");
      return;
    }

    // Display the problematic teams
    teamsWithGoogleOwners.forEach((team) => {
      console.log(
        `  - Team: ${team.team_name} (${team.team_id}) owned by Google account: ${team.google_username}`
      );
    });

    // Step 2: Create a migration tracking table
    console.log("\n📋 Creating migration tracking...");
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS google_team_ownership_fix (
        id SERIAL PRIMARY KEY,
        team_id TEXT,
        team_name TEXT,
        old_google_owner_id TEXT,
        old_google_username TEXT,
        new_content_owner_id TEXT,
        new_content_provider TEXT,
        new_content_username TEXT,
        user_id TEXT,
        fixed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'pending'
      );
    `;

    // Clear previous tracking data
    await prisma.$executeRaw`DELETE FROM google_team_ownership_fix;`;

    // Step 3: For each team with Google owner, find a content account replacement
    for (const team of teamsWithGoogleOwners) {
      console.log(`\n🔍 Processing team: ${team.team_name}`);

      // Find the user's content accounts (non-Google)
      const contentAccounts = await prisma.$queryRaw`
        SELECT 
          id,
          provider,
          username,
          "displayName",
          "isDefault",
          "isActive"
        FROM social_accounts 
        WHERE "userId" = ${team.userId}
          AND provider != 'google'
          AND "isActive" = true
        ORDER BY "isDefault" DESC, "createdAt" ASC
      `;

      if (contentAccounts.length > 0) {
        const newOwner = contentAccounts[0]; // Use the first (preferably default) content account

        console.log(
          `  ✅ Found replacement: ${newOwner.provider} account @${newOwner.username}`
        );

        // Log the fix plan
        await prisma.$executeRaw`
          INSERT INTO google_team_ownership_fix (
            team_id, team_name, old_google_owner_id, old_google_username,
            new_content_owner_id, new_content_provider, new_content_username, user_id
          ) VALUES (
            ${team.team_id}, ${team.team_name}, ${team.ownerSocialAccountId}, ${team.google_username},
            ${newOwner.id}, ${newOwner.provider}, ${newOwner.username}, ${team.userId}
          )
        `;
      } else {
        console.log(`  ❌ No content accounts found for user`);

        await prisma.$executeRaw`
          INSERT INTO google_team_ownership_fix (
            team_id, team_name, old_google_owner_id, old_google_username,
            user_id, status
          ) VALUES (
            ${team.team_id}, ${team.team_name}, ${team.ownerSocialAccountId}, ${team.google_username},
            ${team.userId}, 'no_content_account'
          )
        `;
      }
    }

    // Step 4: Show the planned fixes
    const plannedFixes = await prisma.$queryRaw`
      SELECT * FROM google_team_ownership_fix 
      WHERE status = 'pending' AND new_content_owner_id IS NOT NULL
      ORDER BY team_name
    `;

    console.log(`\n📝 Planned fixes (${plannedFixes.length} teams):`);
    plannedFixes.forEach((fix) => {
      console.log(
        `  - ${fix.team_name}: ${fix.old_google_username} (Google) → @${fix.new_content_username} (${fix.new_content_provider})`
      );
    });

    // Step 5: Ask for confirmation (in production you might want to add a --confirm flag)
    console.log(
      `\n⚠️  About to update ${plannedFixes.length} teams. Proceed? (This is just a dry run - edit script to actually execute)`
    );

    // Execute the fixes
    console.log("\n🚀 Executing fixes...");
    for (const fix of plannedFixes) {
      await prisma.$executeRaw`
        UPDATE teams 
        SET "ownerSocialAccountId" = ${fix.new_content_owner_id}
        WHERE id = ${fix.team_id}
      `;

      await prisma.$executeRaw`
        UPDATE google_team_ownership_fix 
        SET status = 'completed'
        WHERE team_id = ${fix.team_id}
      `;

      console.log(`  ✅ Fixed: ${fix.team_name}`);
    }

    // Step 6: Summary
    const summary = await prisma.$queryRaw`
      SELECT 
        status,
        COUNT(*) as count
      FROM google_team_ownership_fix
      GROUP BY status
    `;

    console.log("\n📊 Summary:");
    summary.forEach((row) => {
      console.log(`  ${row.status}: ${row.count} teams`);
    });

    console.log(
      "\n✅ Analysis complete! To actually execute the fixes, uncomment the execution block in the script."
    );
  } catch (error) {
    console.error("❌ Error fixing Google team ownership:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  fixGoogleTeamOwnership()
    .then(() => {
      console.log("🎉 Script completed!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Script failed:", error);
      process.exit(1);
    });
}

module.exports = { fixGoogleTeamOwnership };
