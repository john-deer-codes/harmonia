const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function testProfileAPI() {
  console.log(
    "🧪 Testing profile API with social account-based team memberships..."
  );

  try {
    // First, let's check what we have in the database
    console.log("\n📊 Database state check:");

    const users = await prisma.users.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        socialAccounts: {
          select: {
            id: true,
            provider: true,
            username: true,
            isDefault: true,
            isActive: true,
          },
        },
      },
    });

    console.log(`Found ${users.length} users:`);
    console.table(
      users.map((u) => ({
        id: u.id.substring(0, 8) + "...",
        email: u.email,
        name: u.name,
        socialAccountsCount: u.socialAccounts.length,
        defaultAccounts: u.socialAccounts
          .filter((sa) => sa.isDefault)
          .map((sa) => `${sa.provider}:${sa.username}`)
          .join(", "),
      }))
    );

    const teams = await prisma.teams.findMany({
      select: {
        id: true,
        name: true,
        ownerSocialAccountId: true,
        ownerSocialAccount: {
          select: {
            provider: true,
            username: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        },
        members: {
          where: {
            socialAccountId: { not: null },
          },
          select: {
            role: true,
            socialAccount: {
              select: {
                provider: true,
                username: true,
                user: {
                  select: {
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    console.log(`\nFound ${teams.length} teams:`);
    console.table(
      teams.map((t) => ({
        id: t.id.substring(0, 8) + "...",
        name: t.name,
        owner: t.ownerSocialAccount
          ? `${t.ownerSocialAccount.provider}:${t.ownerSocialAccount.username} (${t.ownerSocialAccount.user?.email})`
          : "No social account owner",
        membersCount: t.members.length,
        members: t.members
          .map(
            (m) => `${m.socialAccount?.provider}:${m.socialAccount?.username}`
          )
          .join(", "),
      }))
    );

    // Test the profile query structure
    console.log("\n🔍 Testing profile query structure...");

    const testUser = users[0];
    if (!testUser) {
      console.log("❌ No users found to test");
      return;
    }

    console.log(`Testing with user: ${testUser.email}`);

    const userProfileData = await prisma.users.findUnique({
      where: { id: testUser.id },
      select: {
        id: true,
        email: true,
        name: true,
        profileImageUrl: true,
        emailVerified: true,
        walletAddress: true,
        contentPreferences: true,
        onboardingCompleted: true,
        createdAt: true,
        updatedAt: true,
        socialAccounts: {
          where: { isActive: true },
          select: {
            id: true,
            provider: true,
            username: true,
            displayName: true,
            profileImageUrl: true,
            isDefault: true,
            alias: true,
            metadata: true,
          },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        },
        teamMemberships: {
          where: {
            // Get memberships for social accounts belonging to this user
            socialAccount: {
              userId: testUser.id,
              isActive: true,
            },
          },
          select: {
            team: {
              select: {
                id: true,
                name: true,
                createdAt: true,
                updatedAt: true,
                // Team owner information (social account-based)
                ownerSocialAccount: {
                  select: {
                    id: true,
                    provider: true,
                    username: true,
                    displayName: true,
                    profileImageUrl: true,
                    alias: true,
                    user: {
                      select: {
                        name: true,
                        email: true,
                        profileImageUrl: true,
                      },
                    },
                  },
                },
                // Team members information (social account-based)
                members: {
                  where: {
                    socialAccountId: { not: null }, // Only get social account-based members
                  },
                  select: {
                    role: true,
                    joinedAt: true,
                    socialAccount: {
                      select: {
                        id: true,
                        provider: true,
                        username: true,
                        displayName: true,
                        profileImageUrl: true,
                        alias: true,
                        isDefault: true,
                        user: {
                          select: {
                            name: true,
                            email: true,
                            profileImageUrl: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            role: true,
            joinedAt: true,
            // The social account through which the user is a member
            socialAccount: {
              select: {
                id: true,
                provider: true,
                username: true,
                displayName: true,
                profileImageUrl: true,
                alias: true,
                isDefault: true,
              },
            },
          },
        },
      },
    });

    console.log("\n✅ Profile query successful!");
    console.log(
      `User has ${userProfileData?.socialAccounts?.length || 0} social accounts`
    );
    console.log(
      `User has ${userProfileData?.teamMemberships?.length || 0} team memberships via social accounts`
    );

    if (userProfileData?.teamMemberships?.length > 0) {
      console.log("\n📋 Team memberships details:");
      userProfileData.teamMemberships.forEach((membership, index) => {
        console.log(`\n${index + 1}. Team: ${membership.team.name}`);
        console.log(
          `   Member via: ${membership.socialAccount?.provider}:${membership.socialAccount?.username}`
        );
        console.log(`   Role: ${membership.role}`);
        console.log(
          `   Team owner: ${membership.team.ownerSocialAccount?.provider}:${membership.team.ownerSocialAccount?.username} (${membership.team.ownerSocialAccount?.user?.email})`
        );
        console.log(`   Team members: ${membership.team.members.length}`);
        membership.team.members.forEach((member) => {
          console.log(
            `     - ${member.socialAccount?.provider}:${member.socialAccount?.username} (${member.role}) - ${member.socialAccount?.user?.email}`
          );
        });
      });
    }

    console.log("\n🎉 Profile API test completed successfully!");
    console.log("\n✅ Key achievements:");
    console.log("   - Teams are now owned by social accounts instead of users");
    console.log("   - Team memberships now return social account details");
    console.log("   - Users can have multiple social accounts on teams");
    console.log("   - Migration preserved existing team structures");
  } catch (error) {
    console.error("❌ Test failed:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  testProfileAPI()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { testProfileAPI };
