// // // File: app/slots/create/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  DollarSign,
  Users,
  Info,
  HelpCircle,
  ChevronDown,
  AlertTriangle,
  ListChecks,
  ShieldCheck,
  Check,
  Loader,
  Plus,
  ArrowRight,
  ExternalLink,
  X,
} from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Keypair } from "@solana/web3.js";
import {
  useCreateSlot,
  useCreateAuction,
} from "@/hooks/helm/slot-auction-data-access";
import { useTwitterAccount } from "@/hooks/helm/helm-data-access";
import toast from "react-hot-toast";
import { BN } from "@coral-xyz/anchor";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { draftStorage } from "@/utils/localStorage";
import { useUserAccount } from "@/components/editor/context/account";
import { nanoid } from "nanoid";

function dateTimeToBlockchainFormat(date: string, time: string): BN {
  const [hours, minutes] = time.split(":").map(Number);
  const dateObj = new Date(date);
  dateObj.setHours(hours, minutes, 0, 0);
  return new BN(Math.floor(dateObj.getTime() / 1000));
}
// Main Component
const CreatePremiumSlotAuction = () => {
  const router = useRouter();
  const { publicKey, connected } = useWallet();
  const {
    id,
    currentTeamId,
    getCurrentSocialAccount,
    socialAccountTeamMemberships,
    getCurrentTeam,
  } = useUserAccount();

  const currentTeam = getCurrentTeam?.();
  const parseAndValidateTimezone = (tzFromDb: string | undefined): string => {
    const fallbackTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tzFromDb) {
      return fallbackTz;
    }

    // Convert "Africa > Accra" to "Africa/Accra"
    const potentialIanaTz = tzFromDb.replace(/\s*>\s*/g, "/");

    // Check if the timezone is valid, otherwise use fallback
    try {
      Intl.DateTimeFormat(undefined, { timeZone: potentialIanaTz });
      return potentialIanaTz;
    } catch (e) {
      console.warn(
        `Invalid timezone from slotConfig: "${tzFromDb}". Falling back to browser timezone.`
      );
      return fallbackTz;
    }
  };

  const timezone = parseAndValidateTimezone(
    (currentTeam?.slotConfig as any)?.timezone
  );

  const formatSlotDate = (dateString: string) => {
    if (!dateString) return "Invalid Date";
    const date = new Date(dateString);
    // Using UTC methods to avoid timezone shift from the 'T00:00:00.000Z'
    return new Date(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    ).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatSlotTimeWithTimezone = (timeString: string, tz: string) => {
    if (!timeString) return "";

    let [hours, minutes] = timeString.split(":").map(Number);
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours || 12;
    const minutesStr = String(minutes).padStart(2, "0");
    const formattedTime = `${hours}:${minutesStr} ${ampm}`;

    let tzAbbr = "";
    try {
      tzAbbr =
        Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
          .formatToParts()
          .find((p) => p.type === "timeZoneName")?.value || "";
    } catch (e) {
      console.warn("Invalid timezone specified:", tz);
    }

    return `${formattedTime} ${tzAbbr}`.trim();
  };

  // Use the hooks from your data access layers
  const { mutateAsync: createSlotMutation } = useCreateSlot();
  const { mutateAsync: createAuctionMutation, isPending: isCreatingAuction } =
    useCreateAuction();

  const currentSocialAccount = getCurrentSocialAccount?.();

  // State for Twitter account
  const [isCheckingAccount, setIsCheckingAccount] = useState(false);
  const [accountRegistered, setAccountRegistered] = useState(false);

  const { data: twitterAccount, refetch: refetchAccount } = useTwitterAccount({
    twitterId: currentSocialAccount?.id ?? "",
  });

  // Step tracking for multi-step form
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userDetails, setUserDetails] = useState<{
    handle: string;
    profileImageUrl: string;
    followerCount: number;
    engagementRate: number;
    isVerified: boolean;
    verifiedType: string | null;
  }>({
    handle: "",
    profileImageUrl: "https://avatar.iran.liara.run/public", // Default placeholder
    followerCount: 0,
    engagementRate: 0,
    isVerified: false,
    verifiedType: null,
  });

  const [suggestedPrice, setSuggestedPrice] = useState(250);

  // Success flags
  const [slotCreated, setSlotCreated] = useState(false);
  const [createdSlot, setCreatedSlot] = useState<{
    id: string;
    date: string;
    time: string;
    expectedEngagement: number | null;
    maxRevisions: number;
    blockchainSlotId?: string;
    teamId?: string;
  } | null>(null);

  // Step 2 & 3: Auction form data
  const [auctionFormData, setAuctionFormData] = useState({
    title: "",
    description: "",
    basePrice: "",
    category: [] as string[],
    auctionStartDate: new Date().toISOString().split("T")[0],
    duration: "72", // Default 72 hours
    visibility: "public",
    nftRequirement: "", // For invite-only auctions
    nftCustomAddress: "", // For custom NFT collections
    maxRevisions: 3, // Default to 3 revisions
  });

  const getLocalDateTimeString = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  useEffect(() => {
    // Add 5 minutes to the current time for the default auction start date
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);
    setAuctionFormData((prev) => ({
      ...prev,
      auctionStartDate: getLocalDateTimeString(now),
    }));
  }, []);

  // State for custom NFT validation and info
  const [nftValidation, setNftValidation] = useState({
    isValidating: false,
    isValid: false,
    collectionName: "",
    collectionSymbol: "",
    collectionSize: 0,
    error: "",
  });

  const [pricingFeedback, setPricingFeedback] = useState({
    message: "",
    type: "", // "warning" or "error"
  });

  // Available slots state
  const [availableSlots, setAvailableSlots] = useState<
    {
      id: string;
      date: string;
      time: string;
      expectedEngagement: number | null;
      maxRevisions: number;
      blockchainSlotId?: string;
      teamId: string;
    }[]
  >([]);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<{
    id: string;
    date: string;
    time: string;
    expectedEngagement: number | null;
    maxRevisions: number;
    blockchainSlotId?: string;
    teamId: string;
  } | null>(null);

  // Load user details from localStorage
  useEffect(() => {
    const loadUserData = async () => {
      setLoading(true);

      if (currentSocialAccount) {
        const getTeamOwnerSocialAccount = () => {
          if (
            !currentTeamId ||
            !socialAccountTeamMemberships ||
            currentTeamId === id
          ) {
            return currentSocialAccount;
          }

          for (const membership of socialAccountTeamMemberships) {
            const team = membership.teams.find((t) => t.id === currentTeamId);
            if (team && team.ownerSocialAccount) {
              return team.ownerSocialAccount;
            }
          }
          return currentSocialAccount;
        };

        const accountToDisplay = getTeamOwnerSocialAccount();

        if (accountToDisplay) {
          const verified = accountToDisplay?.metadata?.verified;
          setUserDetails({
            handle: accountToDisplay.username || "Anon",
            profileImageUrl:
              accountToDisplay.profileImageUrl ||
              "https://avatar.iran.liara.run/public",
            followerCount: accountToDisplay.metadata.followerCount || 0,
            engagementRate: (accountToDisplay as any).engagementRate || 0,
            isVerified: !!verified,
            verifiedType: verified
              ? accountToDisplay.metadata.verifiedType
              : null,
          });
        }
      }

      // Check if the user's Twitter account is registered
      if (connected && publicKey && currentSocialAccount) {
        setIsCheckingAccount(true);

        setAccountRegistered(true);
        setIsCheckingAccount(false);
      }

      setLoading(false);
    };

    loadUserData();
  }, [
    connected,
    publicKey,
    currentSocialAccount,
    currentTeamId,
    id,
    socialAccountTeamMemberships,
  ]);

  // Add useEffect to fetch available slots
  useEffect(() => {
    const fetchAvailableSlots = async () => {
      if (!connected || !publicKey || !currentSocialAccount) return;

      try {
        setLoading(true);
        setError(null);
        const url = `/api/users/slots/auction-eligible?socialAccountId=${currentSocialAccount.id}${currentTeamId ? `&teamId=${currentTeamId}` : ""}`;
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error("Failed to fetch available slots");
        }
        const data = await response.json();
        const formattedSlots = (data.slots || []).map((slot: any) => ({
          ...slot,
          date: slot.specificDate,
          time: slot.startTime,
        }));
        setAvailableSlots(formattedSlots);
      } catch (err) {
        console.error("Error fetching available slots:", err);
        setError("Failed to load available slots. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    if (accountRegistered) {
      fetchAvailableSlots();
    }
  }, [
    connected,
    publicKey,
    accountRegistered,
    currentSocialAccount,
    currentTeamId,
  ]);

  // Add handler for selecting a slot
  useEffect(() => {
    if (selectedSlotId) {
      const slot = availableSlots.find((slot) => slot.id === selectedSlotId);
      if (slot) {
        setSelectedSlot(slot);
        // Set maxRevisions in auction form to match slot
        setAuctionFormData((prev) => ({
          ...prev,
          maxRevisions: slot.maxRevisions,
        }));
      }
    } else {
      setSelectedSlot(null);
    }
  }, [selectedSlotId, availableSlots]);

  // Effect to determine suggested price based on user's followers
  useEffect(() => {
    const updateSuggestedPrice = async () => {
      if (!connected || !publicKey || !accountRegistered) return;

      try {
        // Determine suggested price based on user's followers count
        // TODO: Fetch from DB

        const followerCount = userDetails.followerCount;

        // TODO: suggested price should be very dynamic
        if (followerCount > 100000) {
          setSuggestedPrice(500);
        } else if (followerCount > 50000) {
          setSuggestedPrice(250);
        } else if (followerCount > 10000) {
          setSuggestedPrice(100);
        } else {
          setSuggestedPrice(50);
        }
      } catch (err) {
        console.error("Error setting suggested price:", err);
      }
    };

    updateSuggestedPrice();
  }, [connected, publicKey, accountRegistered]);

  // Effect to provide pricing feedback
  useEffect(() => {
    // Check and provide feedback on pricing
    const price = Number(auctionFormData.basePrice);
    if (price) {
      if (price < suggestedPrice * 0.5) {
        setPricingFeedback({
          message:
            "This price is significantly below the suggested minimum. You may not attract serious bidders.",
          type: "warning",
        });
      } else if (price > suggestedPrice * 3) {
        setPricingFeedback({
          message:
            "This price is significantly above the suggested range. This may limit the number of bidders.",
          type: "warning",
        });
      } else {
        setPricingFeedback({ message: "", type: "" });
      }
    } else {
      setPricingFeedback({ message: "", type: "" });
    }
  }, [auctionFormData.basePrice, suggestedPrice]);

  // Add this handler function for the form submit
  const handleSelectSlot = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!connected || !publicKey || !accountRegistered) {
      setError("Please connect your wallet and register your account first");
      return;
    }
    if (!selectedSlotId || !selectedSlot) {
      setError("Please select an available slot");
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      // Check if the slot already has a blockchain ID
      if (!selectedSlot.blockchainSlotId) {
        // Create slot on blockchain if it doesn't exist yet
        const slotTime = dateTimeToBlockchainFormat(
          selectedSlot.date,
          selectedSlot.time
        );
        // Create blockchain slot

        // TODO: // Fake Result

        const result = {
          signature: nanoid(),
          slotPDA: new Keypair().publicKey,
        };

        // const result = await createSlotMutation({
        //   twitterAccountPDA: twitterAccount!.publicKey,
        //   slotTime: slotTime.toNumber(),
        //   expectedEngagement: Math.floor(
        //     (selectedSlot.expectedEngagement || 0) * 10
        //   ),
        //   maxRevisions: selectedSlot.maxRevisions,
        //   historicalEngagement: null,
        // });

        if (result && result.signature) {
          // Update the slot with the blockchain ID
          console.log(result.slotPDA, " result pda");
          const blockchainSlotId = result.slotPDA.toString();
          // Update the slot in the database with the blockchain ID
          const updateResponse = await fetch(
            `/api/users/slots/${selectedSlot.id}/blockchain`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                blockchainSlotId,
                teamId: selectedSlot.teamId,
              }),
            }
          );
          if (updateResponse.status === 403) {
            toast.error(
              "You do not have permission to create an auction for this slot."
            );
            setSubmitting(false);
            return;
          }
          if (!updateResponse.ok) {
            throw new Error("Failed to update slot with blockchain ID");
          }
          // Update the local slot object
          selectedSlot.blockchainSlotId = blockchainSlotId;
        }
      }
      // Store selected slot for use in next steps
      setCreatedSlot(selectedSlot);
      setSlotCreated(true);

      setAuctionFormData((prev) => ({
        ...prev,
        maxRevisions: selectedSlot.maxRevisions,
      }));

      // Move to step 2
      setCurrentStep(2);
    } catch (err) {
      console.error("Error processing slot:", err);
      setError("Failed to process the selected slot. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Function to validate Solana address
  const validateSolanaAddress = async (address: string) => {
    // Reset validation state
    setNftValidation({
      isValidating: true,
      isValid: false,
      collectionName: "",
      collectionSymbol: "",
      collectionSize: 0,
      error: "",
    });
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 800));
    // Basic validation for Solana address format
    const solanaAddressRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    if (!solanaAddressRegex.test(address)) {
      setNftValidation({
        isValidating: false,
        isValid: false,
        collectionName: "",
        collectionSymbol: "",
        collectionSize: 0,
        error: "Invalid Solana address format",
      });
      return;
    }
    try {
      // For demo purposes, we'll simulate different responses based on the address
      // In a real app, you would make an actual API call to Solana
      // Simulate successful validation
      if (address.startsWith("So1")) {
        setNftValidation({
          isValidating: false,
          isValid: true,
          collectionName: "Solana Monkeys",
          collectionSymbol: "SMON",
          collectionSize: 10000,
          error: "",
        });
      } else if (address.startsWith("8o")) {
        setNftValidation({
          isValidating: false,
          isValid: true,
          collectionName: "Degens",
          collectionSymbol: "DEGEN",
          collectionSize: 5555,
          error: "",
        });
      } else if (address.length === 44) {
        // Generate a random collection for demonstration
        const names = [
          "Pixel Warriors",
          "Space Voyagers",
          "Crypto Punks",
          "Solana Stars",
        ];
        const symbols = ["PWAR", "SVOY", "CPUNK", "SSTAR"];
        const randomIndex = Math.floor(Math.random() * names.length);
        setNftValidation({
          isValidating: false,
          isValid: true,
          collectionName: names[randomIndex],
          collectionSymbol: symbols[randomIndex],
          collectionSize: 1000 + Math.floor(Math.random() * 9000),
          error: "",
        });
      } else {
        // Simulate collection not found
        setNftValidation({
          isValidating: false,
          isValid: false,
          collectionName: "",
          collectionSymbol: "",
          collectionSize: 0,
          error: "Collection not found",
        });
      }
    } catch (error) {
      // Handle errors
      setNftValidation({
        isValidating: false,
        isValid: false,
        collectionName: "",
        collectionSymbol: "",
        collectionSize: 0,
        error: "Error validating collection",
      });
    }
  };

  const handleAuctionFormChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    if (name === "category") return;
    setAuctionFormData((prev) => ({ ...prev, [name]: value }));

    // Special handling for visibility change
    if (name === "visibility" && value === "public") {
      setAuctionFormData((prev) => ({
        ...prev,
        nftRequirement: "",
        nftCustomAddress: "",
      }));
      // Reset NFT validation
      setNftValidation({
        isValidating: false,
        isValid: false,
        collectionName: "",
        collectionSymbol: "",
        collectionSize: 0,
        error: "",
      });
    }
    // Clear custom address if not using custom NFT
    if (name === "nftRequirement" && value !== "custom") {
      setAuctionFormData((prev) => ({ ...prev, nftCustomAddress: "" }));
      // Reset NFT validation
      setNftValidation({
        isValidating: false,
        isValid: false,
        collectionName: "",
        collectionSymbol: "",
        collectionSize: 0,
        error: "",
      });
    }
    // Handle NFT address validation
    if (name === "nftCustomAddress" && value.length >= 32) {
      validateSolanaAddress(value);
    } else if (name === "nftCustomAddress") {
      setNftValidation((prev) => ({
        ...prev,
        isValidating: false,
        isValid: false,
        error: value.length > 0 ? "" : "Enter a Solana collection address",
      }));
    }
  };

  const handleCategorySelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedCategory = e.target.value;
    if (
      selectedCategory &&
      !auctionFormData.category.includes(selectedCategory)
    ) {
      setAuctionFormData((prev) => ({
        ...prev,
        category: [...prev.category, selectedCategory],
      }));
    }
  };

  const handleRemoveCategory = (categoryToRemove: string) => {
    setAuctionFormData((prev) => ({
      ...prev,
      category: prev.category.filter((cat) => cat !== categoryToRemove),
    }));
  };

  const handleCreateAuction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!connected || !publicKey || !accountRegistered || !createdSlot) {
      setError(
        "Please connect your wallet, register your account, and create a slot first"
      );
      return;
    }
    // Validate that NFT collection is valid if using custom collection
    if (
      auctionFormData.visibility === "invite" &&
      auctionFormData.nftRequirement === "custom" &&
      !nftValidation.isValid
    ) {
      setError("Please enter a valid Solana NFT collection address.");
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      // Get the blockchain slot ID
      const blockchainSlotId = createdSlot.blockchainSlotId;
      if (!blockchainSlotId) {
        throw new Error("Blockchain slot ID not found");
      }
      // Now we have a blockchain slot ID, so we can create the auction
      console.log(blockchainSlotId, "lolo");
      const slotPublicKey = new PublicKey(blockchainSlotId);
      // // Create auction parameters
      // Convert to USDC format (6 decimals)
      const basePrice = Math.floor(parseFloat(auctionFormData.basePrice));
      // Calculate auction start time
      const startDate = new Date(auctionFormData.auctionStartDate);
      const startsAt = Math.floor(startDate.getTime() / 1000); // Unix timestamp in seconds
      // Calculate duration and endsAt
      const durationHours = parseFloat(auctionFormData.duration);
      const durationSeconds = Math.floor(durationHours * 3600);
      const endsAt = startsAt + durationSeconds;

      // Determine if NFT is required and which collection
      const nftRequired = auctionFormData.visibility === "invite";
      let nftCollection: PublicKey | undefined = undefined;
      if (nftRequired) {
        if (
          auctionFormData.nftRequirement === "custom" &&
          auctionFormData.nftCustomAddress
        ) {
          try {
            nftCollection = new PublicKey(auctionFormData.nftCustomAddress);
          } catch (err) {
            throw new Error("Invalid NFT collection address");
          }
        } else {
          // For non-custom collections, we would use predefined addresses
          nftCollection = new PublicKey(
            "So11111111111111111111111111111111111111112"
          );
        }
      }

      // Create the auction using our hook
      const result = await createAuctionMutation({
        title: auctionFormData.title,
        description: auctionFormData.description,
        category: auctionFormData.category,
        basePrice,
        startsAt: startsAt,
        endsAt: endsAt,
        duration: durationSeconds,
        nftRequired,
        nftCollection,
        maxRevisions: auctionFormData.maxRevisions,
        slotId: createdSlot.id,
        visibility: auctionFormData.visibility,
        creatorTeamId: currentTeamId!,
        socialAccountId: currentSocialAccount?.id!, // Pass the current social account ID
      });
      if (result && result.signature) {
        // Mark the slot as auctioned in the database via API
        const markAuctionedResponse = await fetch(
          `/api/users/slots/${createdSlot.id}/auction`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              auctionId: result.auctionPDA.toString(),
              blockchainSlotId,
              teamId: createdSlot.teamId,
            }),
          }
        );
        if (!markAuctionedResponse.ok) {
          const errorData = await markAuctionedResponse.json();
          const errorMessage =
            errorData.error || "Failed to mark slot as auctioned in database";
          console.warn(
            "Failed to mark slot as auctioned in database",
            errorMessage
          );
          toast.error(errorMessage);
          setError(errorMessage);
          setSubmitting(false);
          return;
        }

        //TODO::
        toast.success(result.signature);
        // Redirect to the auction page
        router.push("/slots");
      }
    } catch (err) {
      console.error("Error creating auction:", err);
      setError(
        `Failed to create auction: ${err instanceof Error ? err.message : "Unknown error"}`
      );
      setSubmitting(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Show loading state
  if (loading || isCheckingAccount) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <header className="border-b border-neutral-800">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-white">
                Create Premium Slot Auction
              </h1>
            </div>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-6">
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="h-8 w-8 text-blue-500 animate-spin mb-4" />
            <p className="text-neutral-400">Loading your account data...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!connected || !publicKey) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <header className="border-b border-neutral-800">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-white">
                Create Premium Slot Auction
              </h1>
            </div>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-12">
          <div className="text-center p-8 border border-neutral-800 rounded-xl bg-neutral-900">
            <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">
              Wallet Connection Required
            </h2>
            <p className="text-neutral-400 mb-6">
              Please connect your Solana wallet to create a premium slot
              auction.
            </p>
            <div className="flex flex-col space-y-4 max-w-md mx-auto">
              <div className="flex justify-center">
                <WalletMultiButton className="rounded-full bg-blue-500 px-4 py-2 text-white transition-colors hover:bg-blue-600" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Show registration required state if no Twitter account is registered
  if (connected && publicKey && !accountRegistered) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <header className="border-b border-neutral-800">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-white">
                Create Premium Slot Auction
              </h1>
            </div>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-12">
          <div className="text-center p-8 border border-neutral-800 rounded-xl bg-neutral-900">
            <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">
              Registration Required
            </h2>
            <p className="text-neutral-400 mb-6">
              You need to register your Twitter account with Harmonia Helm
              before creating slots.
            </p>
            <div className="flex flex-col space-y-4 max-w-md mx-auto">
              <Link
                href="/settings/link-with-helm"
                className="inline-flex items-center justify-center px-4 py-3 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
              >
                Register Your Account
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <p className="text-sm text-neutral-400">
                This is a one-time process that links your Twitter account with
                your Solana wallet.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="bg-black min-h-screen text-neutral-200">
      {/* Header */}
      <header className="border-b border-neutral-800">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center">
            <h1 className="text-xl font-bold text-white">
              Create Premium Slot Auction
            </h1>
          </div>
        </div>
      </header>
      {/* Progress Indicator */}
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <div className="flex items-center">
          <div className="flex items-center">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full ${currentStep >= 1 ? "bg-blue-500" : "bg-neutral-700"}`}
            >
              {currentStep > 1 ? (
                <Check className="h-5 w-5 text-white" />
              ) : (
                <span className="text-white font-medium">1</span>
              )}
            </div>
            <span className="ml-2 text-sm font-medium text-white">
              Create Slot
            </span>
          </div>
          <div
            className={`flex-1 h-1 mx-2 ${currentStep >= 2 ? "bg-blue-500" : "bg-neutral-700"}`}
          ></div>
          <div className="flex items-center">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full ${currentStep >= 2 ? "bg-blue-500" : "bg-neutral-700"}`}
            >
              {currentStep > 2 ? (
                <Check className="h-5 w-5 text-white" />
              ) : (
                <span className="text-white font-medium">2</span>
              )}
            </div>
            <span className="ml-2 text-sm font-medium text-white">
              Auction Details
            </span>
          </div>
          <div
            className={`flex-1 h-1 mx-2 ${currentStep >= 3 ? "bg-blue-500" : "bg-neutral-700"}`}
          ></div>
          <div className="flex items-center">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full ${currentStep >= 3 ? "bg-blue-500" : "bg-neutral-700"}`}
            >
              <span className="text-white font-medium">3</span>
            </div>
            <span className="ml-2 text-sm font-medium text-white">
              Configure & Submit
            </span>
          </div>
        </div>
      </div>
      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6">
        {/* Error Message */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}
        {/* User Account Info Panel */}
        <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 p-4 mb-6">
          <div className="flex items-center">
            <img
              src={userDetails.profileImageUrl}
              alt="Your profile"
              className="h-12 w-12 rounded-full border-2 border-blue-500"
            />
            <div className="ml-4">
              <h3 className="font-bold text-white">
                {userDetails.handle ? `@${userDetails.handle}` : "Your Account"}
              </h3>
              <div className="flex items-center text-sm text-neutral-400 mt-1">
                <Users className="h-4 w-4 mr-1 text-blue-400" />
                <span>Followers: {userDetails.followerCount}</span>
                <span className="mx-2">•</span>
                <span>
                  Engagement rate:{" "}
                  {userDetails.engagementRate == 0
                    ? "No data for now"
                    : userDetails.engagementRate}
                </span>
              </div>
            </div>
          </div>
        </div>
        {/* Form Content */}
        <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-900">
          {/* Step 1: Create Slot */}
          {currentStep === 1 && (
            <form onSubmit={handleSelectSlot} className="p-5 space-y-6">
              <h2 className="text-lg font-bold text-white">
                Step 1: Select Content Slot
              </h2>
              <p className="text-neutral-400 mb-4">
                Choose an available content slot to auction, or create a new
                one.
              </p>
              {/* Available Slots */}
              {availableSlots.length > 0 ? (
                <div>
                  <label
                    htmlFor="slot"
                    className="block text-sm font-medium text-neutral-300 mb-2"
                  >
                    Select Available Slot
                  </label>
                  <div className="relative rounded-lg">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-blue-400" />
                    </div>
                    <select
                      id="slot"
                      name="slot"
                      value={selectedSlotId}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        setSelectedSlotId(e.target.value)
                      }
                      required
                      className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                    >
                      <option value="" disabled>
                        Select an available slot
                      </option>
                      {availableSlots.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {formatSlotDate(slot.date)} at{" "}
                          {formatSlotTimeWithTimezone(slot.time, timezone)} -{" "}
                          {(slot.expectedEngagement ?? 0).toFixed(1)}% expected
                          engagement
                        </option>
                      ))}
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <ChevronDown className="h-4 w-4 text-neutral-400" />
                    </div>
                  </div>
                  <div className="mt-2 flex justify-between items-center">
                    <p className="text-sm text-neutral-400">
                      Note: You will not be able to make another post 15mins ±
                      of this slot timeframe.
                    </p>
                    <a
                      href="/content/calendar/slot"
                      className="text-sm text-blue-400 hover:text-blue-300 transition-colors flex items-center"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Manage Slots
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-center p-8 border border-neutral-800 rounded-xl bg-neutral-950">
                  <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
                  <h2 className="text-xl font-bold text-white mb-2">
                    No Available Slots
                  </h2>
                  <p className="text-neutral-400 mb-6">
                    You need to create content slots before you can auction them
                    to sponsors.
                  </p>
                  <a
                    href="/content/calendar/slot"
                    className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Slots
                  </a>
                </div>
              )}
              {/* Selected Slot Details */}
              {selectedSlot && (
                <>
                  <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                    <h3 className="text-sm font-medium text-white mb-3">
                      Selected Slot Details
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="text-sm">
                        <span className="text-neutral-400">Date: </span>
                        <span className="text-white">
                          {formatSlotDate(selectedSlot.date)}
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-neutral-400">Time: </span>
                        <span className="text-white">
                          {formatSlotTimeWithTimezone(
                            selectedSlot.time,
                            timezone
                          )}
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-neutral-400">
                          Expected Engagement:{" "}
                        </span>
                        <span className="text-white font-medium">
                          {(selectedSlot.expectedEngagement ?? 0).toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-neutral-400">
                          Maximum Revisions:{" "}
                        </span>
                        <span className="text-white font-medium">
                          {selectedSlot.maxRevisions}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Max Revisions */}
                  <div>
                    <label
                      htmlFor="maxRevisions"
                      className="block text-sm font-medium text-neutral-300 mb-2"
                    >
                      Maximum Revisions
                      <span className="ml-1 text-neutral-500">
                        (How many content revisions will you offer?)
                      </span>
                    </label>
                    <div className="relative rounded-lg">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <ListChecks className="h-5 w-5 text-blue-400" />
                      </div>
                      <select
                        id="maxRevisions"
                        name="maxRevisions"
                        value={selectedSlot.maxRevisions}
                        onChange={(e) => {
                          setSelectedSlot((prev) => {
                            if (!prev) {
                              return null;
                            }
                            //
                            return {
                              ...prev,
                              maxRevisions: parseInt(e.target.value),
                            };
                          });
                        }}
                        required
                        className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                      >
                        <option value="1">1 revision</option>
                        <option value="2">2 revisions</option>
                        <option value="3">3 revisions</option>
                        <option value="5">5 revisions</option>
                        <option value="7">7 revisions</option>
                        <option value="999">Unlimited revisions</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <ChevronDown className="h-4 w-4 text-neutral-400" />
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-neutral-400">
                      This determines how many times the sponsor can request
                      changes to the content.
                    </p>
                  </div>
                </>
              )}
              {/* Submit Button */}
              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting || !selectedSlotId || !connected}
                  className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white ${
                    submitting || !selectedSlotId || !connected
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black`}
                >
                  {submitting ? (
                    <>
                      <Loader className="animate-spin h-4 w-4 mr-2" />
                      Processing...
                    </>
                  ) : !connected ? (
                    "Connect Wallet to Continue"
                  ) : !selectedSlotId ? (
                    "Select a Slot to Continue"
                  ) : (
                    <>
                      Create an Auction for the Slot
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
          {/* Step 2: Basic Auction Details */}
          {currentStep === 2 && (
            <form className="p-5 space-y-6">
              <h2 className="text-lg font-bold text-white">
                Step 2: Auction Details
              </h2>
              <p className="text-neutral-400 mb-4">
                Set up the basic information for your auction.
              </p>
              {/* Created Slot Details */}
              {createdSlot && (
                <div className="bg-neutral-950 p-4 rounded-xl border border-green-800 mb-4">
                  <h3 className="text-sm font-medium text-green-400 flex items-center">
                    <Check className="h-4 w-4 mr-2" />
                    Slot Successfully Created
                  </h3>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="text-sm">
                      <span className="text-neutral-400">Date: </span>
                      <span className="text-white">
                        {formatSlotDate(createdSlot.date)}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-neutral-400">Time: </span>
                      <span className="text-white">
                        {formatSlotTimeWithTimezone(createdSlot.time, timezone)}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-neutral-400">Engagement: </span>
                      <span className="text-white">
                        {(createdSlot.expectedEngagement ?? 0).toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-neutral-400">Revisions: </span>
                      <span className="text-white">
                        {createdSlot.maxRevisions}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              {/* Title */}
              <div>
                <label
                  htmlFor="title"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Auction Title
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={auctionFormData.title}
                  onChange={handleAuctionFormChange}
                  required
                  className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="e.g., 'Prime Time Content Slot'"
                />
              </div>
              {/* Description */}
              <div>
                <label
                  htmlFor="description"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={auctionFormData.description}
                  onChange={handleAuctionFormChange}
                  rows={4}
                  required
                  className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="Describe what the winner will get, audience details, and any other important information."
                />
              </div>
              {/* Category */}
              <div>
                <label
                  htmlFor="category"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Category
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {auctionFormData.category.map((cat) => (
                    <div
                      key={cat}
                      className="flex items-center bg-blue-500/20 text-blue-300 rounded-full px-3 py-1 text-sm font-medium border border-blue-500/30"
                    >
                      <span>{cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat)}
                        className="ml-2 text-blue-300 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="relative rounded-lg">
                  <select
                    id="category"
                    name="category"
                    value=""
                    onChange={handleCategorySelect}
                    required={auctionFormData.category.length === 0}
                    className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                  >
                    <option value="" disabled>
                      Select categories...
                    </option>
                    <option value="tech">Technology</option>
                    <option value="crypto">Cryptocurrency</option>
                    <option value="food">Food & Dining</option>
                    <option value="fashion">Fashion & Style</option>
                    <option value="fitness">Health & Fitness</option>
                    <option value="travel">Travel</option>
                    <option value="business">Business</option>
                    <option value="entertainment">Entertainment</option>
                    <option value="other">Other</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  </div>
                </div>
              </div>
              {/* Base Price */}
              <div>
                <label
                  htmlFor="basePrice"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Base Price ($)
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-blue-400" />
                  </div>
                  <input
                    type="number"
                    id="basePrice"
                    name="basePrice"
                    value={auctionFormData.basePrice}
                    onChange={handleAuctionFormChange}
                    min="1"
                    required
                    className="block w-full pl-10 pr-4 bg-black border border-neutral-700 rounded-lg py-2.5 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="0.00"
                  />
                </div>
                <div className="mt-2 flex items-center">
                  <p className="text-sm text-neutral-400">
                    Suggested base price:{" "}
                    <span className="text-white font-medium">
                      ${suggestedPrice.toFixed(2)}
                    </span>
                  </p>
                </div>
                {/* Price Warning */}
                {pricingFeedback.message && (
                  <div
                    className={`mt-2 flex items-start text-sm ${pricingFeedback.type === "warning" ? "text-yellow-500" : "text-red-500"}`}
                  >
                    <AlertTriangle className="h-4 w-4 mr-1 flex-shrink-0 mt-0.5" />
                    <p>{pricingFeedback.message}</p>
                  </div>
                )}
              </div>
              {/* Navigation Buttons */}
              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-4 py-2 border border-neutral-600 rounded-full text-neutral-300 hover:bg-neutral-800 transition-colors flex items-center"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={
                    !auctionFormData.title ||
                    !auctionFormData.description ||
                    auctionFormData.category.length === 0 ||
                    !auctionFormData.basePrice
                  }
                  className={`px-6 py-2 rounded-full text-white flex items-center ${
                    !auctionFormData.title ||
                    !auctionFormData.description ||
                    auctionFormData.category.length === 0 ||
                    !auctionFormData.basePrice
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } transition-colors`}
                >
                  Continue
                  <ArrowRight className="ml-2 h-4 w-4" />
                </button>
              </div>
            </form>
          )}
          {/* Step 3: Auction Configuration & Submit */}
          {currentStep === 3 && (
            <form onSubmit={handleCreateAuction} className="p-5 space-y-6">
              <h2 className="text-lg font-bold text-white">
                Step 3: Configure & Submit Auction
              </h2>
              <p className="text-neutral-400 mb-4">
                Set final details and submit your auction to the marketplace.
              </p>
              {/* Auction Start Date */}
              <div>
                <label
                  htmlFor="auctionStartDate"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Auction Start Date
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Calendar className="h-5 w-5 text-blue-400" />
                  </div>
                  <input
                    type="datetime-local"
                    id="auctionStartDate"
                    name="auctionStartDate"
                    value={auctionFormData.auctionStartDate}
                    onChange={handleAuctionFormChange}
                    min={getLocalDateTimeString(new Date())} // Format: YYYY-MM-DDTHH:MM
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
                <p className="mt-2 text-sm text-neutral-400">
                  Default is today. You can schedule auctions to start in the
                  future.
                </p>
              </div>
              {/* Duration */}
              <div>
                <label
                  htmlFor="duration"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Auction Duration
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Clock className="h-5 w-5 text-blue-400" />
                  </div>
                  <select
                    id="duration"
                    name="duration"
                    value={auctionFormData.duration}
                    onChange={handleAuctionFormChange}
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                  >
                    <option value="0.083"> (5 mins) </option>
                    <option value="0.25"> (15 mins) </option>
                    <option value="0.5">(30 mins) </option>
                    <option value="1">1 hour (60 mins) </option>
                    <option value="6">6 hours (360 mins)</option>
                    <option value="12">12 hours (1/2 day) </option>
                    <option value="24">24 hours (1 day)</option>
                    <option value="48">48 hours (2 days)</option>
                    <option value="72">72 hours (3 days)</option>
                    <option value="96">96 hours (4 days)</option>
                    <option value="120">120 hours (5 days)</option>
                    <option value="168">168 hours (7 days)</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  </div>
                </div>
              </div>
              {/* Visibility */}
              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-3">
                  Auction Visibility
                </label>
                <div className="space-y-3">
                  <div className="flex items-center p-3 rounded-lg border border-neutral-800 bg-neutral-950 hover:border-neutral-700 transition-colors">
                    <input
                      id="visibility-public"
                      name="visibility"
                      type="radio"
                      value="public"
                      checked={auctionFormData.visibility === "public"}
                      onChange={handleAuctionFormChange}
                      className="h-4 w-4 text-blue-500 border-neutral-700 focus:ring-blue-500 focus:ring-offset-black"
                    />
                    <label
                      htmlFor="visibility-public"
                      className="ml-3 block text-sm font-medium text-white"
                    >
                      Public (Anyone can bid)
                    </label>
                  </div>
                  <div className="flex items-center p-3 rounded-lg border border-neutral-800 bg-neutral-950 hover:border-neutral-700 transition-colors">
                    <input
                      id="visibility-invite"
                      name="visibility"
                      type="radio"
                      value="invite"
                      checked={auctionFormData.visibility === "invite"}
                      onChange={handleAuctionFormChange}
                      className="h-4 w-4 text-blue-500 border-neutral-700 focus:ring-blue-500 focus:ring-offset-black"
                    />
                    <label
                      htmlFor="visibility-invite"
                      className="ml-3 block text-sm font-medium text-white"
                    >
                      NFT-gated (Only users with a specific NFT can bid)
                    </label>
                  </div>
                </div>
              </div>
              {/* NFT Requirement - only show if invite-only */}
              {auctionFormData.visibility === "invite" && (
                <div>
                  <label
                    htmlFor="nftRequirement"
                    className="block text-sm font-medium text-neutral-300 mb-2"
                  >
                    Required NFT Collection
                  </label>
                  <div className="relative rounded-lg">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <ShieldCheck className="h-5 w-5 text-blue-400" />
                    </div>
                    <select
                      id="nftRequirement"
                      name="nftRequirement"
                      value={auctionFormData.nftRequirement}
                      onChange={handleAuctionFormChange}
                      required={auctionFormData.visibility === "invite"}
                      className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                    >
                      <option value="" disabled>
                        Select required NFT
                      </option>
                      <option value="premium-members">
                        Premium Members Collection
                      </option>
                      <option value="early-adopters">
                        Early Adopters Collection
                      </option>
                      <option value="vip-pass">VIP Pass Collection</option>
                      <option value="custom">Custom Collection Address</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <ChevronDown className="h-4 w-4 text-neutral-400" />
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-neutral-400">
                    Only users who own an NFT from this collection will be able
                    to view and bid on your auction.
                  </p>
                  {/* Custom NFT Address Input */}
                  {auctionFormData.nftRequirement === "custom" && (
                    <div className="mt-4">
                      <label
                        htmlFor="nftCustomAddress"
                        className="block text-sm font-medium text-neutral-300 mb-2"
                      >
                        Solana NFT Collection Address
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          id="nftCustomAddress"
                          name="nftCustomAddress"
                          value={auctionFormData.nftCustomAddress}
                          onChange={handleAuctionFormChange}
                          required={auctionFormData.nftRequirement === "custom"}
                          placeholder="e.g., So1aNA..."
                          className={`block w-full bg-black border ${
                            nftValidation.isValid
                              ? "border-green-500"
                              : nftValidation.error
                                ? "border-red-500"
                                : "border-neutral-700"
                          } rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm`}
                        />
                        {nftValidation.isValidating && (
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <div className="animate-spin h-5 w-5 border-2 border-blue-500 rounded-full border-t-transparent"></div>
                          </div>
                        )}
                      </div>
                      {/* NFT Collection Details */}
                      {nftValidation.isValid ? (
                        <div className="mt-3 p-3 bg-neutral-950 border border-green-800 rounded-lg">
                          <h4 className="text-sm font-medium text-white">
                            Collection Details
                          </h4>
                          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-neutral-400">Name: </span>
                              <span className="text-white">
                                {nftValidation.collectionName}
                              </span>
                            </div>
                            <div>
                              <span className="text-neutral-400">Symbol: </span>
                              <span className="text-white">
                                {nftValidation.collectionSymbol}
                              </span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-neutral-400">Size: </span>
                              <span className="text-white">
                                {nftValidation.collectionSize.toLocaleString()}{" "}
                                items
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : nftValidation.error ? (
                        <div className="mt-2 text-sm text-red-500">
                          {nftValidation.error}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
              {/* Final Summary */}
              <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                <h3 className="text-sm font-medium text-white mb-3">
                  Auction Summary
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Slot Date/Time:</span>
                    <span className="text-white">
                      {createdSlot?.date && createdSlot?.time
                        ? `${formatSlotDate(
                            createdSlot.date
                          )} at ${formatSlotTimeWithTimezone(
                            createdSlot.time,
                            timezone
                          )}`
                        : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">
                      Number of Revisions
                    </span>
                    <span className="text-white">
                      {createdSlot?.maxRevisions}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Title:</span>
                    <span className="text-white">{auctionFormData.title}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Category:</span>
                    <span className="text-white text-right">
                      {auctionFormData.category
                        .map((c) => c.charAt(0).toUpperCase() + c.slice(1))
                        .join(", ")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Base Price:</span>
                    <span className="text-white">
                      ${auctionFormData.basePrice}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Auction Start:</span>
                    <span className="text-white">
                      {auctionFormData.auctionStartDate}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Duration:</span>
                    <span className="text-white">
                      {auctionFormData.duration} hours
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Visibility:</span>
                    <span className="text-white">
                      {auctionFormData.visibility === "public"
                        ? "Public"
                        : "NFT-gated"}
                    </span>
                  </div>
                  {auctionFormData.visibility === "invite" && (
                    <div className="flex justify-between">
                      <span className="text-neutral-400">NFT Requirement:</span>
                      <span className="text-white">
                        {auctionFormData.nftRequirement === "custom"
                          ? nftValidation.collectionName || "Custom NFT"
                          : auctionFormData.nftRequirement.replace(/-/g, " ")}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              {/* Information Note */}
              <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 flex">
                <Info className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-white">
                    Important Information
                  </h3>
                  <div className="mt-2 text-sm text-neutral-400">
                    <p>
                      By creating this auction, you agree to provide the winning
                      bidder with a premium slot in your content schedule. You
                      will not be able to post your own content during this
                      reserved slot time.
                    </p>
                  </div>
                </div>
              </div>
              {/* Navigation Buttons */}
              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-4 py-2 border border-neutral-600 rounded-full text-neutral-300 hover:bg-neutral-800 transition-colors flex items-center"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    isCreatingAuction ||
                    !connected ||
                    (auctionFormData.visibility === "invite" &&
                      auctionFormData.nftRequirement === "custom" &&
                      !nftValidation.isValid)
                  }
                  className={`px-6 py-2 rounded-full text-white flex items-center ${
                    submitting ||
                    isCreatingAuction ||
                    !connected ||
                    (auctionFormData.visibility === "invite" &&
                      auctionFormData.nftRequirement === "custom" &&
                      !nftValidation.isValid)
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } transition-colors`}
                >
                  {submitting || isCreatingAuction ? (
                    <>
                      <Loader className="animate-spin h-4 w-4 mr-2" />
                      Creating Auction...
                    </>
                  ) : (
                    "Create Auction"
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
        {/* Help Section */}
        <div className="mt-6 p-4 rounded-xl border border-neutral-800 bg-neutral-900">
          <div className="flex items-start">
            <HelpCircle className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-white">Need Help?</h3>
              <p className="mt-1 text-sm text-neutral-400">
                Have questions about creating an auction? Check out our{" "}
                <a href="#" className="text-blue-400 hover:underline">
                  auction guidelines
                </a>{" "}
                or{" "}
                <a href="#" className="text-blue-400 hover:underline">
                  contact support
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default CreatePremiumSlotAuction;
