import { PrismaClient, EvergreenSelectionMode, Prisma } from "@prisma/client";

export interface EvergreenPost {
  id: string;
  poolId: string;
  draftId: string;
  position: number;
  weight: number;
  isActive: boolean;
  timesUsed: number;
  lastUsedAt?: Date | null;
  metadata?: Prisma.JsonValue;
  draft?: {
    id: string;
    content: Prisma.JsonValue;
    socialAccountId: string;
    provider: string;
    teamId?: string | null;
  };
}

export interface EvergreenPool {
  id: string;
  teamId: string;
  name: string;
  selectionMode: EvergreenSelectionMode;
  isActive: boolean;
  cooldownDays: number;
  currentIndex: number;
  totalUses: number;
  posts: EvergreenPost[];
}

export interface EvergreenSelectionResult {
  selectedPost: EvergreenPost;
  updatedPool: Partial<Pick<EvergreenPool, "currentIndex" | "totalUses">>;
  updatedPost: Partial<Pick<EvergreenPost, "timesUsed" | "lastUsedAt">>;
}

export class EvergreenSelectionService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Select an evergreen post from a pool based on the pool's selection mode
   */
  async selectPost(poolId: string): Promise<EvergreenSelectionResult | null> {
    // Get the pool with its posts
    const pool = await this.prisma.evergreen_pools.findFirst({
      where: {
        id: poolId,
        isActive: true,
      },
      include: {
        posts: {
          where: { isActive: true },
          include: {
            draft: {
              select: {
                id: true,
                content: true,
                socialAccountId: true,
                provider: true,
                teamId: true,
              },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    if (!pool || pool.posts.length === 0) {
      return null;
    }

    // Filter posts based on cooldown
    const availablePosts = this.filterPostsByCooldown(
      pool.posts as EvergreenPost[],
      pool.cooldownDays
    );

    if (availablePosts.length === 0) {
      return null;
    }

    let selectedPost: EvergreenPost | null = null;
    const updatedPool: Partial<
      Pick<EvergreenPool, "currentIndex" | "totalUses">
    > = {};
    const updatedPost: Partial<
      Pick<EvergreenPost, "timesUsed" | "lastUsedAt">
    > = {};

    switch (pool.selectionMode) {
      case "sequential":
        selectedPost = this.selectSequential(availablePosts, pool.currentIndex);
        updatedPool.currentIndex = this.getNextIndex(
          availablePosts,
          pool.currentIndex
        );
        break;

      case "random":
        selectedPost = this.selectRandom(availablePosts);
        break;

      case "weighted":
        selectedPost = this.selectWeighted(availablePosts);
        break;

      case "least_used":
        selectedPost = this.selectLeastUsed(availablePosts);
        break;

      default:
        throw new Error(`Unknown selection mode: ${pool.selectionMode}`);
    }

    if (!selectedPost) {
      return null;
    }

    // Update tracking fields
    const now = new Date();
    updatedPool.totalUses = (pool.totalUses || 0) + 1;
    updatedPost.timesUsed = (selectedPost.timesUsed || 0) + 1;
    updatedPost.lastUsedAt = now;

    return {
      selectedPost,
      updatedPool,
      updatedPost,
    };
  }

  /**
   * Select an evergreen post from any active pool for a specific team
   * Used when slot behavior is "regular_or_evergreen" with no specific pool
   */
  async selectFromAnyPool(
    teamId: string
  ): Promise<EvergreenSelectionResult | null> {
    // Get all active pools for the team
    const pools = await this.prisma.evergreen_pools.findMany({
      where: {
        teamId,
        isActive: true,
      },
      include: {
        posts: {
          where: { isActive: true },
          include: {
            draft: {
              select: {
                id: true,
                content: true,
                socialAccountId: true,
                provider: true,
                teamId: true,
              },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    if (pools.length === 0) {
      return null;
    }

    // Combine all available posts from all pools (respecting cooldowns)
    const allAvailablePosts: Array<EvergreenPost & { poolId: string }> = [];

    for (const pool of pools) {
      const availablePosts = this.filterPostsByCooldown(
        pool.posts as EvergreenPost[],
        pool.cooldownDays
      );
      allAvailablePosts.push(
        ...availablePosts.map((post) => ({ ...post, poolId: pool.id }))
      );
    }

    if (allAvailablePosts.length === 0) {
      return null;
    }

    // Select randomly from all available posts
    const selectedPost = this.selectRandom(allAvailablePosts);
    if (!selectedPost) {
      return null;
    }

    // Find the original pool for updates
    const selectedPool = pools.find((p) => p.id === selectedPost.poolId);
    if (!selectedPool) {
      return null;
    }

    const now = new Date();
    const updatedPool: Partial<
      Pick<EvergreenPool, "currentIndex" | "totalUses">
    > = {
      totalUses: (selectedPool.totalUses || 0) + 1,
    };

    const updatedPost: Partial<
      Pick<EvergreenPost, "timesUsed" | "lastUsedAt">
    > = {
      timesUsed: (selectedPost.timesUsed || 0) + 1,
      lastUsedAt: now,
    };

    return {
      selectedPost,
      updatedPool,
      updatedPost,
    };
  }

  /**
   * Update the database with the selection results
   */
  async commitSelection(
    poolId: string,
    postId: string,
    updatedPool: Partial<Pick<EvergreenPool, "currentIndex" | "totalUses">>,
    updatedPost: Partial<Pick<EvergreenPost, "timesUsed" | "lastUsedAt">>,
    tx?: Prisma.TransactionClient // Optional transaction parameter
  ): Promise<void> {
    const client = tx || this.prisma;

    // Update pool
    if (Object.keys(updatedPool).length > 0) {
      await client.evergreen_pools.update({
        where: { id: poolId },
        data: {
          ...updatedPool,
          updatedAt: new Date(),
        },
      });
    }

    // Update post
    if (Object.keys(updatedPost).length > 0) {
      await client.evergreen_posts.update({
        where: { id: postId },
        data: {
          ...updatedPost,
          updatedAt: new Date(),
        },
      });
    }
  }

  // Private helper methods for each selection algorithm

  /**
   * Sequential selection - picks posts in order based on position
   */
  private selectSequential(
    posts: EvergreenPost[],
    currentIndex: number
  ): EvergreenPost | null {
    if (posts.length === 0) return null;

    // Ensure currentIndex is within bounds
    const normalizedIndex = currentIndex % posts.length;
    return posts[normalizedIndex];
  }

  /**
   * Random selection - picks a random post
   */
  private selectRandom(posts: EvergreenPost[]): EvergreenPost | null {
    if (posts.length === 0) return null;

    const randomIndex = Math.floor(Math.random() * posts.length);
    return posts[randomIndex];
  }

  /**
   * Weighted selection - picks posts based on their weight
   */
  private selectWeighted(posts: EvergreenPost[]): EvergreenPost | null {
    if (posts.length === 0) return null;

    // Calculate total weight
    const totalWeight = posts.reduce(
      (sum, post) => sum + (post.weight || 1),
      0
    );

    if (totalWeight === 0) {
      // Fallback to random if all weights are 0
      return this.selectRandom(posts);
    }

    // Generate random number between 0 and totalWeight
    let random = Math.random() * totalWeight;

    // Find the post that corresponds to this weight
    for (const post of posts) {
      random -= post.weight || 1;
      if (random <= 0) {
        return post;
      }
    }

    // Fallback to last post (shouldn't happen with correct math)
    return posts[posts.length - 1];
  }

  /**
   * Least used selection - picks the post with the lowest usage count
   */
  private selectLeastUsed(posts: EvergreenPost[]): EvergreenPost | null {
    if (posts.length === 0) return null;

    // Find minimum usage count
    const minUsage = Math.min(...posts.map((post) => post.timesUsed || 0));

    // Get all posts with minimum usage
    const leastUsedPosts = posts.filter(
      (post) => (post.timesUsed || 0) === minUsage
    );

    // If multiple posts have the same minimum usage, pick randomly among them
    return this.selectRandom(leastUsedPosts);
  }

  /**
   * Filter posts that are within cooldown period
   */
  private filterPostsByCooldown(
    posts: EvergreenPost[],
    cooldownDays: number
  ): EvergreenPost[] {
    if (cooldownDays <= 0) {
      return posts;
    }

    const now = new Date();
    const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;

    return posts.filter((post) => {
      if (!post.lastUsedAt) {
        return true; // Never used, so not in cooldown
      }

      const lastUsedTime = new Date(post.lastUsedAt).getTime();
      const timeSinceLastUse = now.getTime() - lastUsedTime;

      return timeSinceLastUse >= cooldownMs;
    });
  }

  /**
   * Calculate next index for sequential selection
   */
  private getNextIndex(posts: EvergreenPost[], currentIndex: number): number {
    if (posts.length === 0) return 0;
    return (currentIndex + 1) % posts.length;
  }
}
