// /app/team/join/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import { draftStorage } from "@/utils/localStorage";

interface InviteStatus {
  valid: boolean;
  teamName?: string;
  role?: string;
  handle?: string;
  error?: string;
}

export default function JoinTeamPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { reloadUserData } = useUserAccount();

  const [status, setStatus] = useState<InviteStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Force refresh user data on page leave
  useEffect(() => {
    // No initialization code needed for this effect

    // Return cleanup function that runs when navigating away
    return () => {
      // Clear cached user details to force a refresh
      draftStorage
        .getUserDetails()
        .then(async (userDetails) => {
          if (userDetails) {
            userDetails.cachedAt = 0;
            await draftStorage.saveUserDetails(userDetails);
          }
        })
        .catch(console.error);

      // Reload user data to update team memberships
      reloadUserData?.();
    };
  }, [reloadUserData]);

  // Verify token on page load
  useEffect(() => {
    const verifyToken = async () => {
      try {
        const response = await fetch(`/api/team/invite/verify?token=${token}`);
        const data = await response.json();
        setStatus(data);
      } catch (error) {
        setStatus({ valid: false, error: "Failed to verify invite" });
      }
    };

    if (token) {
      verifyToken();
    } else {
      setStatus({ valid: false, error: "Invalid invite link" });
    }
  }, [token]);

  const handleAcceptInvite = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/team/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (response.ok) {
        // Force refresh user data again after acceptance
        const userDetails = await draftStorage.getUserDetails();
        if (userDetails) {
          userDetails.cachedAt = 0;
          await draftStorage.saveUserDetails(userDetails);
        }

        await reloadUserData?.();

        // Redirect to team page after successful acceptance
        router.push("/team");
      } else {
        const data = await response.json();

        if (data.requiresAccountSetup) {
          setStatus({
            valid: false,
            error: `Account setup required: ${data.error}`,
          });
        } else {
          setStatus({ valid: false, error: data.error });
        }

        // Still refresh user data even when there's an error
        await reloadUserData?.();
      }
    } catch (error) {
      setStatus({ valid: false, error: "Failed to accept invite" });

      // Still refresh user data even when there's an error
      await reloadUserData?.();
    } finally {
      setIsLoading(false);
    }
  };

  if (!status) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center min-h-screen p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Team Invitation</CardTitle>
        </CardHeader>
        <CardContent>
          {status.valid ? (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="text-center">
                  <p className="text-lg">
                    <strong>{status.handle}</strong> has been invited to join{" "}
                    <strong>{status.teamName}</strong> as a{" "}
                    <strong>{status.role}</strong>.
                  </p>
                </div>

                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg dark:bg-blue-950 dark:border-blue-800">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>Note:</strong> You can only accept this invitation
                    if the handle <strong>{status.handle}</strong> is connected
                    to your account.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Button
                  className="w-full"
                  onClick={handleAcceptInvite}
                  disabled={isLoading}
                >
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Accept Invitation
                </Button>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => router.push("/")}
                >
                  Go Back Home
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4">
              <div className="space-y-2">
                <p className="text-red-500 font-medium">Invitation Invalid</p>
                <p className="text-sm text-gray-600">{status.error}</p>
              </div>
              <div className="space-y-2">
                <Button variant="outline" onClick={() => router.push("/")}>
                  Go Back Home
                </Button>
                <Button variant="ghost" onClick={() => router.push("/team")}>
                  View Teams
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
