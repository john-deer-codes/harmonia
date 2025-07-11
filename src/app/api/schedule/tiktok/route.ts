// // app/api/schedule/tiktok/route.ts
// import { getCurrentUser } from "@/lib/session";
// import { NextRequest, NextResponse } from "next/server";
// import { prismaDb } from "@/lib/db/prisma_service";
// import { scheduledPostsService } from "@/lib/db/services";
// import { TeamRole } from "@/types/drafts";

// interface ScheduleRequest {
//   content: {
//     id: string;
//     socialAccountId: string;
//     provider: string;
//     videoUrl: string; // Base64 data URL or remote publicly accessible URL of video (mp4)
//     caption: string; // Caption text (max 150 characters)
//     teamId?: string;
//   };
//   scheduledFor: string; // ISO string
//   metadata?: {
//     staggerSettings?: {
//       enabled: boolean;
//       intervalType: "minutes" | "hours" | "days";
//       intervalValue: number;
//       randomizeOffset: boolean;
//       maxOffset: number;
//       startImmediately?: boolean;
//     };
//     crossPostingSettings?: {
//       enabled: boolean;
//       selectedTeams: string[];
//     };
//   };
// }

// export async function POST(request: NextRequest) {
//   try {
//     // 1. Get user session
//     const user = await getCurrentUser();

//     if (!user?.user?.id) {
//       return NextResponse.json(
//         { error: "Not authenticated. Please log in." },
//         { status: 401 }
//       );
//     }

//     // 2. Parse the schedule request
//     const data: ScheduleRequest = await request.json();
//     const { content, scheduledFor, metadata } = data;

//     if (!content || content.provider !== "tiktok") {
//       return NextResponse.json(
//         { error: "Invalid content or provider. Expected TikTok content." },
//         { status: 400 }
//       );
//     }

//     if (!scheduledFor) {
//       return NextResponse.json(
//         { error: "scheduledFor date is required" },
//         { status: 400 }
//       );
//     }

//     const scheduledDate = new Date(scheduledFor);
//     if (isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
//       return NextResponse.json(
//         { error: "Invalid scheduledFor date. Must be a future date." },
//         { status: 400 }
//       );
//     }

//     if (!content.videoUrl || !content.caption?.trim()) {
//       return NextResponse.json(
//         { error: "Video URL and caption are required for TikTok posts" },
//         { status: 400 }
//       );
//     }

//     // Validate caption length
//     if (content.caption.length > 150) {
//       return NextResponse.json(
//         { error: "Caption must be 150 characters or less" },
//         { status: 400 }
//       );
//     }

//     // 3. Determine which TikTok account and validate permissions
//     let targetSocialAccount: any;

//     if (content.teamId) {
//       // Team-based scheduling: Validate permissions

//       // Get user's social accounts
//       const userSocialAccounts = await prismaDb.social_accounts.findMany({
//         where: {
//           userId: user.user.id,
//           isActive: true,
//           provider: { not: "google" },
//         },
//         select: { id: true },
//       });

//       if (userSocialAccounts.length === 0) {
//         return NextResponse.json(
//           {
//             error: "No social accounts found. Please connect a social account.",
//           },
//           { status: 403 }
//         );
//       }

//       // Check team permissions
//       const teamMemberships = await prismaDb.team_members.findMany({
//         where: {
//           teamId: content.teamId,
//           socialAccountId: { in: userSocialAccounts.map((sa: any) => sa.id) },
//         },
//         include: {
//           team: {
//             include: {
//               owner: true, // Get the team's owner social account
//             },
//           },
//         },
//       });

//       if (teamMemberships.length === 0) {
//         return NextResponse.json(
//           { error: "You don't have access to this team." },
//           { status: 403 }
//         );
//       }

//       // Check if user has permission to schedule content
//       const hasSchedulePermission = teamMemberships.some((membership: any) => {
//         const roleHierarchy = {
//           [TeamRole.owner]: 7,
//           [TeamRole.manager]: 6,
//           [TeamRole.admin]: 5,
//           [TeamRole.editor]: 4,
//           [TeamRole.reviewer]: 3,
//           [TeamRole.creator]: 2,
//           [TeamRole.viewer]: 1,
//         };

//         // Users need at least 'creator' role to schedule content
//         return (
//           roleHierarchy[membership.role as TeamRole] >=
//             roleHierarchy[TeamRole.creator] ||
//           membership.canPublishDirectly ||
//           membership.canScheduleContent
//         );
//       });

//       if (!hasSchedulePermission) {
//         return NextResponse.json(
//           {
//             error:
//               "You don't have permission to schedule content for this team.",
//           },
//           { status: 403 }
//         );
//       }

//       // Use the team owner's TikTok account for scheduling
//       const team = teamMemberships[0].team;
//       if (!team.owner || team.owner.provider !== "tiktok") {
//         return NextResponse.json(
//           { error: "Team owner doesn't have a TikTok account connected." },
//           { status: 400 }
//         );
//       }

//       targetSocialAccount = team.owner;
//     } else {
//       // Personal scheduling: Use the user's own TikTok account

//       if (content.socialAccountId) {
//         const specifiedAccount = await prismaDb.social_accounts.findFirst({
//           where: {
//             id: content.socialAccountId,
//             userId: user.user.id,
//             provider: "tiktok",
//             isActive: true,
//           },
//         });

//         if (!specifiedAccount) {
//           return NextResponse.json(
//             { error: "Specified TikTok account not found or access denied." },
//             { status: 403 }
//           );
//         }

//         targetSocialAccount = specifiedAccount;
//       } else {
//         // Use default TikTok account
//         const defaultAccount = await prismaDb.social_accounts.findFirst({
//           where: {
//             userId: user.user.id,
//             provider: "tiktok",
//             isDefault: true,
//             isActive: true,
//           },
//         });

//         if (!defaultAccount) {
//           return NextResponse.json(
//             {
//               error: "No default TikTok account found. Please connect TikTok.",
//             },
//             { status: 401 }
//           );
//         }

//         targetSocialAccount = defaultAccount;
//       }
//     }

//     // 4. Prepare draft content
//     const draftContent = {
//       videoUrl: content.videoUrl,
//       caption: content.caption.slice(0, 150), // Ensure max length
//       provider: "tiktok",
//       teamId: content.teamId,
//       socialAccountId: targetSocialAccount.id,
//     };

//     // 5. Create draft with scheduling information
//     const draft = await prismaDb.drafts.create({
//       data: {
//         content: draftContent,
//         status: "scheduled",
//         scheduledFor: scheduledDate,
//         socialAccountId: targetSocialAccount.id,
//         teamId: content.teamId || null,
//         requiresApproval: false, // Can be configurable based on team settings
//         metadata: metadata || {},
//       },
//       include: {
//         socialAccount: {
//           select: {
//             id: true,
//             username: true,
//             displayName: true,
//             provider: true,
//           },
//         },
//         team: {
//           select: {
//             id: true,
//             name: true,
//           },
//         },
//       },
//     });

//     // 6. Schedule cross-posting if enabled
//     if (
//       metadata?.crossPostingSettings?.enabled &&
//       metadata.crossPostingSettings.selectedTeams?.length > 0
//     ) {
//       try {
//         // Create additional drafts for each selected team
//         for (const teamId of metadata.crossPostingSettings.selectedTeams) {
//           if (teamId === content.teamId) continue; // Skip the current team

//           // Get the team's owner account for cross-posting
//           const crossPostTeam = await prismaDb.teams.findFirst({
//             where: { id: teamId },
//             include: { owner: true },
//           });

//           if (
//             crossPostTeam?.owner &&
//             crossPostTeam.owner.provider === "tiktok"
//           ) {
//             await prismaDb.drafts.create({
//               data: {
//                 content: {
//                   ...draftContent,
//                   teamId: teamId,
//                   socialAccountId: crossPostTeam.owner.id,
//                 },
//                 status: "scheduled",
//                 scheduledFor: scheduledDate,
//                 socialAccountId: crossPostTeam.owner.id,
//                 teamId: teamId,
//                 requiresApproval: false,
//                 metadata: {
//                   ...metadata,
//                   crossPostedFrom: draft.id,
//                 },
//                 createdBy: user.user.id,
//                 updatedBy: user.user.id,
//               },
//             });
//           }
//         }
//       } catch (crossPostError) {
//         console.error("Error creating cross-posted drafts:", crossPostError);
//         // Don't fail the main request
//       }
//     }

//     // 7. Log the scheduled content for analytics
//     try {
//       console.log(
//         `Successfully scheduled TikTok video for ${scheduledDate.toISOString()}`
//       );
//     } catch (logError) {
//       console.error("Error logging scheduled content:", logError);
//     }

//     return NextResponse.json({
//       success: true,
//       draft: {
//         id: draft.id,
//         scheduledFor: draft.scheduledFor,
//         status: draft.status,
//         socialAccount: draft.socialAccount,
//         team: draft.team,
//         crossPosts: metadata?.crossPostingSettings?.selectedTeams?.length || 0,
//         captionLength: content.caption.length,
//         hasVideo: !!content.videoUrl,
//       },
//     });
//   } catch (error: any) {
//     console.error("Error scheduling TikTok post:", error);

//     let errorMessage = "Failed to schedule TikTok post";
//     let statusCode = 500;

//     if (error.message?.includes("authentication")) {
//       errorMessage = "Authentication issue. Please log in again.";
//       statusCode = 401;
//     } else if (error.message?.includes("permission")) {
//       errorMessage = "You don't have permission to schedule content.";
//       statusCode = 403;
//     } else if (error.code === "P2002") {
//       errorMessage = "A post is already scheduled for this exact time.";
//       statusCode = 409;
//     }

//     return NextResponse.json({ error: errorMessage }, { status: statusCode });
//   }
// }
