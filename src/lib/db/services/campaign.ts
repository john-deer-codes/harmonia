// import { PrismaClient } from "@prisma/client";
// import { v4 as uuidv4 } from "uuid";

// export interface CampaignData {
//   id: string;
//   twitterId: string;
//   name: string;
//   description: string;
//   contentGuidelines?: string;
//   budget: number;
//   startDate: string;
//   endDate: string;
//   tags?: string[];
//   campaignType: string;
//   maxCreators: number;
//   baseFee: number;
//   enablePerformanceBonus: boolean;
//   engagementMetrics?: any[];
//   minFollowers: number;
//   audienceType?: string;
//   preferredTimezone?: string;
//   creatorCategories?: string[];
//   verifiedOnly: boolean;
//   exclusivity: boolean;
//   exclusivityDays?: number;
//   contentApproval: boolean;
//   maxRevisions: number;
//   requireProof: boolean;
//   restrictContentTypes: boolean;
//   allowedContentTypes?: string[];
//   configHash: string;
//   blockchainCampaignId?: string;
//   teamId?: string;
//   status?: string;
// }

// export interface CampaignApplication {
//   id?: string;
//   campaignId: string;
//   creatorId: string;
//   status?: string;
//   pitch?: string;
//   mediaLinks?: string[];
//   engagementStats?: any;
// }

// export interface CampaignCreator {
//   id?: string;
//   campaignId: string;
//   creatorId: string;
//   status?: string;
//   agreedBaseFee: number;
//   contractAddress?: string;
// }

// export interface CampaignContent {
//   id?: string;
//   campaignId: string;
//   creatorId: string;
//   type: string;
//   status?: string;
//   content?: any;
//   mediaMetadata?: any;
//   tweetIds?: string[];
//   transactionHash?: string;
//   engagementMetrics?: any;
//   paymentAmount?: number;
//   paymentTxHash?: string;
// }

// export interface PrismaCampaignService {
//   createCampaign(data: CampaignData): Promise<string>;
//   getCampaignById(id: string): Promise<any | null>;
//   getUserCampaigns(twitterId: string): Promise<any[]>;
//   getAvailableCampaigns(filters?: {
//     minPayment?: number;
//     categories?: string[];
//     contentTypes?: string[];
//     audienceType?: string;
//     minFollowers?: number;
//   }): Promise<any[]>;
//   updateCampaignStatus(id: string, status: string): Promise<void>;
//   updateBlockchainId(id: string, blockchainId: string): Promise<void>;
//   createApplication(data: CampaignApplication): Promise<string>;
//   getApplicationsByUserId(userId: string): Promise<any[]>;
//   getApplicationsByCampaignId(campaignId: string): Promise<any[]>;
//   updateApplicationStatus(
//     id: string,
//     status: string,
//     reviewedBy: string
//   ): Promise<void>;
//   createApprovedCreator(data: CampaignCreator): Promise<string>;
//   getCampaignCreators(campaignId: string): Promise<any[]>;
//   createContent(data: CampaignContent): Promise<string>;
//   getCampaignContent(
//     campaignId: string,
//     filters?: { status?: string; creatorId?: string }
//   ): Promise<any[]>;
//   getContentById(id: string): Promise<any | null>;
//   updateContentStatus(
//     id: string,
//     status: string,
//     metadata?: any
//   ): Promise<void>;
// }

// export function createCampaignService(
//   prisma: PrismaClient
// ): PrismaCampaignService {
//   return {
//     async createCampaign(data: CampaignData): Promise<string> {
//       const now = new Date().toISOString();

//       // Convert arrays to JSON strings for database storage
//       const tagsJson = data.tags ? JSON.stringify(data.tags) : null;
//       const engagementMetricsJson = data.engagementMetrics
//         ? JSON.stringify(data.engagementMetrics)
//         : null;
//       const creatorCategoriesJson = data.creatorCategories
//         ? JSON.stringify(data.creatorCategories)
//         : null;
//       const allowedContentTypesJson = data.allowedContentTypes
//         ? JSON.stringify(data.allowedContentTypes)
//         : null;

//       // Create the campaign in the database
//       const campaign = await prisma.campaigns.create({
//         data: {
//           id: data.id,
//           twitterId: data.twitterId,
//           name: data.name,
//           description: data.description,
//           contentGuidelines: data.contentGuidelines,
//           budget: data.budget,
//           startDate: data.startDate,
//           endDate: data.endDate,
//           tags: tagsJson,
//           campaignType: data.campaignType,
//           maxCreators: data.maxCreators,
//           baseFee: data.baseFee,
//           enablePerformanceBonus: data.enablePerformanceBonus,
//           engagementMetrics: engagementMetricsJson,
//           minFollowers: data.minFollowers,
//           audienceType: data.audienceType,
//           preferredTimezone: data.preferredTimezone,
//           creatorCategories: creatorCategoriesJson,
//           verifiedOnly: data.verifiedOnly,
//           exclusivity: data.exclusivity,
//           exclusivityDays: data.exclusivityDays,
//           contentApproval: data.contentApproval,
//           maxRevisions: data.maxRevisions,
//           requireProof: data.requireProof,
//           restrictContentTypes: data.restrictContentTypes,
//           allowedContentTypes: allowedContentTypesJson,
//           configHash: data.configHash,
//           blockchainCampaignId: data.blockchainCampaignId,
//           teamId: data.teamId,
//           status: data.status || "active",
//           createdAt: now,
//           updatedAt: now,
//         },
//       });

//       return campaign.id;
//     },

//     async getCampaignById(id: string): Promise<any | null> {
//       const campaign = await prisma.campaigns.findUnique({
//         where: { id },
//       });

//       if (!campaign) {
//         return null;
//       }

//       // Parse JSON strings back to arrays
//       const tags = campaign.tags ? JSON.parse(campaign.tags) : [];
//       const engagementMetrics = campaign.engagementMetrics
//         ? JSON.parse(campaign.engagementMetrics)
//         : [];
//       const creatorCategories = campaign.creatorCategories
//         ? JSON.parse(campaign.creatorCategories)
//         : [];
//       const allowedContentTypes = campaign.allowedContentTypes
//         ? JSON.parse(campaign.allowedContentTypes)
//         : [];

//       // Get counts for applications, approved creators, and content
//       const [applicationCount, approvedCreatorCount, contentCount] =
//         await Promise.all([
//           prisma.campaign_applications.count({
//             where: { campaignId: id },
//           }),
//           prisma.campaign_creators.count({
//             where: { campaignId: id },
//           }),
//           prisma.campaign_content.count({
//             where: { campaignId: id },
//           }),
//         ]);

//       return {
//         ...campaign,
//         tags,
//         engagementMetrics,
//         creatorCategories,
//         allowedContentTypes: campaign.restrictContentTypes
//           ? allowedContentTypes
//           : undefined,
//         applicationCount,
//         approvedCreatorCount,
//         contentCount,
//       };
//     },

//     async getUserCampaigns(twitterId: string): Promise<any[]> {
//       const campaigns = await prisma.campaigns.findMany({
//         where: {
//           twitterId,
//         },
//         orderBy: {
//           createdAt: "desc",
//         },
//       });

//       // Transform campaign data
//       return Promise.all(
//         campaigns.map(async (campaign) => {
//           // Parse JSON strings back to arrays
//           const tags = campaign.tags ? JSON.parse(campaign.tags) : [];
//           const engagementMetrics = campaign.engagementMetrics
//             ? JSON.parse(campaign.engagementMetrics)
//             : [];
//           const creatorCategories = campaign.creatorCategories
//             ? JSON.parse(campaign.creatorCategories)
//             : [];
//           const allowedContentTypes = campaign.allowedContentTypes
//             ? JSON.parse(campaign.allowedContentTypes)
//             : [];

//           // Get counts for applications, approved creators, and content
//           const [applicationCount, approvedCreatorCount, contentCount] =
//             await Promise.all([
//               prisma.campaign_applications.count({
//                 where: { campaignId: campaign.id },
//               }),
//               prisma.campaign_creators.count({
//                 where: { campaignId: campaign.id },
//               }),
//               prisma.campaign_content.count({
//                 where: { campaignId: campaign.id },
//               }),
//             ]);

//           return {
//             ...campaign,
//             tags,
//             engagementMetrics,
//             creatorCategories,
//             allowedContentTypes: campaign.restrictContentTypes
//               ? allowedContentTypes
//               : undefined,
//             applicationCount,
//             approvedCreatorCount,
//             contentCount,
//           };
//         })
//       );
//     },

//     async getAvailableCampaigns(filters?: {
//       minPayment?: number;
//       categories?: string[];
//       contentTypes?: string[];
//       audienceType?: string;
//       minFollowers?: number;
//     }): Promise<any[]> {
//       const now = new Date().toISOString();

//       // Build the where clause based on filters
//       const where: any = {
//         status: "active",
//         // Only get campaigns that haven't ended
//         endDate: {
//           gte: now,
//         },
//       };

//       if (filters?.minPayment) {
//         where.baseFee = {
//           gte: filters.minPayment,
//         };
//       }

//       if (filters?.minFollowers) {
//         where.minFollowers = {
//           lte: filters.minFollowers, // Creator has at least the required followers
//         };
//       }

//       const campaigns = await prisma.campaigns.findMany({
//         where,
//         orderBy: {
//           createdAt: "desc",
//         },
//       });

//       // Transform and filter campaigns based on complex criteria
//       const enrichedAndFilteredCampaigns = campaigns
//         .map((campaign) => {
//           // Parse JSON strings back to arrays
//           const tags = campaign.tags ? JSON.parse(campaign.tags) : [];
//           const engagementMetrics = campaign.engagementMetrics
//             ? JSON.parse(campaign.engagementMetrics)
//             : [];
//           const creatorCategories = campaign.creatorCategories
//             ? JSON.parse(campaign.creatorCategories)
//             : [];
//           const allowedContentTypes = campaign.allowedContentTypes
//             ? JSON.parse(campaign.allowedContentTypes)
//             : [];

//           return {
//             ...campaign,
//             tags,
//             engagementMetrics,
//             creatorCategories,
//             allowedContentTypes: campaign.restrictContentTypes
//               ? allowedContentTypes
//               : undefined,
//           };
//         })
//         .filter((campaign) => {
//           // Apply complex filters
//           if (filters?.categories && filters.categories.length > 0) {
//             // Check if any of the requested categories match the campaign categories
//             const campaignCats = campaign.creatorCategories || [];
//             if (!filters.categories.some((cat) => campaignCats.includes(cat))) {
//               return false;
//             }
//           }

//           if (
//             filters?.contentTypes &&
//             filters.contentTypes.length > 0 &&
//             campaign.restrictContentTypes
//           ) {
//             // For restricted campaigns, ensure the content types match
//             const allowedTypes = campaign.allowedContentTypes || [];
//             if (
//               !filters.contentTypes.some((type) => allowedTypes.includes(type))
//             ) {
//               return false;
//             }
//           }

//           if (
//             filters?.audienceType &&
//             campaign.audienceType &&
//             campaign.audienceType !== "global" &&
//             campaign.audienceType !== filters.audienceType
//           ) {
//             return false;
//           }

//           return true;
//         });

//       return enrichedAndFilteredCampaigns;
//     },

//     async updateCampaignStatus(id: string, status: string): Promise<void> {
//       await prisma.campaigns.update({
//         where: { id },
//         data: {
//           status,
//           updatedAt: new Date().toISOString(),
//         },
//       });
//     },

//     async updateBlockchainId(id: string, blockchainId: string): Promise<void> {
//       await prisma.campaigns.update({
//         where: { id },
//         data: {
//           blockchainCampaignId: blockchainId,
//           updatedAt: new Date().toISOString(),
//         },
//       });
//     },

//     async createApplication(data: CampaignApplication): Promise<string> {
//       const now = new Date().toISOString();

//       // Convert arrays to JSON strings
//       const mediaLinksJson = data.mediaLinks
//         ? JSON.stringify(data.mediaLinks)
//         : null;
//       const engagementStatsJson = data.engagementStats
//         ? JSON.stringify(data.engagementStats)
//         : null;

//       const application = await prisma.campaign_applications.create({
//         data: {
//           id: data.id || uuidv4(),
//           campaignId: data.campaignId,
//           creatorId: data.creatorId,
//           status: data.status || "pending",
//           pitch: data.pitch,
//           mediaLinks: mediaLinksJson,
//           engagementStats: engagementStatsJson,
//           createdAt: now,
//           updatedAt: now,
//         },
//       });

//       return application.id;
//     },

//     async getApplicationsByUserId(userId: string): Promise<any[]> {
//       const applications = await prisma.campaign_applications.findMany({
//         where: { creatorId: userId },
//         orderBy: { createdAt: "desc" },
//       });

//       return applications.map((app) => ({
//         ...app,
//         mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
//         engagementStats: app.engagementStats
//           ? JSON.parse(app.engagementStats)
//           : null,
//       }));
//     },

//     async getApplicationsByCampaignId(campaignId: string): Promise<any[]> {
//       const applications = await prisma.campaign_applications.findMany({
//         where: { campaignId },
//         orderBy: { createdAt: "desc" },
//       });

//       return applications.map((app) => ({
//         ...app,
//         mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
//         engagementStats: app.engagementStats
//           ? JSON.parse(app.engagementStats)
//           : null,
//       }));
//     },

//     async updateApplicationStatus(
//       id: string,
//       status: string,
//       reviewedBy: string
//     ): Promise<void> {
//       const now = new Date().toISOString();

//       // Update application status
//       await prisma.campaign_applications.update({
//         where: { id },
//         data: {
//           status,
//           reviewedAt: now,
//           reviewedBy,
//           updatedAt: now,
//         },
//       });

//       // If approved, create a creator record
//       if (status === "approved") {
//         const application = await prisma.campaign_applications.findUnique({
//           where: { id },
//         });

//         if (!application) {
//           throw new Error("Application not found");
//         }

//         const campaign = await prisma.campaigns.findUnique({
//           where: { id: application.campaignId },
//         });

//         if (!campaign) {
//           throw new Error("Campaign not found");
//         }

//         await this.createApprovedCreator({
//           campaignId: application.campaignId,
//           creatorId: application.creatorId,
//           agreedBaseFee: campaign.baseFee,
//         });
//       }
//     },

//     async createApprovedCreator(data: CampaignCreator): Promise<string> {
//       const now = new Date().toISOString();

//       const creator = await prisma.campaign_creators.create({
//         data: {
//           id: data.id || uuidv4(),
//           campaignId: data.campaignId,
//           creatorId: data.creatorId,
//           status: data.status || "active",
//           agreedBaseFee: data.agreedBaseFee,
//           contractAddress: data.contractAddress,
//           createdAt: now,
//           updatedAt: now,
//         },
//       });

//       return creator.id;
//     },

//     async getCampaignCreators(campaignId: string): Promise<any[]> {
//       const creators = await prisma.campaign_creators.findMany({
//         where: { campaignId },
//         orderBy: { createdAt: "desc" },
//       });

//       // Get content count for each creator
//       return Promise.all(
//         creators.map(async (creator) => {
//           const contentCount = await prisma.campaign_content.count({
//             where: { creatorId: creator.id },
//           });

//           return {
//             ...creator,
//             contentCount,
//           };
//         })
//       );
//     },

//     async createContent(data: CampaignContent): Promise<string> {
//       const now = new Date().toISOString();

//       // Convert objects to JSON strings
//       const contentJson = data.content ? JSON.stringify(data.content) : null;
//       const mediaMetadataJson = data.mediaMetadata
//         ? JSON.stringify(data.mediaMetadata)
//         : null;
//       const tweetIdsJson = data.tweetIds ? JSON.stringify(data.tweetIds) : null;
//       const engagementMetricsJson = data.engagementMetrics
//         ? JSON.stringify(data.engagementMetrics)
//         : null;

//       // Create content record
//       const content = await prisma.campaign_content.create({
//         data: {
//           id: data.id || uuidv4(),
//           campaignId: data.campaignId,
//           creatorId: data.creatorId,
//           type: data.type,
//           status: data.status || "pending_approval",
//           content: contentJson,
//           mediaMetadata: mediaMetadataJson,
//           tweetIds: tweetIdsJson,
//           transactionHash: data.transactionHash,
//           engagementMetrics: engagementMetricsJson,
//           paymentAmount: data.paymentAmount,
//           paymentTxHash: data.paymentTxHash,
//           createdAt: now,
//           updatedAt: now,
//         },
//       });

//       return content.id;
//     },

//     async getCampaignContent(
//       campaignId: string,
//       filters?: {
//         status?: string;
//         creatorId?: string;
//       }
//     ): Promise<any[]> {
//       // Build where clause
//       const where: any = { campaignId };

//       if (filters?.status) {
//         where.status = filters.status;
//       }

//       if (filters?.creatorId) {
//         where.creatorId = filters.creatorId;
//       }

//       const contentItems = await prisma.campaign_content.findMany({
//         where,
//         orderBy: { createdAt: "desc" },
//       });

//       // Transform content data
//       return contentItems.map((item) => ({
//         ...item,
//         content: item.content ? JSON.parse(item.content) : null,
//         mediaMetadata: item.mediaMetadata
//           ? JSON.parse(item.mediaMetadata)
//           : null,
//         tweetIds: item.tweetIds ? JSON.parse(item.tweetIds) : [],
//         engagementMetrics: item.engagementMetrics
//           ? JSON.parse(item.engagementMetrics)
//           : null,
//       }));
//     },

//     async getContentById(id: string): Promise<any | null> {
//       const content = await prisma.campaign_content.findUnique({
//         where: { id },
//       });

//       if (!content) {
//         return null;
//       }

//       // Transform content data
//       return {
//         ...content,
//         content: content.content ? JSON.parse(content.content) : null,
//         mediaMetadata: content.mediaMetadata
//           ? JSON.parse(content.mediaMetadata)
//           : null,
//         tweetIds: content.tweetIds ? JSON.parse(content.tweetIds) : [],
//         engagementMetrics: content.engagementMetrics
//           ? JSON.parse(content.engagementMetrics)
//           : null,
//       };
//     },

//     async updateContentStatus(
//       id: string,
//       status: string,
//       metadata?: any
//     ): Promise<void> {
//       const now = new Date().toISOString();

//       const updateData: any = {
//         status,
//         updatedAt: now,
//       };

//       // Add additional fields based on status and metadata
//       if (status === "published") {
//         updateData.publishedAt = now;

//         if (metadata?.tweetIds) {
//           updateData.tweetIds = JSON.stringify(metadata.tweetIds);
//         }

//         if (metadata?.transactionHash) {
//           updateData.transactionHash = metadata.transactionHash;
//         }
//       }

//       if (metadata?.engagementMetrics) {
//         updateData.engagementMetrics = JSON.stringify(
//           metadata.engagementMetrics
//         );
//       }

//       if (metadata?.paymentAmount) {
//         updateData.paymentAmount = metadata.paymentAmount;
//       }

//       if (metadata?.paymentTxHash) {
//         updateData.paymentTxHash = metadata.paymentTxHash;
//       }

//       // Update content record
//       await prisma.campaign_content.update({
//         where: { id },
//         data: updateData,
//       });
//     },
//   };
// }
