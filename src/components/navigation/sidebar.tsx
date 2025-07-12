// // File: /components/navigation/sidebar.tsx

"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/ts-merge";
import {
  LayoutGrid,
  Settings,
  HelpCircle,
  LogOut,
  X,
  Bell,
  PenLine,
  User,
  ChevronLeft,
  ChevronRight,
  BetweenHorizonalStartIcon,
} from "lucide-react";
import Image from "next/image";
import LogoutModal from "@/components/auth/LogoutModal";
import {
  IconBrandCampaignmonitor,
  IconNotification,
} from "@tabler/icons-react";
import { configStorage } from "@/utils/configStorage";
import { useUserAccount } from "@/components/editor/context/account";

const navigationItems = [
  {
    title: "Dashboard",
    icon: LayoutGrid,
    href: "/dashboard",
  },
  {
    title: "Notifications",
    icon: Bell,
    href: "/notifications",
  },
  {
    title: "Content Studio",
    icon: PenLine,
    href: "/content",
  },
  {
    title: "Auctioned Slots",
    icon: BetweenHorizonalStartIcon,
    href: "/slots",
  },
  {
    title: "Campaigns",
    icon: IconBrandCampaignmonitor,
    href: "/campaigns",
  },
];

const bottomNavigationItems = [
  {
    title: "Settings",
    icon: Settings,
    href: "/settings",
  },
  {
    title: "Support & FAQ",
    icon: HelpCircle,
    href: "/support",
  },
];

interface SidebarProps {
  className?: string;
  onClose?: () => void;
  onCollapseChange?: (collapsed: boolean) => void;
  darkMode?: boolean; // Added darkMode prop
}

// Simple tooltip component
const TooltipContent = ({ text }: { text: string }) => (
  <div className="fixed py-1 px-2 bg-neutral-800 text-white text-sm rounded whitespace-nowrap shadow-md z-[9999] pointer-events-none">
    {text}
  </div>
);

const Sidebar = ({ className, onClose, onCollapseChange }: SidebarProps) => {
  const { darkMode } = useUserAccount();
  const pathname = usePathname();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Create a key for forcing re-render on window resize
  const [tooltipKey, setTooltipKey] = useState(0);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      setTooltipKey((prev) => prev + 1);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Load collapsed state from IndexedDB on component mount
  useEffect(() => {
    const loadCollapsedState = async () => {
      try {
        const savedCollapsed = await configStorage.getSidebarCollapsed();
        setCollapsed(savedCollapsed);
      } catch (error) {
        console.error("Error loading sidebar collapsed state:", error);
      }
    };
    loadCollapsedState();
  }, []);

  // Save collapsed state to IndexedDB when it changes
  useEffect(() => {
    const saveCollapsedState = async () => {
      try {
        await configStorage.setSidebarCollapsed(collapsed);
        if (onCollapseChange) {
          onCollapseChange(collapsed);
        }
      } catch (error) {
        console.error("Error saving sidebar collapsed state:", error);
      }
    };
    saveCollapsedState();
  }, [collapsed, onCollapseChange]);

  const toggleSidebar = () => {
    setCollapsed(!collapsed);
  };

  const NavItem = ({
    href,
    icon: Icon,
    title,
  }: {
    href: string;
    icon: React.ElementType;
    title: string;
  }) => {
    const isActive = pathname === href;
    const [isHovering, setIsHovering] = useState(false);
    const itemRef = useRef<HTMLAnchorElement>(null);

    // Memoize tooltip position to avoid unnecessary re-renders
    const tooltipStyle = React.useMemo(() => {
      if (!itemRef.current) return {};

      const rect = itemRef.current.getBoundingClientRect();
      return {
        left: `${rect.right + 8}px`,
        top: `${rect.top + rect.height / 2 - 12}px`,
      };
    }, [itemRef.current, tooltipKey, isHovering]);

    return (
      <Link
        href={href}
        ref={itemRef}
        className={cn(
          "flex items-center gap-3 rounded-lg px-4 py-2 transition-colors relative group",
          isActive
            ? darkMode
              ? "bg-blue-500/20 text-blue-400 border-l-2 border-blue-500"
              : "bg-blue-100 text-blue-600 border-l-2 border-blue-500"
            : darkMode
              ? "text-neutral-300 hover:bg-neutral-900 hover:text-white"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
          collapsed ? "justify-center " : ""
        )}
        onClick={() => {
          // Close sidebar on mobile when an item is clicked
          if (onClose && window.innerWidth < 1024) {
            onClose();
          }
        }}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div className={cn("flex", collapsed ? "justify-center w-10 " : "")}>
          <Icon className={cn("h-5 w-5", isActive ? "text-blue-400" : "")} />
        </div>
        {!collapsed && <span>{title}</span>}

        {/* Tooltip for collapsed state */}
        {collapsed && isHovering && itemRef.current && (
          <div
            className={cn(
              "fixed py-1 px-2 text-sm rounded whitespace-nowrap shadow-md z-[9999] pointer-events-none",
              darkMode
                ? "bg-neutral-800 text-white"
                : "bg-gray-200 text-gray-900"
            )}
            style={tooltipStyle}
          >
            {title}
          </div>
        )}
      </Link>
    );
  };

  // DOM-based tooltip helper
  const handleTooltip = (show: boolean, text: string, element: HTMLElement) => {
    if (show) {
      const rect = element.getBoundingClientRect();
      const tooltip = document.createElement("div");
      tooltip.className =
        "fixed py-1 px-2 bg-neutral-800 text-white text-sm rounded whitespace-nowrap shadow-md z-[9999] pointer-events-none";
      tooltip.style.left = `${rect.right + 8}px`;
      tooltip.style.top = `${rect.top + rect.height / 2 - 12}px`;
      tooltip.innerText = text;
      tooltip.id = `tooltip-${text.toLowerCase().replace(/\s+/g, "-")}`;
      document.body.appendChild(tooltip);
    } else {
      const tooltipId = `tooltip-${text.toLowerCase().replace(/\s+/g, "-")}`;
      const tooltip = document.getElementById(tooltipId);
      if (tooltip && tooltip.parentNode) {
        tooltip.parentNode.removeChild(tooltip);
      }
    }
  };

  const teamButtonRef = useRef<HTMLDivElement>(null);
  const logoutButtonRef = useRef<HTMLDivElement>(null);

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col p-4 transition-all duration-300",
        collapsed ? "w-16" : "w-64",
        darkMode
          ? "bg-black text-white border-r border-neutral-800"
          : "bg-white text-gray-900 border-r border-gray-200",
        className
      )}
    >
      <div
        className={cn(
          "mb-8 flex items-center",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        {!collapsed && (
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/icons/app-icon.svg"
              alt="Harmonia"
              className="h-6 w-6"
              width={8}
              height={8}
            />
            <span
              className={cn(
                "font-semibold",
                darkMode ? "text-white" : "text-gray-900"
              )}
            >
              Harmonia
            </span>
          </Link>
        )}

        {collapsed && (
          <Link href="/" className="flex justify-center">
            <Image
              src="/icons/app-icon.svg"
              alt="Harmonia"
              className="h-6 w-6"
              width={8}
              height={8}
            />
          </Link>
        )}

        {/* Close button for mobile */}
        {onClose && !collapsed && (
          <button
            onClick={onClose}
            className="lg:hidden rounded-full p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Toggle button - visible only on lg screens */}
      <button
        onClick={toggleSidebar}
        className="hidden lg:flex absolute -right-3 top-10 h-6 w-6 bg-blue-500 rounded-full text-white items-center justify-center shadow-md hover:bg-blue-600 transition-colors z-10 group"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:rotate-[30deg]" />
        ) : (
          <ChevronLeft className="h-4 w-4 transition-transform duration-200 group-hover:-rotate-[30deg]" />
        )}
      </button>

      <div className="mb-6 px-3">
        <div className="h-px w-full bg-neutral-800" />
      </div>

      <nav className="space-y-1">
        {navigationItems.map((item) => (
          <NavItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            title={item.title}
          />
        ))}
      </nav>

      <div
        ref={teamButtonRef}
        className={cn("mt-6 relative", collapsed && "flex justify-center")}
      >
        <Link
          href="/team"
          className={cn(
            "flex items-center gap-2 rounded-full outline-0 transition-colors duration-200 border",
            collapsed ? "px-2 py-2" : "px-4 py-2",
            darkMode
              ? "border-blue-500 bg-transparent text-blue-400 hover:bg-blue-500 hover:text-white"
              : "border-blue-500 bg-transparent text-blue-600 hover:bg-blue-100 hover:text-blue-900",
            pathname === "/team" &&
              (darkMode
                ? "bg-blue-500 text-white"
                : "bg-blue-100 text-blue-900")
          )}
          onClick={() => {
            if (onClose && window.innerWidth < 1024) {
              onClose();
            }
          }}
        >
          <User className="h-5 w-5" />
          {!collapsed && <span>Manage Team</span>}
        </Link>

        {/* Overlay for tooltip trigger */}
        {collapsed && (
          <div
            className="absolute inset-0 cursor-pointer"
            onMouseEnter={() => {
              if (teamButtonRef.current) {
                handleTooltip(true, "Manage Team", teamButtonRef.current);
              }
            }}
            onMouseLeave={() => {
              handleTooltip(
                false,
                "Manage Team",
                teamButtonRef.current as HTMLDivElement
              );
            }}
          />
        )}
      </div>

      <div className="mt-auto space-y-1">
        <div className="mb-4 px-3">
          <div className="h-px w-full bg-neutral-800" />
        </div>

        {bottomNavigationItems.map((item) => (
          <NavItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            title={item.title}
          />
        ))}

        <div ref={logoutButtonRef} className="relative">
          <button
            onClick={() => setShowLogoutModal(true)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors w-full",
              darkMode
                ? "text-neutral-300 hover:bg-neutral-900 hover:text-white"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
              collapsed && "justify-center",
              collapsed ? "justify-center " : ""
            )}
          >
            <div className="">
              <LogOut className="h-5 w-5 text-neutral-400" />
            </div>
            {!collapsed && <span>Logout</span>}
          </button>

          {/* Overlay for tooltip trigger */}
          {collapsed && (
            <div
              className="absolute inset-0 cursor-pointer"
              onMouseEnter={() => {
                if (logoutButtonRef.current) {
                  handleTooltip(true, "Logout", logoutButtonRef.current);
                }
              }}
              onMouseLeave={() => {
                handleTooltip(
                  false,
                  "Logout",
                  logoutButtonRef.current as HTMLDivElement
                );
              }}
            />
          )}
        </div>
      </div>

      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
      />
    </div>
  );
};

export default Sidebar;
