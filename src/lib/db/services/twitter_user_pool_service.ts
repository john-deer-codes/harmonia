import { PrismaClient } from "@prisma/client";
import { TwitterApi } from "twitter-api-v2";

interface TwitterUser {
  id: string;
  username: string;
  name: string;
  profile_image_url?: string;
  verified: boolean;
  verified_type?: string;
  public_metrics?: {
    followers_count: number;
    following_count: number;
  };
}

export class PrismaTwitterUserPoolService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Sync a user's followers to the shared pool
   */
  async syncUserFollowers(
    v1Client: TwitterApi,
    userId: string,
    batchSize: number = 1000
  ): Promise<{ synced: number; errors: string[] }> {
    const errors: string[] = [];
    let synced = 0;
    let nextToken: string | undefined;

    try {
      // Clear existing followers for this user
      await this.prisma.user_connections.deleteMany({
        where: {
          user_id: userId,
          type: "follower",
        },
      });

      // Fetch all followers with pagination
      do {
        try {
          const result = await v1Client.v2.followers(userId, {
            max_results: Math.min(batchSize, 1000),
            pagination_token: nextToken,
            "user.fields": [
              "id",
              "name",
              "username",
              "verified",
              "verified_type",
              "profile_image_url",
              "public_metrics",
            ],
          });

          if (result.data && result.data.length > 0) {
            // Batch upsert users to the pool

            await this.upsertUsersToPool(
              result.data.map((user, _) => {
                return {
                  id: user.id,
                  username: user.username,
                  name: user.name,
                  profile_image_url: user.profile_banner_url || undefined,
                  verified: user.verified || false,
                  verified_type: user.verified_type,
                  public_metrics: {
                    followers_count: user.public_metrics?.followers_count || 0,
                    following_count: user.public_metrics?.following_count || 0,
                  },
                };
              })
            );
            // Create follower connections
            await this.createConnections(
              userId,
              result.data.map((user, _) => {
                return {
                  id: user.id,
                  username: user.username,
                  name: user.name,
                  profile_image_url: user.profile_banner_url || undefined,
                  verified: user.verified || false,
                  verified_type: user.verified_type,
                  public_metrics: {
                    followers_count: user.public_metrics?.followers_count || 0,
                    following_count: user.public_metrics?.following_count || 0,
                  },
                };
              }),
              "follower"
            );

            synced += result.data.length;
          }

          nextToken = result.meta.next_token;
        } catch (error) {
          errors.push(`Error fetching followers batch: ${error}`);
          break;
        }
      } while (nextToken);
    } catch (error) {
      errors.push(`Error syncing followers: ${error}`);
    }

    return { synced, errors };
  }

  /**
   * Sync a user's following to the shared pool
   */
  async syncUserFollowing(
    v1Client: TwitterApi,
    userId: string,
    batchSize: number = 1000
  ): Promise<{ synced: number; errors: string[] }> {
    const errors: string[] = [];
    let synced = 0;
    let nextToken: string | undefined;

    try {
      // Clear existing following for this user
      await this.prisma.user_connections.deleteMany({
        where: {
          user_id: userId,
          type: "following",
        },
      });

      // Fetch all following with pagination
      do {
        try {
          const result = await v1Client.v2.following(userId, {
            max_results: Math.min(batchSize, 1000),
            pagination_token: nextToken,
            "user.fields": [
              "id",
              "name",
              "username",
              "verified",
              "verified_type",
              "profile_image_url",
              "public_metrics",
            ],
          });

          if (result.data && result.data.length > 0) {
            // Batch upsert users to the pool
            await this.upsertUsersToPool(
              result.data.map((user, _) => {
                return {
                  id: user.id,
                  username: user.username,
                  name: user.name,
                  profile_image_url: user.profile_banner_url || undefined,
                  verified: user.verified || false,
                  verified_type: user.verified_type,
                  public_metrics: {
                    followers_count: user.public_metrics?.followers_count || 0,
                    following_count: user.public_metrics?.following_count || 0,
                  },
                };
              })
            );

            // Create following connections
            await this.createConnections(
              userId,
              result.data.map((user, _) => {
                return {
                  id: user.id,
                  username: user.username,
                  name: user.name,
                  profile_image_url: user.profile_banner_url || undefined,
                  verified: user.verified || false,
                  verified_type: user.verified_type,
                  public_metrics: {
                    followers_count: user.public_metrics?.followers_count || 0,
                    following_count: user.public_metrics?.following_count || 0,
                  },
                };
              }),
              "following"
            );

            synced += result.data.length;
          }

          nextToken = result.meta.next_token;
        } catch (error) {
          errors.push(`Error fetching following batch: ${error}`);
          break;
        }
      } while (nextToken);
    } catch (error) {
      errors.push(`Error syncing following: ${error}`);
    }

    return { synced, errors };
  }

  /**
   * Sync both followers and following for a user
   */
  async syncUserConnections(
    v1Client: TwitterApi,
    userId: string,
    batchSize: number = 1000
  ): Promise<{
    followers: { synced: number; errors: string[] };
    following: { synced: number; errors: string[] };
  }> {
    const followers = await this.syncUserFollowers(v1Client, userId, batchSize);
    const following = await this.syncUserFollowing(v1Client, userId, batchSize);

    return { followers, following };
  }

  /**
   * Get users for tagging (frontend cache sync)
   * Returns users updated since the given timestamp
   */
  async getUsersForTagging(
    sinceTimestamp?: Date,
    limit: number = 10000
  ): Promise<{
    users: Array<{
      id: string;
      username: string;
      name: string;
      profile_image_url?: string;
      verified: boolean;
      verified_type?: string;
    }>;
    lastUpdated: Date;
  }> {
    const whereClause = sinceTimestamp
      ? { updated_at: { gt: sinceTimestamp } }
      : {};

    const users = await this.prisma.twitter_users.findMany({
      where: whereClause,
      select: {
        id: true,
        username: true,
        name: true,
        profile_image_url: true,
        verified: true,
        verified_type: true,
        updated_at: true,
      },
      orderBy: {
        updated_at: "desc",
      },
      take: limit,
    });

    const lastUpdated =
      users.length > 0 ? users[0].updated_at : sinceTimestamp || new Date();

    return {
      users: users.map((user) => ({
        id: user.id,
        username: user.username,
        name: user.name,
        profile_image_url: user.profile_image_url ?? undefined,
        verified: user.verified,
        verified_type: user.verified_type ?? undefined,
      })),
      lastUpdated,
    };
  }

  /**
   * Search users in the pool for tagging
   */
  async searchUsersForTagging(
    query: string,
    limit: number = 50
  ): Promise<
    Array<{
      id: string;
      username: string;
      name: string;
      profile_image_url?: string;
      verified: boolean;
      verified_type?: string;
    }>
  > {
    const users = await this.prisma.twitter_users.findMany({
      where: {
        OR: [
          { username: { contains: query, mode: "insensitive" } },
          { name: { contains: query, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        username: true,
        name: true,
        profile_image_url: true,
        verified: true,
        verified_type: true,
      },
      orderBy: [
        { verified: "desc" }, // Verified users first
        { follower_count: "desc" }, // Then by follower count
      ],
      take: limit,
    });

    return users.map((user) => ({
      id: user.id,
      username: user.username,
      name: user.name,
      profile_image_url: user.profile_image_url ?? undefined,
      verified: user.verified,
      verified_type: user.verified_type ?? undefined,
    }));
  }

  /**
   * Get a user's followers from the pool
   */
  async getUserFollowers(
    userId: string,
    limit: number = 1000,
    offset: number = 0
  ): Promise<
    Array<{
      id: string;
      username: string;
      name: string;
      profile_image_url?: string;
      verified: boolean;
      verified_type?: string;
    }>
  > {
    const connections = await this.prisma.user_connections.findMany({
      where: {
        user_id: userId,
        type: "follower",
      },
      include: {
        connected_user: {
          select: {
            id: true,
            username: true,
            name: true,
            profile_image_url: true,
            verified: true,
            verified_type: true,
          },
        },
      },
      orderBy: {
        created_at: "desc",
      },
      skip: offset,
      take: limit,
    });

    return connections.map((conn) => ({
      ...conn.connected_user,
      profile_image_url: conn.connected_user.profile_image_url || undefined,
      verified_type: conn.connected_user.verified_type || undefined,
    }));
  }

  /**
   * Get a user's following from the pool
   */
  async getUserFollowing(
    userId: string,
    limit: number = 1000,
    offset: number = 0
  ): Promise<
    Array<{
      id: string;
      username: string;
      name: string;
      profile_image_url?: string;
      verified: boolean;
      verified_type?: string;
    }>
  > {
    const connections = await this.prisma.user_connections.findMany({
      where: {
        user_id: userId,
        type: "following",
      },
      include: {
        connected_user: {
          select: {
            id: true,
            username: true,
            name: true,
            profile_image_url: true,
            verified: true,
            verified_type: true,
          },
        },
      },
      orderBy: {
        created_at: "desc",
      },
      skip: offset,
      take: limit,
    });

    return connections.map((conn) => ({
      ...conn.connected_user,
      profile_image_url: conn.connected_user.profile_image_url || undefined,
      verified_type: conn.connected_user.verified_type || undefined,
    }));
  }

  /**
   * Get sync status for a user
   */
  async getUserSyncStatus(userId: string): Promise<{
    followerCount: number;
    followingCount: number;
    lastSyncAt?: Date;
  }> {
    const [followerCount, followingCount, lastConnection] = await Promise.all([
      this.prisma.user_connections.count({
        where: { user_id: userId, type: "follower" },
      }),
      this.prisma.user_connections.count({
        where: { user_id: userId, type: "following" },
      }),
      this.prisma.user_connections.findFirst({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
        select: { created_at: true },
      }),
    ]);

    return {
      followerCount,
      followingCount,
      lastSyncAt: lastConnection?.created_at,
    };
  }

  /**
   * Private helper: Upsert users to the shared pool
   */
  private async upsertUsersToPool(users: TwitterUser[]): Promise<void> {
    for (const user of users) {
      await this.prisma.twitter_users.upsert({
        where: { id: user.id },
        update: {
          username: user.username,
          name: user.name,
          profile_image_url: user.profile_image_url,
          verified: user.verified,
          verified_type: user.verified_type,
          follower_count: user.public_metrics?.followers_count || 0,
          following_count: user.public_metrics?.following_count || 0,
          updated_at: new Date(),
        },
        create: {
          id: user.id,
          username: user.username,
          name: user.name,
          profile_image_url: user.profile_image_url,
          verified: user.verified,
          verified_type: user.verified_type,
          follower_count: user.public_metrics?.followers_count || 0,
          following_count: user.public_metrics?.following_count || 0,
        },
      });
    }
  }

  /**
   * Private helper: Create user connections
   */
  private async createConnections(
    userId: string,
    users: TwitterUser[],
    type: "follower" | "following"
  ): Promise<void> {
    const connections = users.map((user) => ({
      user_id: userId,
      connected_id: user.id,
      type,
    }));

    // Use createMany for batch insert
    await this.prisma.user_connections.createMany({
      data: connections,
      skipDuplicates: true,
    });
  }
}

// Helper function to create the service with a singleton-like approach
export function createTwitterUserPoolService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaTwitterUserPoolService(client);
}
