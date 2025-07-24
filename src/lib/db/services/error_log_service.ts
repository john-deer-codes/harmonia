import { PrismaClient, Prisma, ErrorLevel } from "@prisma/client";
import { PaginatedResponse, PaginationOptions } from "./common";
import {
  ErrorLogCategory,
  ErrorLogCode,
  ALLOWED_CATEGORIES,
} from "./error_log_types";

export interface ErrorLogFilters {
  level?: string;
  category?: ErrorLogCategory;
  code?: ErrorLogCode;
  userId?: string;
  socialAccountId?: string;
  teamId?: string;
  isResolved?: boolean;
  startDate?: Date;
  endDate?: Date;
  externalService?: string;
}

export interface CreateErrorLogData {
  level: string;
  category: ErrorLogCategory;
  message: string;
  code?: ErrorLogCode;
  stack?: string;
  userId?: string;
  socialAccountId?: string;
  teamId?: string;
  requestId?: string;
  userAgent?: string;
  ipAddress?: string;
  endpoint?: string;
  method?: string;
  statusCode?: number;
  action?: string;
  resourceId?: string;
  resourceType?: string;
  externalService?: string;
  externalErrorCode?: string;
  externalMessage?: string;
  metadata?: Record<string, any>;
  environment?: string;
}

function toErrorLevel(level: string): ErrorLevel {
  if (!Object.values(ErrorLevel).includes(level as ErrorLevel)) {
    throw new Error(
      `Invalid error level: ${level}. Must be one of: ${Object.values(ErrorLevel).join(", ")}`
    );
  }
  return level as ErrorLevel;
}

function toErrorLogCategory(category: string): ErrorLogCategory {
  if (!ALLOWED_CATEGORIES.includes(category as ErrorLogCategory)) {
    throw new Error(
      `Invalid error log category: ${category}. Must be one of: ${ALLOWED_CATEGORIES.join(", ")}`
    );
  }
  return category as ErrorLogCategory;
}

export class PrismaErrorLogService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async createErrorLog(data: CreateErrorLogData) {
    return this.prisma.error_logs.create({
      data: {
        level: toErrorLevel(data.level),
        category: toErrorLogCategory(data.category),
        code: data.code,
        message: data.message,
        stack: data.stack,
        userId: data.userId,
        socialAccountId: data.socialAccountId,
        teamId: data.teamId,
        requestId: data.requestId,
        userAgent: data.userAgent,
        ipAddress: data.ipAddress,
        endpoint: data.endpoint,
        method: data.method,
        statusCode: data.statusCode,
        action: data.action,
        resourceId: data.resourceId,
        resourceType: data.resourceType,
        externalService: data.externalService,
        externalErrorCode: data.externalErrorCode,
        externalMessage: data.externalMessage,
        metadata: data.metadata,
        environment: data.environment,
      },
    });
  }

  async getErrorLogs(
    filters: ErrorLogFilters = {},
    options: PaginationOptions = {}
  ): Promise<PaginatedResponse<any>> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 20, 100);
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "createdAt";
    const orderDirection = options.orderDirection || "desc";

    const where: Prisma.error_logsWhereInput = {};
    if (filters.level) where.level = toErrorLevel(filters.level);
    if (filters.category) where.category = toErrorLogCategory(filters.category);
    if (filters.code) where.code = filters.code;
    if (filters.userId) where.userId = filters.userId;
    if (filters.socialAccountId)
      where.socialAccountId = filters.socialAccountId;
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.isResolved !== undefined) where.isResolved = filters.isResolved;
    if (filters.externalService)
      where.externalService = filters.externalService;
    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) (where.createdAt as any).gte = filters.startDate;
      if (filters.endDate) (where.createdAt as any).lte = filters.endDate;
    }

    const [logs, total] = await Promise.all([
      this.prisma.error_logs.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      }),
      this.prisma.error_logs.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async resolveErrorLog(
    id: string,
    resolvedBy?: string,
    resolutionNotes?: string
  ) {
    return this.prisma.error_logs.update({
      where: { id },
      data: {
        isResolved: true,
        resolvedAt: new Date(),
        resolvedBy,
        resolutionNotes,
      },
    });
  }

  async deleteErrorLog(id: string) {
    return this.prisma.error_logs.delete({ where: { id } });
  }
}

export function createErrorLogService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaErrorLogService(client);
}
