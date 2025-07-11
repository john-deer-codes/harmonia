// // app/api/schedule/route.ts
// import { getCurrentUser } from "@/lib/session";
// import { NextRequest, NextResponse } from "next/server";
// import { prismaDb } from "@/lib/db/prisma_service";
// import {
//   scheduledPostsService,
//   masterSchedulingService,
// } from "@/lib/db/services";

// // GET - Retrieve scheduled drafts
// export async function GET(request: NextRequest) {
//   try {
//     const user = await getCurrentUser();

//     if (!user?.user?.id) {
//       return NextResponse.json(
//         { error: "Not authenticated. Please log in." },
//         { status: 401 }
//       );
//     }

//     const url = new URL(request.url);
//     const teamId = url.searchParams.get("teamId");
//     const provider = url.searchParams.get("provider");
//     const status = url.searchParams.get("status") || "scheduled";
//     const limit = parseInt(url.searchParams.get("limit") || "50");
//     const includeStats = url.searchParams.get("includeStats") === "true";

//     // Build where clause
//     const whereClause: any = {
//       status: status,
//       scheduledFor: {
//         gte: new Date(), // Only future scheduled posts
//       },
//     };

//     // Add filters
//     if (provider) {
//       whereClause.content = {
//         path: ["provider"],
//         equals: provider,
//       };
//     }

//     if (teamId) {
//       whereClause.teamId = teamId;
//     } else {
//       // Personal posts - get user's social accounts and filter by those
//       const userSocialAccounts = await prismaDb.social_accounts.findMany({
//         where: {
//           userId: user.user.id,
//           isActive: true,
//         },
//         select: { id: true },
//       });

//       whereClause.OR = [
//         { socialAccountId: { in: userSocialAccounts.map((sa) => sa.id) } },
//         { createdBy: user.user.id },
//       ];
//     }

//     // Get scheduled drafts
//     const scheduledDrafts = await prismaDb.drafts.findMany({
//       where: whereClause,
//       include: {
//         socialAccount: {
//           select: {
//             id: true,
//             username: true,
//             displayName: true,
//             provider: true,
//             profileImageUrl: true,
//           },
//         },
//         team: {
//           select: {
//             id: true,
//             name: true,
//           },
//         },
//       },
//       orderBy: {
//         scheduledFor: "asc",
//       },
//       take: limit,
//     });

//     // Get statistics if requested
//     let stats = null;
//     if (includeStats) {
//       const now = new Date();
//       const endOfDay = new Date();
//       endOfDay.setHours(23, 59, 59, 999);

//       const endOfWeek = new Date();
//       endOfWeek.setDate(now.getDate() + (7 - now.getDay()));
//       endOfWeek.setHours(23, 59, 59, 999);

//       const todayCount = await prismaDb.drafts.count({
//         where: {
//           ...whereClause,
//           scheduledFor: {
//             gte: now,
//             lte: endOfDay,
//           },
//         },
//       });

//       const thisWeekCount = await prismaDb.drafts.count({
//         where: {
//           ...whereClause,
//           scheduledFor: {
//             gte: now,
//             lte: endOfWeek,
//           },
//         },
//       });

//       stats = {
//         today: todayCount,
//         thisWeek: thisWeekCount,
//         total: scheduledDrafts.length,
//       };
//     }

//     return NextResponse.json({
//       success: true,
//       drafts: scheduledDrafts,
//       stats: stats,
//       count: scheduledDrafts.length,
//     });
//   } catch (error: any) {
//     console.error("Error fetching scheduled drafts:", error);
//     return NextResponse.json(
//       { error: "Failed to fetch scheduled drafts" },
//       { status: 500 }
//     );
//   }
// }

// // PUT - Update scheduled draft (change time, metadata, etc.)
// export async function PUT(request: NextRequest) {
//   try {
//     const user = await getCurrentUser();

//     if (!user?.user?.id) {
//       return NextResponse.json(
//         { error: "Not authenticated. Please log in." },
//         { status: 401 }
//       );
//     }

//     const data = await request.json();
//     const { draftId, scheduledFor, metadata } = data;

//     if (!draftId) {
//       return NextResponse.json(
//         { error: "draftId is required" },
//         { status: 400 }
//       );
//     }

//     // Verify user has permission to update this draft
//     const draft = await prismaDb.drafts.findFirst({
//       where: {
//         id: draftId,
//         status: "scheduled",
//       },
//       include: {
//         socialAccount: true,
//         team: {
//           include: {
//             members: {
//               where: {
//                 socialAccount: {
//                   userId: user.user.id,
//                 },
//               },
//             },
//           },
//         },
//       },
//     });

//     if (!draft) {
//       return NextResponse.json(
//         { error: "Scheduled draft not found" },
//         { status: 404 }
//       );
//     }

//     // Check permissions
//     const hasPermission =
//       draft.createdBy === user.user.id || // Creator
//       draft.socialAccount.userId === user.user.id || // Account owner
//       (draft.team?.members && draft.team.members.length > 0); // Team member

//     if (!hasPermission) {
//       return NextResponse.json(
//         { error: "You don't have permission to update this draft" },
//         { status: 403 }
//       );
//     }

//     // Validate new scheduled time if provided
//     let newScheduledDate;
//     if (scheduledFor) {
//       newScheduledDate = new Date(scheduledFor);
//       if (isNaN(newScheduledDate.getTime()) || newScheduledDate <= new Date()) {
//         return NextResponse.json(
//           { error: "Invalid scheduledFor date. Must be a future date." },
//           { status: 400 }
//         );
//       }
//     }

//     // Update the draft
//     const updatedDraft = await prismaDb.drafts.update({
//       where: { id: draftId },
//       data: {
//         ...(newScheduledDate && { scheduledFor: newScheduledDate }),
//         ...(metadata && { metadata }),
//         updatedBy: user.user.id,
//         updatedAt: new Date(),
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

//     return NextResponse.json({
//       success: true,
//       draft: updatedDraft,
//       message: "Schedule updated successfully",
//     });
//   } catch (error: any) {
//     console.error("Error updating scheduled draft:", error);
//     return NextResponse.json(
//       { error: "Failed to update scheduled draft" },
//       { status: 500 }
//     );
//   }
// }

// // DELETE - Cancel scheduled draft
// export async function DELETE(request: NextRequest) {
//   try {
//     const user = await getCurrentUser();

//     if (!user?.user?.id) {
//       return NextResponse.json(
//         { error: "Not authenticated. Please log in." },
//         { status: 401 }
//       );
//     }

//     const url = new URL(request.url);
//     const draftId = url.searchParams.get("draftId");

//     if (!draftId) {
//       return NextResponse.json(
//         { error: "draftId is required" },
//         { status: 400 }
//       );
//     }

//     // Verify user has permission to cancel this draft
//     const draft = await prismaDb.drafts.findFirst({
//       where: {
//         id: draftId,
//         status: "scheduled",
//       },
//       include: {
//         socialAccount: true,
//         team: {
//           include: {
//             members: {
//               where: {
//                 socialAccount: {
//                   userId: user.user.id,
//                 },
//               },
//             },
//           },
//         },
//       },
//     });

//     if (!draft) {
//       return NextResponse.json(
//         { error: "Scheduled draft not found" },
//         { status: 404 }
//       );
//     }

//     // Check permissions
//     const hasPermission =
//       draft.createdBy === user.user.id || // Creator
//       draft.socialAccount.userId === user.user.id || // Account owner
//       (draft.team?.members && draft.team.members.length > 0); // Team member

//     if (!hasPermission) {
//       return NextResponse.json(
//         { error: "You don't have permission to cancel this draft" },
//         { status: 403 }
//       );
//     }

//     // Cancel the scheduled draft by changing status to draft
//     const cancelledDraft = await prismaDb.drafts.update({
//       where: { id: draftId },
//       data: {
//         status: "draft",
//         scheduledFor: null,
//         updatedBy: user.user.id,
//         updatedAt: new Date(),
//       },
//     });

//     // Also cancel any related staggered posts
//     await prismaDb.staggered_posts.updateMany({
//       where: {
//         draftId: draftId,
//         status: "pending",
//       },
//       data: {
//         status: "cancelled",
//         updatedAt: new Date(),
//       },
//     });

//     return NextResponse.json({
//       success: true,
//       message: "Schedule cancelled successfully",
//       draftId: cancelledDraft.id,
//     });
//   } catch (error: any) {
//     console.error("Error cancelling scheduled draft:", error);
//     return NextResponse.json(
//       { error: "Failed to cancel scheduled draft" },
//       { status: 500 }
//     );
//   }
// }
