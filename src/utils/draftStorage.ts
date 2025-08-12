// /lib/storage/draftStorage.ts
import Dexie, { Table } from "dexie";
import { Content, ContentPost } from "@/types/drafts";

// Import the original interface
export interface UserDetails {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  verified: boolean;
  verifiedType: string | null;
  subscriptionType?: string;
  email?: string;
  emailVerified?: boolean;
  walletAddress?: string;
  timezone?: string;
  contentPreferences?: any;
  teamMemberships?: any[];
  followerCount: number;
  engagementRate: number;
  cachedAt?: number;
  socialAccounts?: any[];
  socialAccountTeamMemberships?: any[];
}

// Core data structures with proper versioning
interface StoredContent extends Content {
  version: number;
  lastModified: number; // Unix timestamp for precise comparison
  isDirty: boolean; // Tracks if local changes exist
  syncStatus: "synced" | "pending" | "failed" | "conflict";
}

interface StoredUserDetails extends UserDetails {
  userId: string; // Primary key (same as id, but for indexing)
  cachedAt: number; // When this data was cached
}

interface CurrentUser {
  id: string; // Always "current"
  userId: string; // Points to the current user
}

interface SyncOperation {
  id: string; // content id
  type: "content";
  operation: "create" | "update" | "delete";
  timestamp: number;
  attempts: number;
  lastAttempt?: number;
  priority: number; // Higher = more important
}

// Conversation data structures
interface ChatMessage {
  id: string;
  content: string;
  isAI: boolean;
  type: "text" | "angle_selection" | "full_tweet" | "angle_samples";
  angles?: any[];
  selectedAngle?: any;
  expanded?: boolean;
  samples?: any[];
  selectedAngleLabel?: string;
}

interface StoredConversation {
  id: string; // UUID
  userId: string;
  socialAccountId: string;
  teamId: string | null;
  title: string;
  createdAt: number; // Unix timestamp
  updatedAt: number; // Unix timestamp
  messages: ChatMessage[];
  metadata?: any;
}

// Database class
class DraftDatabase extends Dexie {
  contents!: Table<StoredContent>;
  userDetails!: Table<StoredUserDetails>;
  currentUser!: Table<CurrentUser>;
  syncQueue!: Table<SyncOperation>;
  conversations!: Table<StoredConversation>;

  constructor() {
    super("HelmDraftDatabase");

    this.version(8).stores({
      contents:
        "id, socialAccountId, provider, status, lastModified, isDirty, syncStatus, teamId",
      userDetails: "userId, cachedAt",
      currentUser: "id",
      syncQueue: "id, timestamp, priority, attempts",
      conversations: "id, userId, socialAccountId, teamId, createdAt, updatedAt",
    });
  }
}

// Main storage service - single source of truth
export class DraftStorage {
  private static instance: DraftStorage;
  private db: DraftDatabase;
  private currentUserId: string | null = null;
  private changeListeners: Set<() => void> = new Set();

  private constructor() {
    this.db = new DraftDatabase();
    this.initialize();
  }

  static getInstance(): DraftStorage {
    if (!DraftStorage.instance) {
      DraftStorage.instance = new DraftStorage();
    }
    return DraftStorage.instance;
  }

  private async initialize() {
    // Load current user on startup
    const currentUser = await this.db.currentUser.get("current");
    this.currentUserId = currentUser?.userId || null;
  }

  // ================== User Management ==================

  async setCurrentUser(
    userId: string,
    userDetails: UserDetails
  ): Promise<void> {
    await this.db.transaction(
      "rw",
      this.db.userDetails,
      this.db.currentUser,
      async () => {
        // Save user details
        const storedDetails: StoredUserDetails = {
          ...userDetails,
          userId: userDetails.id, // Ensure userId matches the id
          cachedAt: Date.now(),
        };
        await this.db.userDetails.put(storedDetails);

        // Set as current user
        await this.db.currentUser.put({
          id: "current",
          userId: userDetails.id,
        });
      }
    );

    this.currentUserId = userId;
    this.notifyListeners();
  }

  async getCurrentUserId(): Promise<string | null> {
    if (!this.currentUserId) {
      const user = await this.db.currentUser.get("current");
      this.currentUserId = user?.userId || null;
    }
    return this.currentUserId;
  }

  async getUserDetails(): Promise<UserDetails | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const details = await this.db.userDetails.get(userId);
      if (details && Object.keys(details).length > 0) {
        // Remove storage-specific fields from the returned object
        const { userId: _, cachedAt: __, ...userDetails } = details;
        return userDetails;
      }
      return null;
    } catch (error) {
      console.error("Error getting user details:", error);
      return null;
    }
  }

  async saveUserDetails(details: UserDetails): Promise<void> {
    try {
      if (!details.id) {
        throw new Error("User ID is required");
      }

      // Set this user as the current user and save details
      await this.setCurrentUser(details.id, details);
    } catch (error) {
      console.error("Error saving user details:", error);
      throw error;
    }
  }

  async logout(): Promise<void> {
    await this.db.currentUser.where("id").equals("current").delete();
    this.currentUserId = null;
    this.notifyListeners();
  }

  // ================== Core Content Operations ==================

  private createVersion(): number {
    return Date.now(); // Use timestamp as version for simplicity
  }

  // Get all content for current user
  async getContents(teamId?: string | null): Promise<Content[]> {
    const userId = this.currentUserId || "guest-user";
    if (!userId) return [];

    // Get user details to access social accounts
    const userDetails = await this.getUserDetails();
    if (!userDetails || !userDetails.socialAccounts) {
      console.warn("No user details or social accounts found");
      return [];
    }

    // console.log("🔍 getContents called with:", {
    //   teamId,
    //   userId,
    //   socialAccountsCount: userDetails.socialAccounts?.length,
    //   socialAccountTeamMembershipsCount:
    //     userDetails.socialAccountTeamMemberships?.length,
    // });

    // Get all social account IDs for this user
    const userSocialAccountIds = userDetails.socialAccounts.map(
      (acc) => acc.id
    );

    // Also include "guest" drafts for this user (temporary drafts before account connection)
    const allSocialAccountIds = [...userSocialAccountIds, "guest"];

    // console.log("🔍 User social account IDs:", userSocialAccountIds);

    // Get all content belonging to any of the user's social accounts or guest drafts
    const allUserContent = await this.db.contents
      .where("socialAccountId")
      .anyOf(allSocialAccountIds)
      .toArray();

    // console.log("🔍 Found content:", {
    //   totalContent: allUserContent.length,
    //   contentBySocialAccount: allUserContent.reduce(
    //     (acc, content) => {
    //       acc[content.socialAccountId] =
    //         (acc[content.socialAccountId] || 0) + 1;
    //       return acc;
    //     },
    //     {} as Record<string, number>
    //   ),
    // });

    let filteredContent = allUserContent;

    // Filter by team if specified
    if (teamId && teamId !== "all") {
      if (teamId === userId) {
        // Personal team - show content without teamId, with teamId === userId, or guest drafts
        filteredContent = allUserContent.filter(
          (content) =>
            !content.teamId ||
            content.teamId === userId ||
            content.socialAccountId === "guest"
        );
        // console.log("🔍 Personal team filter result:", filteredContent.length);
      } else {
        // Specific team - show content assigned to that team
        // For now, be more lenient and show any content assigned to this team
        // that belongs to any of the user's social accounts
        const socialAccountTeamMemberships =
          userDetails.socialAccountTeamMemberships || [];
        const teamMemberSocialAccountIds = socialAccountTeamMemberships
          .filter((membership) =>
            membership.teams.some((team: any) => team.id === teamId)
          )
          .map((membership) => membership.socialAccount.id);

        // console.log("🔍 Team filter:", {
        //   teamId,
        //   teamMemberSocialAccountIds,
        //   socialAccountTeamMemberships,
        //   userSocialAccountIds,
        // });

        // Show content that is either:
        // 1. Assigned to this team AND created by user's social accounts, OR
        // 2. Assigned to this team AND the user has team membership data suggesting access
        filteredContent = allUserContent.filter((content) => {
          // Content must be assigned to the selected team
          if (content.teamId !== teamId) {
            return false;
          }

          // If the content's socialAccountId is one of the user's accounts or a guest draft, include it
          if (
            userSocialAccountIds.includes(content.socialAccountId) ||
            content.socialAccountId === "guest"
          ) {
            // console.log("🔍 Content included - user's social account:", {
            //   contentId: content.id,
            //   contentSocialAccountId: content.socialAccountId,
            //   userSocialAccountIds,
            // });
            return true;
          }

          // If we have specific team membership data, use it
          if (teamMemberSocialAccountIds.length > 0) {
            const included = teamMemberSocialAccountIds.includes(
              content.socialAccountId
            );
            // console.log("🔍 Content team membership check:", {
            //   contentId: content.id,
            //   contentSocialAccountId: content.socialAccountId,
            //   teamMemberSocialAccountIds,
            //   included,
            // });
            return included;
          }

          // If no team membership data but content is assigned to this team
          // and belongs to user's social accounts or is a guest draft, include it (fallback)
          const fallbackIncluded =
            userSocialAccountIds.includes(content.socialAccountId) ||
            content.socialAccountId === "guest";
          // console.log("🔍 Content fallback check:", {
          //   contentId: content.id,
          //   contentSocialAccountId: content.socialAccountId,
          //   userSocialAccountIds,
          //   fallbackIncluded,
          // });
          return fallbackIncluded;
        });

        // console.log("🔍 Team filter result:", filteredContent.length);
      }
    } else {
      // console.log(
      //   "🔍 No team filter applied, showing all content:",
      //   allUserContent.length
      // );
    }

    const result = filteredContent.map((stored) => {
      const clean = this.stripStorageFields(stored);
      // Defensive: ensure posts is always an object with a platform key
      if (!clean.posts || typeof clean.posts !== "object") {
        clean.posts = { twitter: [] };
      }
      if (Array.isArray(clean.posts)) {
        clean.posts = { twitter: clean.posts };
      }
      return clean;
    });
    // console.log("🔍 Final result:", result.length, "items");
    return result;
  }

  // Get single content
  async getContent(contentId: string): Promise<Content | null> {
    const stored = await this.db.contents.get({ id: contentId });
    if (!stored) return null;
    const clean = this.stripStorageFields(stored);
    // Defensive: ensure posts is always an object with a platform key
    if (!clean.posts || typeof clean.posts !== "object") {
      clean.posts = { twitter: [] };
    }
    if (Array.isArray(clean.posts)) {
      clean.posts = { twitter: clean.posts };
    }
    return clean;
  }

  // ================== Write Operations ==================

  async saveContent(content: Content, immediate = false): Promise<void> {
    // console.log("🔍 saveContent called with:", {
    //   contentId: content.id,
    //   socialAccountId: content.socialAccountId,
    //   teamId: content.teamId,
    //   status: content.status,
    //   immediate,
    //   currentLastSaved: content.lastSaved,
    //   stackTrace: new Error().stack?.split("\n")[1], // Show where this was called from
    // });

    const now = Date.now();

    // Fetch existing content (if any)
    const existing = await this.db.contents.get({ id: content.id });
    let shouldUpdateLastSaved = immediate;

    if (!immediate && existing) {
      // Compare content fields (excluding lastSaved, version, etc.)
      const fieldsToCompare = [
        "posts",
        "status",
        "slotId",
        "tags",
        "campaignId",
        "teamId",
        "scheduledFor",
        "requiresApproval",
        "checklist",
        "metadata",
      ];
      shouldUpdateLastSaved = fieldsToCompare.some(
        (field) =>
          JSON.stringify((existing as any)[field]) !==
          JSON.stringify((content as any)[field])
      );
    }

    const updatedContent: Content = {
      ...content,
      lastSaved: shouldUpdateLastSaved
        ? new Date().toISOString()
        : content.lastSaved || existing?.lastSaved || new Date().toISOString(),
    };

    const stored: StoredContent = {
      ...updatedContent,
      version: this.createVersion(),
      lastModified: now,
      isDirty: true,
      syncStatus: "pending",
    };

    await this.db.transaction(
      "rw",
      this.db.contents,
      this.db.syncQueue,
      async () => {
        await this.db.contents.put(stored);

        // Determine the correct sync operation based on content status
        let operation: "create" | "update" | "delete" = "update";
        if (content.status === "deleted") {
          operation = "delete";
        } else if (!existing) {
          operation = "create";
        }

        // Queue for sync with the correct operation
        await this.queueSync(
          content.id,
          "content",
          operation,
          immediate ? 10 : 1
        );
      }
    );

    this.notifyListeners();
  }

  async deleteContent(contentId: string): Promise<void> {
    await this.db.transaction(
      "rw",
      this.db.contents,
      this.db.syncQueue,
      async () => {
        await this.db.contents.where({ id: contentId }).delete();
        await this.queueSync(contentId, "content", "delete", 10); // High priority
      }
    );

    this.notifyListeners();
  }

  // ================== Sync Management ==================

  private async queueSync(
    id: string,
    type: "content",
    operation: "create" | "update" | "delete",
    priority: number = 1
  ): Promise<void> {
    const syncOp: SyncOperation = {
      id,
      type,
      operation,
      timestamp: Date.now(),
      attempts: 0,
      priority,
    };

    // Replace existing sync operation for same item
    await this.db.syncQueue.where({ id }).delete();
    await this.db.syncQueue.put(syncOp);
  }

  async getPendingSyncs(): Promise<SyncOperation[]> {
    return await this.db.syncQueue
      .orderBy("priority")
      .reverse() // Higher priority first
      .toArray();
  }

  async markSyncComplete(id: string): Promise<void> {
    await this.db.transaction(
      "rw",
      this.db.contents,
      this.db.syncQueue,
      async () => {
        // Remove from sync queue
        await this.db.syncQueue.where({ id }).delete();

        // Mark content as synced and clean
        await this.db.contents.where({ id }).modify({
          isDirty: false,
          syncStatus: "synced",
        });
      }
    );
  }

  async markSyncFailed(id: string, incrementAttempts = true): Promise<void> {
    const now = Date.now();

    await this.db.transaction(
      "rw",
      this.db.contents,
      this.db.syncQueue,
      async () => {
        if (incrementAttempts) {
          await this.db.syncQueue.where({ id }).modify((op) => {
            op.attempts += 1;
            op.lastAttempt = now;
          });
        }

        await this.db.contents.where({ id }).modify({ syncStatus: "failed" });
      }
    );
  }

  // ================== Utility Methods ==================

  private stripStorageFields(stored: StoredContent): Content {
    const { version, lastModified, isDirty, syncStatus, ...clean } = stored;
    return clean;
  }

  // Subscribe to data changes
  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  private notifyListeners(): void {
    this.changeListeners.forEach((listener) => listener());
  }

  // Get sync status for UI
  async getSyncStatus(): Promise<{
    pending: number;
    failed: number;
    lastSync?: number;
  }> {
    const pending = await this.db.syncQueue.count();
    const failed = await this.db.syncQueue.where("attempts").above(0).count();

    // Get most recent successful sync
    const recentSynced = await this.db.contents
      .where("syncStatus")
      .equals("synced")
      .reverse()
      .sortBy("lastModified");

    const lastSync = recentSynced[0]?.lastModified;

    return { pending, failed, lastSync };
  }

  // ================== Conversation Management ==================

  // Generate UUID for conversations
  private generateConversationId(): string {
    return 'conv_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  // Save conversation to IndexedDB
  async saveConversation(
    conversationData: {
      id?: string;
      userId: string;
      socialAccountId: string;
      teamId: string | null;
      title: string;
      messages: ChatMessage[];
      metadata?: any;
    }
  ): Promise<string> {
    const now = Date.now();
    const conversationId = conversationData.id || this.generateConversationId();
    
    const storedConversation: StoredConversation = {
      id: conversationId,
      userId: conversationData.userId,
      socialAccountId: conversationData.socialAccountId,
      teamId: conversationData.teamId,
      title: conversationData.title,
      createdAt: conversationData.id ? 
        (await this.db.conversations.get(conversationId))?.createdAt || now : now,
      updatedAt: now,
      messages: conversationData.messages,
      metadata: conversationData.metadata,
    };

    await this.db.conversations.put(storedConversation);
    this.notifyListeners();
    return conversationId;
  }

  // Get conversations for current user, optionally filtered by socialAccountId and teamId
  async getConversations(
    userId: string,
    socialAccountId?: string,
    teamId?: string | null
  ): Promise<StoredConversation[]> {
    let query = this.db.conversations.where("userId").equals(userId);

    // Apply filters if provided
    const conversations = await query.toArray();
    
    return conversations.filter(conv => {
      if (socialAccountId && conv.socialAccountId !== socialAccountId) {
        return false;
      }
      if (teamId !== undefined && conv.teamId !== teamId) {
        return false;
      }
      return true;
    }).sort((a, b) => b.updatedAt - a.updatedAt); // Sort by most recent first
  }

  // Get single conversation by ID
  async getConversation(conversationId: string): Promise<StoredConversation | null> {
    return await this.db.conversations.get(conversationId) || null;
  }

  // Delete conversation
  async deleteConversation(conversationId: string): Promise<void> {
    await this.db.conversations.delete(conversationId);
    this.notifyListeners();
  }

  // Clear conversations for specific user/socialAccount/team combination
  async clearConversations(
    userId: string,
    socialAccountId?: string,
    teamId?: string | null
  ): Promise<void> {
    const conversations = await this.getConversations(userId, socialAccountId, teamId);
    const idsToDelete = conversations.map(conv => conv.id);
    await this.db.conversations.bulkDelete(idsToDelete);
    this.notifyListeners();
  }

  async clearUserData(): Promise<void> {
    const userId = this.currentUserId;
    if (!userId) return;

    await this.db.transaction(
      "rw",
      [
        this.db.contents,
        this.db.userDetails,
        this.db.currentUser,
        this.db.syncQueue,
        this.db.conversations,
      ],
      async () => {
        // Remove all content for this user
        await this.db.contents.where("socialAccountId").equals(userId).delete();
        await this.db.userDetails.where("userId").equals(userId).delete();

        // Clear current user reference
        await this.db.currentUser.where("id").equals("current").delete();

        // Clear sync queue for this user's content
        const userContents = await this.db.contents
          .where("socialAccountId")
          .equals(userId)
          .primaryKeys();

        await this.db.syncQueue
          .where("id")
          .anyOf([...userContents])
          .delete();

        // Clear all conversations for this user
        await this.db.conversations.where("userId").equals(userId).delete();
      }
    );

    this.currentUserId = null;
    this.notifyListeners();
  }
}

// Export singleton instance
export const draftStorage = DraftStorage.getInstance();
