export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  orderBy?:
    | "createdAt"
    | "updatedAt"
    | "startDate"
    | "endDate"
    | "budget"
    | "baseFee";
  orderDirection?: "asc" | "desc";
}
