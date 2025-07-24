// COMPONENTS FOR NOTIFICATION SYSTEM

// 1. components/NotificationIcon.tsx
import React from "react";
import {
  Bell,
  FileText,
  Send,
  CheckSquare,
  Slash,
  Share2,
  TrendingUp,
  X,
  Twitter,
  CheckCircle,
  Shield,
  Users,
  Briefcase,
  RefreshCw,
  DollarSign,
  Award,
  PieChart,
  Gavel,
  Bookmark,
  Calendar,
  ShoppingBag,
  Zap,
  Tag,
  AlertCircle,
  Clock,
  PackageCheck,
  ThumbsUp,
  GitPullRequest,
  MessageSquare,
} from "lucide-react";
import { NotificationIconType } from "@/types/notifications";

interface NotificationIconProps {
  type: NotificationIconType;
  className?: string;
}

export function NotificationIcon({
  type,
  className = "h-5 w-5",
}: NotificationIconProps) {
  // Mapping iconType to Lucide icons with appropriate colors
  const iconMap: Record<NotificationIconType, React.ReactNode> = {
    // Content related
    content: <FileText className={`${className} text-blue-500`} />,
    submit: <Send className={`${className} text-teal-500`} />,
    approve: <CheckSquare className={`${className} text-green-500`} />,
    reject: <Slash className={`${className} text-red-500`} />,
    publish: <Share2 className={`${className} text-blue-400`} />,
    metrics: <TrendingUp className={`${className} text-purple-500`} />,
    cancel: <X className={`${className} text-red-500`} />,

    // Social engagement
    mention: <MessageSquare className={`${className} text-blue-400`} />,
    like: <ThumbsUp className={`${className} text-pink-500`} />,
    comment: <MessageSquare className={`${className} text-green-500`} />,
    share: <Share2 className={`${className} text-blue-400`} />,
    follow: <Users className={`${className} text-blue-400`} />,
    repost: <RefreshCw className={`${className} text-purple-400`} />,

    // Account related
    account: <Twitter className={`${className} text-blue-400`} />,
    verify: <CheckCircle className={`${className} text-green-500`} />,
    admin: <Shield className={`${className} text-purple-500`} />,
    creator: <Users className={`${className} text-blue-500`} />,

    // Campaign related
    campaign: <Briefcase className={`${className} text-indigo-500`} />,
    update: <RefreshCw className={`${className} text-blue-500`} />,
    payment: <DollarSign className={`${className} text-green-500`} />,
    bonus: <Award className={`${className} text-yellow-500`} />,
    funds: <PieChart className={`${className} text-blue-400`} />,
    dispute: <Gavel className={`${className} text-red-500`} />,
    resolution: <Bookmark className={`${className} text-green-500`} />,

    // Auction related
    slot: <Calendar className={`${className} text-blue-500`} />,
    auction: <ShoppingBag className={`${className} text-purple-500`} />,
    activate: <Zap className={`${className} text-yellow-500`} />,
    bid: <Tag className={`${className} text-green-500`} />,
    outbid: <AlertCircle className={`${className} text-orange-500`} />,
    ended: <Clock className={`${className} text-red-500`} />,
    won: <Award className={`${className} text-yellow-500`} />,
    deliver: <PackageCheck className={`${className} text-blue-500`} />,
    confirm: <ThumbsUp className={`${className} text-green-500`} />,
    revision: <GitPullRequest className={`${className} text-purple-500`} />,
    complete: <CheckCircle className={`${className} text-green-500`} />,

    // System and security
    system: <Shield className={`${className} text-gray-500`} />,
    security: <AlertCircle className={`${className} text-red-600`} />,

    // Default
    default: <Bell className={`${className} text-blue-400`} />,
  };

  return iconMap[type] || iconMap.default;
}
