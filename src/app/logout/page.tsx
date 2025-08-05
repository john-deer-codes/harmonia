"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { recordLogoutForSync } from "@/utils/sync";

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    const performLogout = async () => {
      try {
        // Record logout time for sync tracking
        await recordLogoutForSync();

        // Call logout API
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "include",
        });

        // Clear all local storage
        if (typeof window !== "undefined") {
          localStorage.clear();
          sessionStorage.clear();
        }

        // Clear all cookies manually
        document.cookie.split(";").forEach((c) => {
          const eqPos = c.indexOf("=");
          const name = eqPos > -1 ? c.substr(0, eqPos) : c;
          document.cookie =
            name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
          document.cookie =
            name +
            "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" +
            window.location.hostname;
        });

        // Redirect to signin
        router.push("/auth/signin");
      } catch (error) {
        console.error("Logout error:", error);
        // Still redirect even if logout API fails
        router.push("/auth/signin");
      }
    };

    performLogout();
  }, [router]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Logging out...</p>
      </div>
    </div>
  );
}
