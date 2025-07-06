// app/(dashboard)/settings/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  User,
  Settings as SettingsIcon,
  Bell,
  Lock,
  Twitter,
  Shield,
  Database,
  Loader2,
} from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import SocialAccountsSettings from "@/components/settings/SocialAccountsSettings";
import Image from "next/image";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/solana/solana-provider";
import { cn } from "@/utils/ts-merge";
import { Toaster, toast } from "react-hot-toast";
import { useSearchParams } from "next/navigation";
import type { WalletContextState } from "@solana/wallet-adapter-react";

interface AccountSectionProps {
  profileImageUrl?: string;
  name?: string;
  email?: string;
  setSocialAccountsLoading: (loading: boolean) => void;
  wallet: WalletContextState;
}

const AccountSection = ({
  profileImageUrl,
  name,
  email,
  setSocialAccountsLoading,
  wallet,
}: AccountSectionProps) => (
  <div className="space-y-6">
    <Card className="border-neutral-800 bg-black shadow-lg">
      <CardHeader>
        <CardTitle className="text-white">Profile Information</CardTitle>
        <CardDescription className="text-neutral-400">
          Manage your personal details
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center space-x-4">
          {profileImageUrl ? (
            <Image
              src={profileImageUrl}
              alt={name || "Profile image"}
              className="w-16 h-16 rounded-full border-2 border-blue-500"
              width={48}
              height={48}
            />
          ) : (
            <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center border border-neutral-800">
              <User className="w-8 h-8 text-blue-400" />
            </div>
          )}
          <div>
            <p className="text-lg font-semibold text-white">{name}</p>
            {email && <p className="text-neutral-400">{email}</p>}
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Enhanced Social Accounts Management */}
    <SocialAccountsSettings
      onLoadingChange={setSocialAccountsLoading}
      hideLoadingStates={true}
    />

    <Card className="border-neutral-800 bg-black shadow-lg">
      <CardHeader>
        <CardTitle className="text-white">Web3 Connections</CardTitle>
        <CardDescription className="text-neutral-400">
          Manage your blockchain and wallet connections
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Solana Wallet Connection */}
        <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 flex items-center justify-center bg-[#9945FF] rounded-full">
              <Image
                src="/solana-logo.png"
                alt="Solana"
                width={32}
                height={32}
                className="rounded-full"
              />
            </div>
            <div>
              <p className="font-semibold text-white">Solana Wallet</p>
              <p className="text-neutral-400">
                {wallet.connected ? (
                  <span className="text-green-400">
                    {wallet.publicKey?.toString().slice(0, 4)}...
                    {wallet.publicKey?.toString().slice(-4)}
                  </span>
                ) : (
                  "Not Connected"
                )}
              </p>
            </div>
          </div>
          {/* <WalletButton className="!bg-[#9945FF] !h-10 !rounded-full" /> */}
        </div>
      </CardContent>
    </Card>
  </div>
);

const NotificationsSection = () => (
  <Card className="border-neutral-800 bg-black shadow-lg">
    <CardHeader>
      <CardTitle className="text-white">Notification Preferences</CardTitle>
      <CardDescription className="text-neutral-400">
        Customize how you receive notifications
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
        <div className="flex items-center space-x-4">
          <Bell className="w-6 h-6 text-blue-400" />
          <div>
            <p className="font-medium text-white">Email Notifications</p>
            <p className="text-sm text-neutral-400">
              Receive updates via email
            </p>
          </div>
        </div>
        <Switch className="data-[state=checked]:bg-blue-500" />
      </div>
      <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
        <div className="flex items-center space-x-4">
          <Twitter className="w-6 h-6 text-blue-400" />
          <div>
            <p className="font-medium text-white">Twitter Notifications</p>
            <p className="text-sm text-neutral-400">Get updates on Twitter</p>
          </div>
        </div>
        <Switch className="data-[state=checked]:bg-blue-500" />
      </div>
    </CardContent>
  </Card>
);

const SecuritySection = () => (
  <div className="space-y-6">
    <Card className="border-neutral-800 bg-black shadow-lg">
      <CardHeader>
        <CardTitle className="text-white">Security Settings</CardTitle>
        <CardDescription className="text-neutral-400">
          Manage your account security
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <div className="flex items-center space-x-4">
            <Lock className="w-6 h-6 text-blue-400" />
            <div>
              <p className="font-medium text-white">
                Two-Factor Authentication
              </p>
              <p className="text-sm text-neutral-400">
                Enhance your account security
              </p>
            </div>
          </div>
          <Switch className="data-[state=checked]:bg-blue-500" />
        </div>
        <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <div className="flex items-center space-x-4">
            <Shield className="w-6 h-6 text-blue-400" />
            <div>
              <p className="font-medium text-white">Login Alerts</p>
              <p className="text-sm text-neutral-400">
                Get notified of new logins
              </p>
            </div>
          </div>
          <Switch className="data-[state=checked]:bg-blue-500" />
        </div>
      </CardContent>
    </Card>
  </div>
);

const PreferencesSection = () => (
  <Card className="border-neutral-800 bg-black shadow-lg">
    <CardHeader>
      <CardTitle className="text-white">General Preferences</CardTitle>
      <CardDescription className="text-neutral-400">
        Customize your experience
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center justify-between p-4 bg-neutral-900 rounded-lg border border-neutral-800">
        <div className="flex items-center space-x-4">
          <Database className="w-6 h-6 text-blue-400" />
          <div>
            <p className="font-medium text-white">Data Export</p>
            <p className="text-sm text-neutral-400">
              Download your data and content
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="border-neutral-700 text-neutral-300 hover:bg-neutral-800"
        >
          Export Data
        </Button>
      </div>
    </CardContent>
  </Card>
);

export default function SettingsPage() {
  const {
    handle,
    name,
    email,
    profileImageUrl,
    verified,
    verifiedType,
    subscriptionType,
    isLoading: userLoading,
  } = useUserAccount();

  const [activeTab, setActiveTab] = useState("account");
  const [socialAccountsLoading, setSocialAccountsLoading] = useState(true);
  const [allDataLoaded, setAllDataLoaded] = useState(false);
  const wallet = useWallet();
  const searchParams = useSearchParams();

  // Fallback timeout to prevent infinite loading
  useEffect(() => {
    const timeout = setTimeout(() => {
      console.log("⚠️ Loading timeout reached, forcing content to show");
      setAllDataLoaded(true);
    }, 10000); // 10 second timeout

    return () => clearTimeout(timeout);
  }, []);

  // Handle the consolidated loading state
  useEffect(() => {
    console.log("🔍 Loading state check:", {
      userLoading,
      socialAccountsLoading,
    });
    if (!userLoading && !socialAccountsLoading) {
      console.log("✅ All data loaded, showing content");
      setAllDataLoaded(true);
    }
  }, [userLoading, socialAccountsLoading]);

  // Handle success/error messages from social auth
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");

    if (success === "twitter_connected") {
      toast.success("Twitter account connected successfully!");
      // Clean up URL parameters
      window.history.replaceState({}, "", "/settings");
    } else if (success === "linkedin_connected") {
      toast.success("LinkedIn account connected successfully!");
      // Clean up URL parameters
      window.history.replaceState({}, "", "/settings");
    } else if (success === "tiktok_connected") {
      toast.success("TikTok account connected successfully!");
      // Clean up URL parameters
      window.history.replaceState({}, "", "/settings");
    } else if (success === "instagram_connected") {
      toast.success("Instagram account connected successfully!");
      // Clean up URL parameters
      window.history.replaceState({}, "", "/settings");
    } else if (error) {
      let errorMessage = "Failed to connect account";
      switch (error) {
        case "twitter_auth_failed":
          errorMessage = "Twitter authentication failed";
          break;
        case "linkedin_connection_failed":
          errorMessage = "LinkedIn authentication failed";
          break;
        case "tiktok_connection_failed":
          errorMessage = "TikTok authentication failed";
          break;
        case "instagram_connection_failed":
          errorMessage = "Instagram authentication failed";
          break;
        case "no_auth_code":
          errorMessage = "No authorization code received";
          break;
        case "not_authenticated":
          errorMessage = "Please sign in first";
          break;
        case "twitter_connection_failed":
          errorMessage = "Failed to connect Twitter account";
          break;
        default:
          errorMessage = `Error: ${error}`;
      }
      toast.error(errorMessage);
      // Clean up URL parameters
      window.history.replaceState({}, "", "/settings");
    }
  }, [searchParams]);

  // Show loading screen until all data is ready (temporarily disabled for debugging)
  if (!allDataLoaded && userLoading) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="flex items-center justify-center h-screen">
          <div className="flex flex-col items-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
            <p className="text-neutral-400">Loading settings...</p>
            <p className="text-xs text-neutral-500">
              User: {userLoading ? "Loading..." : "Ready"} | Social:{" "}
              {socialAccountsLoading ? "Loading..." : "Ready"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center space-x-4 mb-8">
          <SettingsIcon className="w-8 h-8 text-blue-400" />
          <h1 className="text-3xl font-bold text-white">Settings</h1>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-neutral-900 border border-neutral-800">
            <TabsTrigger
              value="account"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Account
            </TabsTrigger>
            <TabsTrigger
              value="notifications"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Notifications
            </TabsTrigger>
            <TabsTrigger
              value="security"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Security
            </TabsTrigger>
            <TabsTrigger
              value="preferences"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Preferences
            </TabsTrigger>
          </TabsList>

          <TabsContent value="account" className="mt-6">
            <AccountSection
              profileImageUrl={profileImageUrl}
              name={name}
              email={email}
              setSocialAccountsLoading={setSocialAccountsLoading}
              wallet={wallet}
            />
          </TabsContent>

          <TabsContent value="notifications" className="mt-6">
            <NotificationsSection />
          </TabsContent>

          <TabsContent value="security" className="mt-6">
            <SecuritySection />
          </TabsContent>

          <TabsContent value="preferences" className="mt-6">
            <PreferencesSection />
          </TabsContent>
        </Tabs>
      </div>
      <Toaster position="top-right" />
    </div>
  );
}
