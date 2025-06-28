// File: app/campaigns/[id]/applications/page.tsx

"use client";
import React, { useState, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  User,
  Calendar,
  DollarSign,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageCircle,
  ExternalLink,
  Shield,
  Star,
  MapPin,
  Globe,
  Loader2,
  Ban,
} from "lucide-react";
import {
  useCampaign,
  useCampaignApplications,
  useReviewApplication,
} from "@/hooks/helm/campaign-management-data-access";
import { useUserAccount } from "@/components/editor/context/account";

interface CampaignApplicationsPageProps {
  params: {
    id: string;
  };
}

const CampaignApplicationsPage = ({
  params,
}: CampaignApplicationsPageProps) => {
  // Unwrap params if it's a Promise (Next.js 14+ convention)
  const { id: campaignId } =
    typeof params.then === "function" ? React.use(params) : params;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isOwnershipVerified, setIsOwnershipVerified] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedApplication, setSelectedApplication] = useState<string | null>(
    null
  );
  const [isReviewing, setIsReviewing] = useState(false);

  // Sync state with URL on mount and when URL changes
  useEffect(() => {
    const pageParam = parseInt(searchParams.get("page") || "1", 10);
    const statusParam = searchParams.get("status") || "all";
    const searchParam = searchParams.get("search") || "";
    setCurrentPage(pageParam);
    setStatusFilter(
      ["all", "pending", "approved", "rejected"].includes(statusParam)
        ? (statusParam as any)
        : "all"
    );
    setSearchTerm(searchParam);
  }, [searchParams]);

  // Update URL when filters change
  const updateUrl = (
    newPage = currentPage,
    newStatus = statusFilter,
    newSearch = searchTerm
  ) => {
    const params = new URLSearchParams();
    if (newPage > 1) params.set("page", String(newPage));
    if (newStatus && newStatus !== "all") params.set("status", newStatus);
    if (newSearch) params.set("search", newSearch);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Handlers for filter changes
  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value as typeof statusFilter;
    setStatusFilter(value);
    setCurrentPage(1);
    updateUrl(1, value, searchTerm);
  };
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
    updateUrl(1, statusFilter, e.target.value);
  };
  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    updateUrl(newPage, statusFilter, searchTerm);
  };

  // Context: get current team from useUserAccount
  const { currentTeamId, getCurrentTeam } = useUserAccount();
  const currentTeam = getCurrentTeam?.();

  // Hooks
  const {
    data: campaign,
    isLoading: campaignLoading,
    error: campaignError,
  } = useCampaign({ campaignId });
  const {
    data: applicationsData,
    isLoading: applicationsLoading,
    refetch: refetchApplications,
  } = useCampaignApplications({
    campaignId,
    page: currentPage,
    limit: 10,
    teamId: currentTeamId, // Pass teamId to API
    status: statusFilter, // Pass status filter to API
    searchTerm, // Pass search filter to API
  });
  const reviewApplicationMutation = useReviewApplication();

  // Check ownership and team authentication
  useEffect(() => {
    if (campaign && currentTeamId) {
      // Use ownerId or ownerTeamId depending on your campaign object
      const isOwner =
        campaign.ownerId === currentTeamId ||
        campaign.ownerTeamId === currentTeamId;
      setIsOwnershipVerified(isOwner);
    } else {
      setIsOwnershipVerified(false);
    }
  }, [campaign, currentTeamId]);

  // Handle application review
  const handleReviewApplication = async (
    applicationId: string,
    status: "approved" | "rejected",
    rejectionReason?: string
  ) => {
    if (!campaignId || isReviewing) return;

    setIsReviewing(true);
    try {
      await reviewApplicationMutation.mutateAsync({
        campaignId,
        applicationId,
        status,
        rejectionReason,
        agreedBaseFee: campaign?.baseFee,
      });

      // Refetch applications
      refetchApplications();
      setSelectedApplication(null);
    } catch (error) {
      console.error("Error reviewing application:", error);
    } finally {
      setIsReviewing(false);
    }
  };

  // Format follower count
  const formatFollowerCount = (count: number) => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    } else if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Get status badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-900/50 text-green-400 border-green-700";
      case "rejected":
        return "bg-red-900/50 text-red-400 border-red-700";
      case "pending":
        return "bg-yellow-900/50 text-yellow-400 border-yellow-700";
      default:
        return "bg-neutral-900/50 text-neutral-400 border-neutral-700";
    }
  };

  // Loading state
  if (campaignLoading || !currentTeamId) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex items-center space-x-2 text-white">
          <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
          <span>Loading campaign...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (campaignError || !campaign) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 text-lg mb-4">Campaign not found</div>
          <button
            onClick={() => router.back()}
            className="text-blue-400 hover:text-blue-300 flex items-center space-x-2"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Go back</span>
          </button>
        </div>
      </div>
    );
  }

  // Not authorized view
  if (!isOwnershipVerified) {
    return (
      <div className="min-h-screen bg-black">
        <div className="max-w-2xl mx-auto pt-20 px-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-8 text-center">
            <Ban className="h-16 w-16 text-neutral-600 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-white mb-4">
              Access Restricted
            </h1>
            <p className="text-neutral-400 mb-6">
              Only campaign owners can view applications. If you're interested
              in this campaign, you can apply from the campaign details page.
            </p>
            <div className="flex justify-center space-x-4">
              <button
                onClick={() => router.push(`/campaigns/${campaignId}`)}
                className="px-6 py-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors flex items-center space-x-2"
              >
                <Eye className="h-4 w-4" />
                <span>View Campaign</span>
              </button>
              <button
                onClick={() => router.back()}
                className="px-6 py-3 border border-neutral-700 text-neutral-300 rounded-full hover:bg-neutral-800 transition-colors flex items-center space-x-2"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Go Back</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const applications = applicationsData?.data || [];
  const pagination = applicationsData?.pagination;

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <div className="border-b border-neutral-800 bg-black/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.back()}
                className="p-2 hover:bg-neutral-900 rounded-full transition-colors"
              >
                <ChevronLeft className="h-5 w-5 text-white" />
              </button>
              <div>
                <h1 className="text-xl font-bold text-white">Applications</h1>
                <p className="text-neutral-400 text-sm">{campaign.name}</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="bg-neutral-900 px-3 py-2 rounded-full border border-neutral-800">
                <span className="text-sm text-neutral-300">
                  {applications.length} of {pagination?.total || 0} applications
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Campaign Summary */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-500/20 rounded-lg">
                <Users className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <div className="text-sm text-neutral-400">
                  Total Applications
                </div>
                <div className="text-lg font-semibold text-white">
                  {campaign.applicationCount || 0}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-500/20 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-400" />
              </div>
              <div>
                <div className="text-sm text-neutral-400">Approved</div>
                <div className="text-lg font-semibold text-white">
                  {campaign.approvedCreatorCount || 0}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2 bg-yellow-500/20 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-400" />
              </div>
              <div>
                <div className="text-sm text-neutral-400">Available Slots</div>
                <div className="text-lg font-semibold text-white">
                  {campaign.availableSlots !== undefined
                    ? campaign.availableSlots
                    : "Unlimited"}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-500/20 rounded-lg">
                <DollarSign className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <div className="text-sm text-neutral-400">Base Fee</div>
                <div className="text-lg font-semibold text-white">
                  ${campaign.baseFee}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                placeholder="Search by name or username..."
                value={searchTerm}
                onChange={handleSearchChange}
                className="w-full pl-10 pr-4 py-2 bg-black border border-neutral-700 rounded-full text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={handleStatusChange}
              className="px-4 py-2 bg-black border border-neutral-700 rounded-full text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        {/* Applications List */}
        {applicationsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-12 text-center">
            <MessageCircle className="h-16 w-16 text-neutral-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              No Applications Yet
            </h3>
            <p className="text-neutral-400">
              {statusFilter === "all"
                ? "No one has applied to this campaign yet. Share your campaign to get more visibility!"
                : `No ${statusFilter} applications found.`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((application: any) => (
              <ApplicationCard
                key={application.id}
                application={application}
                onReview={handleReviewApplication}
                isReviewing={isReviewing}
                selectedId={selectedApplication}
                onSelect={setSelectedApplication}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-8 bg-neutral-900 border border-neutral-800 rounded-xl p-4">
            <div className="text-sm text-neutral-400">
              Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)}{" "}
              of {pagination.total} applications
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={!pagination.hasPrev}
                className="p-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4 text-white" />
              </button>

              <span className="px-4 py-2 bg-blue-500 text-white rounded-lg font-medium">
                {pagination.page}
              </span>

              <button
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={!pagination.hasNext}
                className="p-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4 text-white" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Application Card Component
const ApplicationCard = ({
  application,
  onReview,
  isReviewing,
  selectedId,
  onSelect,
}: {
  application: any;
  onReview: (
    id: string,
    status: "approved" | "rejected",
    reason?: string
  ) => void;
  isReviewing: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) => {
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [expanded, setExpanded] = useState(false);

  const formatFollowerCount = (count: number) => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-900/50 text-green-400 border-green-700";
      case "rejected":
        return "bg-red-900/50 text-red-400 border-red-700";
      case "pending":
        return "bg-yellow-900/50 text-yellow-400 border-yellow-700";
      default:
        return "bg-neutral-900/50 text-neutral-400 border-neutral-700";
    }
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-4">
            <img
              src={
                application.applicant?.profileImageUrl ||
                "https://avatar.iran.liara.run/public"
              }
              alt={application.applicant?.name || "User"}
              className="w-12 h-12 rounded-full object-cover"
            />
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <h3 className="font-semibold text-white">
                  {application.applicant?.name || "Unknown User"}
                </h3>
                {application.applicant?.verified && (
                  <svg
                    className="w-4 h-4 text-blue-500"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </div>
              <p className="text-neutral-400">
                @{application.applicant?.username || "unknown"}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusBadge(application.status)}`}
            >
              {application.status}
            </span>
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="flex items-center space-x-2 text-sm">
            <Users className="h-4 w-4 text-neutral-500" />
            <span className="text-neutral-400">Followers:</span>
            <span className="text-white font-medium">
              {formatFollowerCount(application.applicant?.followerCount || 0)}
            </span>
          </div>

          <div className="flex items-center space-x-2 text-sm">
            <Calendar className="h-4 w-4 text-neutral-500" />
            <span className="text-neutral-400">Applied:</span>
            <span className="text-white font-medium">
              {formatDate(application.createdAt)}
            </span>
          </div>

          {application.applicant?.timezone && (
            <div className="flex items-center space-x-2 text-sm">
              <Globe className="h-4 w-4 text-neutral-500" />
              <span className="text-neutral-400">Timezone:</span>
              <span className="text-white font-medium">
                {application.applicant.timezone}
              </span>
            </div>
          )}

          <div className="flex items-center space-x-2 text-sm">
            <Star className="h-4 w-4 text-neutral-500" />
            <span className="text-neutral-400">Following:</span>
            <span className="text-white font-medium">
              {formatFollowerCount(application.applicant?.followingCount || 0)}
            </span>
          </div>
        </div>

        {/* Pitch Preview */}
        {application.pitch && (
          <div className="mb-4">
            <div className="bg-black border border-neutral-800 rounded-lg p-4">
              <h4 className="text-sm font-medium text-neutral-400 mb-2">
                Application Pitch
              </h4>
              <p className="text-white text-sm leading-relaxed">
                {expanded
                  ? application.pitch
                  : `${application.pitch.slice(0, 150)}${application.pitch.length > 150 ? "..." : ""}`}
              </p>
            </div>
          </div>
        )}

        {/* Media Links */}
        {application.mediaLinks &&
          application.mediaLinks.length > 0 &&
          expanded && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-neutral-400 mb-2">
                Media Links
              </h4>
              <div className="space-y-2">
                {application.mediaLinks.map((link: string, index: number) => (
                  <a
                    key={index}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-blue-400 hover:text-blue-300 text-sm"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="truncate">{link}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

        {/* Actions */}
        {application.status === "pending" && (
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-neutral-800">
            <button
              onClick={() => setShowRejectModal(true)}
              disabled={isReviewing}
              className="px-4 py-2 border border-red-700 text-red-400 rounded-full hover:bg-red-900/20 transition-colors disabled:opacity-50 text-sm flex items-center space-x-2"
            >
              <XCircle className="h-4 w-4" />
              <span>Reject</span>
            </button>

            <button
              onClick={() => onReview(application.id, "approved")}
              disabled={isReviewing}
              className="px-6 py-2 bg-green-600 text-white rounded-full hover:bg-green-700 transition-colors disabled:opacity-50 text-sm flex items-center space-x-2"
            >
              {isReviewing && selectedId === application.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4" />
              )}
              <span>Approve</span>
            </button>
          </div>
        )}

        {/* Review Info */}
        {application.status !== "pending" && (
          <div className="pt-4 border-t border-neutral-800">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-400">
                Reviewed on{" "}
                {formatDate(application.reviewedAt || application.updatedAt)}
              </span>
              {application.rejectionReason && (
                <span className="text-red-400 text-xs">
                  Reason: {application.rejectionReason}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-white mb-4">
              Reject Application
            </h3>
            <p className="text-neutral-400 text-sm mb-4">
              Please provide a reason for rejecting this application. This will
              help the creator understand your decision.
            </p>

            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full p-3 bg-black border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={4}
            />

            <div className="flex items-center justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason("");
                }}
                className="px-4 py-2 border border-neutral-700 text-neutral-300 rounded-full hover:bg-neutral-800 transition-colors text-sm"
              >
                Cancel
              </button>

              <button
                onClick={() => {
                  onReview(application.id, "rejected", rejectionReason);
                  setShowRejectModal(false);
                  setRejectionReason("");
                }}
                disabled={isReviewing || !rejectionReason.trim()}
                className="px-6 py-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors disabled:opacity-50 text-sm flex items-center space-x-2"
              >
                {isReviewing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                <span>Reject Application</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CampaignApplicationsPage;
