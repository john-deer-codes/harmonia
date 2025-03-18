// /app/slots/create/page.tsx

"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";
import Link from "next/link";
import { useSlot } from "@/hooks/helm/useSlot";
import { useAuction } from "@/hooks/helm/useAuction";
import { useTwitterAccount } from "@/hooks/helm/useTwitterAccount";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Keypair } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { TwitterAccount } from "@/services/helm/types";

interface EmptySlot {
  id: string;
  date: string;
  time: string;
  expectedEngagement: number;
  maxRevisions: number;
  publicKey: PublicKey;
  solSlot: any; // The actual slot data from blockchain
}

interface TwitterAccountWithFollowers extends TwitterAccount {
  followers: number;
}

const CreatePremiumSlotAuction = () => {
  const router = useRouter();
  const { publicKey, connected } = useWallet();
  const { fetchSlot, fetchCreatorSlots, createSlot, getSlotStatusString } =
    useSlot();
  const { createAuction } = useAuction();
  const { fetchAccount } = useTwitterAccount("123456789"); // ID would come from authenticated user

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<EmptySlot[]>([]);
  const [userTwitterAccount, setUserTwitterAccount] = useState<any>(null);
  const [suggestedPrice, setSuggestedPrice] = useState(250);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    basePrice: "",
    slot: "", // Selected slot ID
    auctionStartDate: new Date().toISOString().split("T")[0], // Default to today
    duration: "72", // Default 72 hours
    category: "",
    visibility: "public",
    nftRequirement: "", // For invite-only auctions
    nftCustomAddress: "", // For custom NFT collections
    maxRevisions: "1", // Default to 1 revision
  });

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

  // Load user's twitter account and available slots
  useEffect(() => {
    const loadUserData = async () => {
      if (!connected || !publicKey) return;

      try {
        setLoading(true);
        setError(null);

        // Fetch user's Twitter account data
        // In a real app, this would use the authenticated user's Twitter ID
        const twitterAccount = await fetchAccount();
        setUserTwitterAccount(twitterAccount);

        // Fetch all available content slots for the creator
        const slots = await fetchCreatorSlots(publicKey);

        if (!slots) {
          setAvailableSlots([]);
          return;
        }

        // Filter for available slots (not being auctioned, etc)
        const availableSlots = await Promise.all(
          slots.map(async (slotData) => {
            try {
              // Check if the slot is available
              const statusString = await getSlotStatusString(
                slotData.publicKey
              );

              if (statusString === "available") {
                // IMPORTANT: In a real app, we would fetch extended slot details from a database
                // something like: const slotDetails = await fetchSlotDetailsFromDB(slotData.publicKey.toString());
                const slotDetails = await simulateFetchSlotDetails(slotData);

                return {
                  ...slotDetails,
                  publicKey: slotData.publicKey,
                  solSlot: slotData.account,
                };
              }
              return null;
            } catch (err) {
              console.error("Error processing slot:", err);
              return null;
            }
          })
        );

        setAvailableSlots(availableSlots.filter(Boolean) as EmptySlot[]);

        // Determine suggested price based on user's followers count
        // In a real app, this would use actual metrics and algorithm

        /// Fetch followers from the db;
        //
        /// const followerCount = twitterAccount?.followerCount || 0;

        const followerCount = 0;

        //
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
        console.error("Error loading user data:", err);
        setError("Failed to load your account data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadUserData();
  }, [connected, publicKey, fetchAccount, fetchCreatorSlots]);

  // Simulate fetching slot details from a database
  const simulateFetchSlotDetails = async (
    slotData: any
  ): Promise<EmptySlot> => {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    // In a real app, we would use the slot PDA to fetch detailed info from a database
    // For now, we'll generate some data based on the slot data

    const slotDate = new Date(slotData.account.slotDate.toNumber() * 1000);
    const formattedDate = slotDate.toISOString().split("T")[0];

    // Generate a random engagement rate based on the slot date
    const randomFactor =
      (slotData.publicKey.toString().charCodeAt(0) % 30) / 10;
    const expectedEngagement = 3.5 + randomFactor;

    return {
      id: slotData.publicKey.toString(),
      date: formattedDate,
      time: slotData.account.slotTime || "12:00", // Use the actual time from blockchain or default
      expectedEngagement,
      maxRevisions: slotData.account.maxRevisions || 3,
      publicKey: slotData.publicKey,
      solSlot: slotData.account,
    };
  };

  // Function to create a new content slot
  const handleCreateSlot = async () => {
    if (!connected || !publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Get tomorrow's date in seconds since epoch
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const slotDate = new BN(Math.floor(tomorrow.getTime() / 1000));

      // Create a new content slot
      const result = await createSlot(
        slotDate,
        "12:00", // Default time
        45, // Default expected engagement rate (4.5%)
        3 // Default max revisions
      );

      if (result) {
        // Fetch the updated list of slots
        const slots = await fetchCreatorSlots(publicKey);

        if (slots) {
          // Process slots again (similar to useEffect)
          const updatedAvailableSlots = await Promise.all(
            slots.map(async (slotData) => {
              try {
                const statusString = await getSlotStatusString(
                  slotData.publicKey
                );

                if (statusString === "available") {
                  const slotDetails = await simulateFetchSlotDetails(slotData);

                  return {
                    ...slotDetails,
                    publicKey: slotData.publicKey,
                    solSlot: slotData.account,
                  };
                }
                return null;
              } catch (err) {
                console.error("Error processing slot:", err);
                return null;
              }
            })
          );

          setAvailableSlots(
            updatedAvailableSlots.filter(Boolean) as EmptySlot[]
          );
        }
      }
    } catch (err) {
      console.error("Error creating slot:", err);
      setError("Failed to create a new slot. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    // Check and provide feedback on pricing
    const price = Number(formData.basePrice);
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
  }, [formData.basePrice, suggestedPrice]);

  // Function to simulate fetching Solana NFT collection data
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

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Special handling for visibility change
    if (name === "visibility" && value === "public") {
      setFormData((prev) => ({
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
      setFormData((prev) => ({ ...prev, nftCustomAddress: "" }));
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

  const getSlotDetails = (slotId: string) => {
    return availableSlots.find((slot) => slot.id === slotId);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!connected || !publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    // Validate that a slot is selected
    if (!formData.slot) {
      setError("Please select an available slot to auction.");
      return;
    }

    // Validate that NFT collection is valid if using custom collection
    if (
      formData.visibility === "invite" &&
      formData.nftRequirement === "custom" &&
      !nftValidation.isValid
    ) {
      setError("Please enter a valid Solana NFT collection address.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Get the selected slot
      const selectedSlot = getSlotDetails(formData.slot);

      if (!selectedSlot) {
        throw new Error("Selected slot not found");
      }

      // Create auction parameters
      const basePrice = new BN(
        Math.floor(parseFloat(formData.basePrice) * 1_000_000)
      ); // Convert to lamports

      // Calculate auction start time
      const startDate = new Date(formData.auctionStartDate);
      const startsAt = new BN(Math.floor(startDate.getTime() / 1000));

      // Calculate auction duration in seconds
      const durationSeconds = new BN(parseInt(formData.duration) * 3600); // Convert hours to seconds

      // Determine if NFT is required and which collection
      const nftRequired = formData.visibility === "invite";
      let nftCollection: PublicKey | null = null;

      if (nftRequired) {
        if (formData.nftRequirement === "custom" && formData.nftCustomAddress) {
          try {
            nftCollection = new PublicKey(formData.nftCustomAddress);
          } catch (err) {
            throw new Error("Invalid NFT collection address");
          }
        } else {
          // For non-custom collections, we would use predefined addresses
          // Here we're just using a placeholder
          nftCollection = new PublicKey(
            "So11111111111111111111111111111111111111112"
          );
        }
      }

      // Create a new keypair for the escrow account
      // In a real app, you'd manage this differently
      const escrowKeypair = Keypair.generate();

      // USDC mint address on Solana
      const usdcMint = new PublicKey(
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
      );

      // Create the auction
      const auctionResult = await createAuction(
        formData.title,
        formData.description,
        formData.category,
        basePrice,
        startsAt,
        durationSeconds,
        nftRequired,
        nftCollection,
        selectedSlot.publicKey,
        escrowKeypair.publicKey,
        usdcMint
      );

      if (auctionResult) {
        // Success! Save additional auction details to database

        // IMPORTANT: In a real app, we would store additional auction details in a database
        // something like: await saveAuctionDetailsToDatabase({
        //   auctionId: auctionPda.toString(),
        //   title: formData.title,
        //   description: formData.description,
        //   ...other details
        // });

        // Instead, we'll just simulate that the data was saved
        await new Promise((resolve) => setTimeout(resolve, 500));

        // Redirect to the auction page
        router.push("/slots");
      }
    } catch (err) {
      console.error("Error creating auction:", err);
      setError(
        `Failed to create auction: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Render a message if no slots are available
  if (!loading && availableSlots.length === 0) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <header className="border-b border-neutral-800">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex items-center">
              <Link href="/slots">
                <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
                  <ArrowLeft className="h-5 w-5" />
                </button>
              </Link>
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
              No Available Slots
            </h2>
            <p className="text-neutral-400 mb-6">
              You need to create content slots before you can auction them to
              sponsors.
            </p>
            <button
              onClick={handleCreateSlot}
              disabled={submitting}
              className={`inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white ${
                submitting
                  ? "bg-blue-700 cursor-not-allowed"
                  : "bg-blue-500 hover:bg-blue-600"
              } transition-colors`}
            >
              {submitting ? (
                <>
                  <Loader className="animate-spin h-4 w-4 mr-2" />
                  Creating Slot...
                </>
              ) : (
                "Create a Slot"
              )}
            </button>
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
            <Link href="/slots">
              <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
                <ArrowLeft className="h-5 w-5" />
              </button>
            </Link>
            <h1 className="text-xl font-bold text-white">
              Create Premium Slot Auction
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6">
        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="h-8 w-8 text-blue-500 animate-spin mb-4" />
            <p className="text-neutral-400">Loading your account data...</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {!loading && (
          <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-900">
            {/* Your Account Info */}
            <div className="bg-neutral-950 p-4 border-b border-neutral-800">
              <div className="flex items-center">
                <img
                  src="/api/placeholder/60/60"
                  alt="Your profile"
                  className="h-12 w-12 rounded-full border-2 border-blue-500"
                />
                <div className="ml-4">
                  <h3 className="font-bold text-white">Your Account</h3>
                  <div className="flex items-center text-sm text-neutral-400 mt-1">
                    <Users className="h-4 w-4 mr-1 text-blue-400" />
                    <span>
                      {userTwitterAccount?.followerCount || "0"} followers
                    </span>
                    <span className="mx-2">•</span>
                    <span>
                      {userTwitterAccount?.engagementRate || "0%"} engagement
                      rate
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-6">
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
                  value={formData.title}
                  onChange={handleChange}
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
                  value={formData.description}
                  onChange={handleChange}
                  rows={4}
                  required
                  className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="Describe what the winner will get, audience details, and any other important information."
                />
              </div>

              {/* Slot Selection */}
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
                    value={formData.slot}
                    onChange={handleChange}
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                  >
                    <option value="" disabled>
                      Select an available slot
                    </option>
                    {availableSlots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {new Date(slot.date).toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        at {slot.time} - {slot.expectedEngagement.toFixed(1)}%
                        expected engagement
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  </div>
                </div>
                <div className="mt-2 flex justify-between items-center">
                  <p className="text-sm text-neutral-400">
                    Note: You will not be able to make another post during this
                    slot timeframe.
                  </p>
                  <button
                    type="button"
                    onClick={handleCreateSlot}
                    disabled={submitting}
                    className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    + Create New Slot
                  </button>
                </div>
              </div>

              {/* Selected Slot Details */}
              {formData.slot && (
                <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                  <h3 className="text-sm font-medium text-white mb-3">
                    Selected Slot Details
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-sm">
                      <span className="text-neutral-400">Date: </span>
                      <span className="text-white">
                        {getSlotDetails(formData.slot)?.date}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-neutral-400">Time: </span>
                      <span className="text-white">
                        {getSlotDetails(formData.slot)?.time}
                      </span>
                    </div>
                    <div className="text-sm col-span-2">
                      <span className="text-neutral-400">
                        Expected Engagement:{" "}
                      </span>
                      <span className="text-white font-medium">
                        {getSlotDetails(
                          formData.slot
                        )?.expectedEngagement.toFixed(1)}
                        %
                      </span>
                    </div>
                  </div>
                </div>
              )}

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
                    value={formData.basePrice}
                    onChange={handleChange}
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

              {/* Maximum Revisions */}
              <div>
                <label
                  htmlFor="maxRevisions"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Maximum Revisions
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <ListChecks className="h-5 w-5 text-blue-400" />
                  </div>
                  <select
                    id="maxRevisions"
                    name="maxRevisions"
                    value={formData.maxRevisions}
                    onChange={handleChange}
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                  >
                    <option value="1">1 revision</option>
                    <option value="2">2 revisions</option>
                    <option value="3">3 revisions</option>
                    <option value="5">5 revisions</option>
                    <option value="unlimited">Unlimited revisions</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  </div>
                </div>
                <p className="mt-2 text-sm text-neutral-400">
                  The number of content revisions you'll provide to the winning
                  bidder.
                </p>
              </div>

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
                    type="date"
                    id="auctionStartDate"
                    name="auctionStartDate"
                    value={formData.auctionStartDate}
                    onChange={handleChange}
                    min={new Date().toISOString().split("T")[0]} // Can't select dates in the past
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
                <p className="mt-2 text-sm text-neutral-400">
                  Default is today. You can schedule auctions to start in the
                  future.
                </p>
              </div>

              {/* Two column layout for duration and category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                      value={formData.duration}
                      onChange={handleChange}
                      required
                      className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                    >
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

                {/* Category */}
                <div>
                  <label
                    htmlFor="category"
                    className="block text-sm font-medium text-neutral-300 mb-2"
                  >
                    Category
                  </label>
                  <div className="relative rounded-lg">
                    <select
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      required
                      className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
                    >
                      <option value="" disabled>
                        Select a category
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
                      checked={formData.visibility === "public"}
                      onChange={handleChange}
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
                      checked={formData.visibility === "invite"}
                      onChange={handleChange}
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
              {formData.visibility === "invite" && (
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
                      value={formData.nftRequirement}
                      onChange={handleChange}
                      required={formData.visibility === "invite"}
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
                  {formData.nftRequirement === "custom" && (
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
                          value={formData.nftCustomAddress}
                          onChange={handleChange}
                          required={formData.nftRequirement === "custom"}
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

                      <div className="mt-3 flex items-start text-sm text-yellow-500">
                        <AlertTriangle className="h-4 w-4 mr-1 flex-shrink-0 mt-0.5" />
                        <p>
                          Custom NFT collections incur an additional 5% fee on
                          all transactions. This applies only to NFTs not
                          created through our platform.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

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

              {/* Submit Button */}
              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting || !connected}
                  className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white ${
                    submitting || !connected
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black`}
                >
                  {submitting ? (
                    <>
                      <Loader className="animate-spin h-4 w-4 mr-2" />
                      Creating Auction...
                    </>
                  ) : !connected ? (
                    "Connect Wallet to Continue"
                  ) : (
                    "Create Auction"
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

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

// // /app/slots/create/page.tsx

// "use client";
// import React, { useState, useEffect } from "react";
// import {
//   ArrowLeft,
//   Calendar,
//   Clock,
//   DollarSign,
//   Users,
//   Info,
//   HelpCircle,
//   ChevronDown,
//   AlertTriangle,
//   ListChecks,
//   ShieldCheck,
//   Check,
// } from "lucide-react";

// // Sample data for empty slots - this would come from your API in a real app
// const EMPTY_SLOTS = [
//   { id: "slot1", date: "2025-03-20", time: "18:00", expectedEngagement: 4.9 },
//   { id: "slot2", date: "2025-03-22", time: "12:00", expectedEngagement: 5.2 },
//   { id: "slot3", date: "2025-03-25", time: "20:00", expectedEngagement: 6.1 },
//   { id: "slot4", date: "2025-04-01", time: "15:00", expectedEngagement: 4.7 },
// ];

// const CreatePremiumSlotAuction = () => {
//   const [formData, setFormData] = useState({
//     title: "",
//     description: "",
//     basePrice: "",
//     slot: "", // Selected slot ID
//     auctionStartDate: new Date().toISOString().split("T")[0], // Default to today
//     duration: "72", // Default 72 hours
//     category: "",
//     visibility: "public",
//     nftRequirement: "", // For invite-only auctions
//     nftCustomAddress: "", // For custom NFT collections
//     maxRevisions: "1", // Default to 1 revision
//   });

//   // State for custom NFT validation and info
//   const [nftValidation, setNftValidation] = useState({
//     isValidating: false,
//     isValid: false,
//     collectionName: "",
//     collectionSymbol: "",
//     collectionSize: 0,
//     error: "",
//   });

//   const [availableSlots, setAvailableSlots] = useState(EMPTY_SLOTS);
//   const [pricingFeedback, setPricingFeedback] = useState({
//     message: "",
//     type: "", // "warning" or "error"
//   });

//   const [suggestedPrice, setSuggestedPrice] = useState(250); // Example suggested price

//   useEffect(() => {
//     // In a real app, you would fetch available slots from your API
//     // If no slots are available, you could show a message
//     if (availableSlots.length === 0) {
//       alert(
//         "You have no available slots to auction. Please create slots first."
//       );
//       // In a real app, you might redirect to a slot creation page
//     }
//   }, [availableSlots]);

//   useEffect(() => {
//     // Check and provide feedback on pricing
//     const price = Number(formData.basePrice);
//     if (price) {
//       if (price < suggestedPrice * 0.5) {
//         setPricingFeedback({
//           message:
//             "This price is significantly below the suggested minimum. You may not attract serious bidders.",
//           type: "warning",
//         });
//       } else if (price > suggestedPrice * 3) {
//         setPricingFeedback({
//           message:
//             "This price is significantly above the suggested range. This may limit the number of bidders.",
//           type: "warning",
//         });
//       } else {
//         setPricingFeedback({ message: "", type: "" });
//       }
//     } else {
//       setPricingFeedback({ message: "", type: "" });
//     }
//   }, [formData.basePrice, suggestedPrice]);

//   // Function to simulate fetching Solana NFT collection data
//   const validateSolanaAddress = async (address: string) => {
//     // Reset validation state
//     setNftValidation({
//       isValidating: true,
//       isValid: false,
//       collectionName: "",
//       collectionSymbol: "",
//       collectionSize: 0,
//       error: "",
//     });

//     // Simulate API call delay
//     await new Promise((resolve) => setTimeout(resolve, 800));

//     // Basic validation for Solana address format
//     const solanaAddressRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
//     if (!solanaAddressRegex.test(address)) {
//       setNftValidation({
//         isValidating: false,
//         isValid: false,
//         collectionName: "",
//         collectionSymbol: "",
//         collectionSize: 0,
//         error: "Invalid Solana address format",
//       });
//       return;
//     }

//     try {
//       // For demo purposes, we'll simulate different responses based on the address
//       // In a real app, you would make an actual API call to Solana

//       // Simulate successful validation
//       if (address.startsWith("So1")) {
//         setNftValidation({
//           isValidating: false,
//           isValid: true,
//           collectionName: "Solana Monkeys",
//           collectionSymbol: "SMON",
//           collectionSize: 10000,
//           error: "",
//         });
//       } else if (address.startsWith("8o")) {
//         setNftValidation({
//           isValidating: false,
//           isValid: true,
//           collectionName: "Degens",
//           collectionSymbol: "DEGEN",
//           collectionSize: 5555,
//           error: "",
//         });
//       } else if (address.length === 44) {
//         // Generate a random collection for demonstration
//         const names = [
//           "Pixel Warriors",
//           "Space Voyagers",
//           "Crypto Punks",
//           "Solana Stars",
//         ];
//         const symbols = ["PWAR", "SVOY", "CPUNK", "SSTAR"];
//         const randomIndex = Math.floor(Math.random() * names.length);

//         setNftValidation({
//           isValidating: false,
//           isValid: true,
//           collectionName: names[randomIndex],
//           collectionSymbol: symbols[randomIndex],
//           collectionSize: 1000 + Math.floor(Math.random() * 9000),
//           error: "",
//         });
//       } else {
//         // Simulate collection not found
//         setNftValidation({
//           isValidating: false,
//           isValid: false,
//           collectionName: "",
//           collectionSymbol: "",
//           collectionSize: 0,
//           error: "Collection not found",
//         });
//       }
//     } catch (error) {
//       // Handle errors
//       setNftValidation({
//         isValidating: false,
//         isValid: false,
//         collectionName: "",
//         collectionSymbol: "",
//         collectionSize: 0,
//         error: "Error validating collection",
//       });
//     }
//   };

//   const handleChange = (
//     e: React.ChangeEvent<
//       HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
//     >
//   ) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({ ...prev, [name]: value }));

//     // Special handling for visibility change
//     if (name === "visibility" && value === "public") {
//       setFormData((prev) => ({
//         ...prev,
//         nftRequirement: "",
//         nftCustomAddress: "",
//       }));
//       // Reset NFT validation
//       setNftValidation({
//         isValidating: false,
//         isValid: false,
//         collectionName: "",
//         collectionSymbol: "",
//         collectionSize: 0,
//         error: "",
//       });
//     }

//     // Clear custom address if not using custom NFT
//     if (name === "nftRequirement" && value !== "custom") {
//       setFormData((prev) => ({ ...prev, nftCustomAddress: "" }));
//       // Reset NFT validation
//       setNftValidation({
//         isValidating: false,
//         isValid: false,
//         collectionName: "",
//         collectionSymbol: "",
//         collectionSize: 0,
//         error: "",
//       });
//     }

//     // Handle NFT address validation
//     if (name === "nftCustomAddress" && value.length >= 32) {
//       validateSolanaAddress(value);
//     } else if (name === "nftCustomAddress") {
//       setNftValidation((prev) => ({
//         ...prev,
//         isValidating: false,
//         isValid: false,
//         error: value.length > 0 ? "" : "Enter a Solana collection address",
//       }));
//     }
//   };

//   const getSlotDetails = (slotId: string) => {
//     return availableSlots.find((slot) => slot.id === slotId);
//   };

//   const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
//     e.preventDefault();

//     // Validate that a slot is selected
//     if (!formData.slot) {
//       alert("Please select an available slot to auction.");
//       return;
//     }

//     // Validate that NFT collection is valid if using custom collection
//     if (
//       formData.visibility === "invite" &&
//       formData.nftRequirement === "custom" &&
//       !nftValidation.isValid
//     ) {
//       alert("Please enter a valid Solana NFT collection address.");
//       return;
//     }

//     // In a real app, this would submit to your API
//     console.log("Form submitted:", formData);
//     alert("Auction created successfully!");
//   };

//   // Render a message if no slots are available
//   if (availableSlots.length === 0) {
//     return (
//       <div className="bg-black min-h-screen text-neutral-200">
//         <header className="border-b border-neutral-800">
//           <div className="max-w-5xl mx-auto px-4 py-4">
//             <div className="flex items-center">
//               <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
//                 <ArrowLeft className="h-5 w-5" />
//               </button>
//               <h1 className="text-xl font-bold text-white">
//                 Create Premium Slot Auction
//               </h1>
//             </div>
//           </div>
//         </header>

//         <main className="max-w-3xl mx-auto px-4 py-12">
//           <div className="text-center p-8 border border-neutral-800 rounded-xl bg-neutral-900">
//             <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
//             <h2 className="text-xl font-bold text-white mb-2">
//               No Available Slots
//             </h2>
//             <p className="text-neutral-400 mb-6">
//               You need to create content slots before you can auction them to
//               sponsors.
//             </p>
//             <a
//               href="/slots/manage"
//               className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
//             >
//               Manage Your Slots
//             </a>
//           </div>
//         </main>
//       </div>
//     );
//   }

//   return (
//     <div className="bg-black min-h-screen text-neutral-200">
//       {/* Header */}
//       <header className="border-b border-neutral-800">
//         <div className="max-w-5xl mx-auto px-4 py-4">
//           <div className="flex items-center">
//             <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
//               <ArrowLeft className="h-5 w-5" />
//             </button>
//             <h1 className="text-xl font-bold text-white">
//               Create Premium Slot Auction
//             </h1>
//           </div>
//         </div>
//       </header>

//       {/* Main Content */}
//       <main className="max-w-3xl mx-auto px-4 py-6">
//         <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-900">
//           {/* Your Account Info */}
//           <div className="bg-neutral-950 p-4 border-b border-neutral-800">
//             <div className="flex items-center">
//               <img
//                 src="/api/placeholder/60/60"
//                 alt="Your profile"
//                 className="h-12 w-12 rounded-full border-2 border-blue-500"
//               />
//               <div className="ml-4">
//                 <h3 className="font-bold text-white">Your Account</h3>
//                 <div className="flex items-center text-sm text-neutral-400 mt-1">
//                   <Users className="h-4 w-4 mr-1 text-blue-400" />
//                   <span>55.2K followers</span>
//                   <span className="mx-2">•</span>
//                   <span>4.8% engagement rate</span>
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Form */}
//           <form onSubmit={handleSubmit} className="p-5 space-y-6">
//             {/* Title */}
//             <div>
//               <label
//                 htmlFor="title"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Auction Title
//               </label>
//               <input
//                 type="text"
//                 id="title"
//                 name="title"
//                 value={formData.title}
//                 onChange={handleChange}
//                 required
//                 className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
//                 placeholder="e.g., 'Prime Time Content Slot'"
//               />
//             </div>

//             {/* Description */}
//             <div>
//               <label
//                 htmlFor="description"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Description
//               </label>
//               <textarea
//                 id="description"
//                 name="description"
//                 value={formData.description}
//                 onChange={handleChange}
//                 rows={4}
//                 required
//                 className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
//                 placeholder="Describe what the winner will get, audience details, and any other important information."
//               />
//             </div>

//             {/* Slot Selection */}
//             <div>
//               <label
//                 htmlFor="slot"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Select Available Slot
//               </label>
//               <div className="relative rounded-lg">
//                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                   <Calendar className="h-5 w-5 text-blue-400" />
//                 </div>
//                 <select
//                   id="slot"
//                   name="slot"
//                   value={formData.slot}
//                   onChange={handleChange}
//                   required
//                   className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
//                 >
//                   <option value="" disabled>
//                     Select an available slot
//                   </option>
//                   {availableSlots.map((slot) => (
//                     <option key={slot.id} value={slot.id}>
//                       {new Date(slot.date).toLocaleDateString("en-US", {
//                         weekday: "short",
//                         month: "short",
//                         day: "numeric",
//                       })}{" "}
//                       at {slot.time} - {slot.expectedEngagement}% expected
//                       engagement
//                     </option>
//                   ))}
//                 </select>
//                 <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
//                   <ChevronDown className="h-4 w-4 text-neutral-400" />
//                 </div>
//               </div>
//               <p className="mt-2 text-sm text-neutral-400">
//                 Note: You will not be able to make another post during this slot
//                 timeframe.
//               </p>
//             </div>

//             {/* Selected Slot Details */}
//             {formData.slot && (
//               <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800">
//                 <h3 className="text-sm font-medium text-white mb-3">
//                   Selected Slot Details
//                 </h3>
//                 <div className="grid grid-cols-2 gap-3">
//                   <div className="text-sm">
//                     <span className="text-neutral-400">Date: </span>
//                     <span className="text-white">
//                       {getSlotDetails(formData.slot)?.date}
//                     </span>
//                   </div>
//                   <div className="text-sm">
//                     <span className="text-neutral-400">Time: </span>
//                     <span className="text-white">
//                       {getSlotDetails(formData.slot)?.time}
//                     </span>
//                   </div>
//                   <div className="text-sm col-span-2">
//                     <span className="text-neutral-400">
//                       Expected Engagement:{" "}
//                     </span>
//                     <span className="text-white font-medium">
//                       {getSlotDetails(formData.slot)?.expectedEngagement}%
//                     </span>
//                   </div>
//                 </div>
//               </div>
//             )}

//             {/* Base Price */}
//             <div>
//               <label
//                 htmlFor="basePrice"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Base Price ($)
//               </label>
//               <div className="relative rounded-lg">
//                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                   <DollarSign className="h-5 w-5 text-blue-400" />
//                 </div>
//                 <input
//                   type="number"
//                   id="basePrice"
//                   name="basePrice"
//                   value={formData.basePrice}
//                   onChange={handleChange}
//                   min="1"
//                   required
//                   className="block w-full pl-10 pr-4 bg-black border border-neutral-700 rounded-lg py-2.5 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
//                   placeholder="0.00"
//                 />
//               </div>
//               <div className="mt-2 flex items-center">
//                 <p className="text-sm text-neutral-400">
//                   Suggested base price:{" "}
//                   <span className="text-white font-medium">
//                     ${suggestedPrice.toFixed(2)}
//                   </span>
//                 </p>
//               </div>

//               {/* Price Warning */}
//               {pricingFeedback.message && (
//                 <div
//                   className={`mt-2 flex items-start text-sm ${pricingFeedback.type === "warning" ? "text-yellow-500" : "text-red-500"}`}
//                 >
//                   <AlertTriangle className="h-4 w-4 mr-1 flex-shrink-0 mt-0.5" />
//                   <p>{pricingFeedback.message}</p>
//                 </div>
//               )}
//             </div>

//             {/* Maximum Revisions */}
//             <div>
//               <label
//                 htmlFor="maxRevisions"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Maximum Revisions
//               </label>
//               <div className="relative rounded-lg">
//                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                   <ListChecks className="h-5 w-5 text-blue-400" />
//                 </div>
//                 <select
//                   id="maxRevisions"
//                   name="maxRevisions"
//                   value={formData.maxRevisions}
//                   onChange={handleChange}
//                   required
//                   className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
//                 >
//                   <option value="1">1 revision</option>
//                   <option value="2">2 revisions</option>
//                   <option value="3">3 revisions</option>
//                   <option value="5">5 revisions</option>
//                   <option value="unlimited">Unlimited revisions</option>
//                 </select>
//                 <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
//                   <ChevronDown className="h-4 w-4 text-neutral-400" />
//                 </div>
//               </div>
//               <p className="mt-2 text-sm text-neutral-400">
//                 The number of content revisions you'll provide to the winning
//                 bidder.
//               </p>
//             </div>

//             {/* Auction Start Date */}
//             <div>
//               <label
//                 htmlFor="auctionStartDate"
//                 className="block text-sm font-medium text-neutral-300 mb-2"
//               >
//                 Auction Start Date
//               </label>
//               <div className="relative rounded-lg">
//                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                   <Calendar className="h-5 w-5 text-blue-400" />
//                 </div>
//                 <input
//                   type="date"
//                   id="auctionStartDate"
//                   name="auctionStartDate"
//                   value={formData.auctionStartDate}
//                   onChange={handleChange}
//                   min={new Date().toISOString().split("T")[0]} // Can't select dates in the past
//                   required
//                   className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
//                 />
//               </div>
//               <p className="mt-2 text-sm text-neutral-400">
//                 Default is today. You can schedule auctions to start in the
//                 future.
//               </p>
//             </div>

//             {/* Two column layout for duration and category */}
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//               {/* Duration */}
//               <div>
//                 <label
//                   htmlFor="duration"
//                   className="block text-sm font-medium text-neutral-300 mb-2"
//                 >
//                   Auction Duration
//                 </label>
//                 <div className="relative rounded-lg">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <Clock className="h-5 w-5 text-blue-400" />
//                   </div>
//                   <select
//                     id="duration"
//                     name="duration"
//                     value={formData.duration}
//                     onChange={handleChange}
//                     required
//                     className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
//                   >
//                     <option value="24">24 hours (1 day)</option>
//                     <option value="48">48 hours (2 days)</option>
//                     <option value="72">72 hours (3 days)</option>
//                     <option value="96">96 hours (4 days)</option>
//                     <option value="120">120 hours (5 days)</option>
//                     <option value="168">168 hours (7 days)</option>
//                   </select>
//                   <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
//                     <ChevronDown className="h-4 w-4 text-neutral-400" />
//                   </div>
//                 </div>
//               </div>

//               {/* Category */}
//               <div>
//                 <label
//                   htmlFor="category"
//                   className="block text-sm font-medium text-neutral-300 mb-2"
//                 >
//                   Category
//                 </label>
//                 <div className="relative rounded-lg">
//                   <select
//                     id="category"
//                     name="category"
//                     value={formData.category}
//                     onChange={handleChange}
//                     required
//                     className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
//                   >
//                     <option value="" disabled>
//                       Select a category
//                     </option>
//                     <option value="tech">Technology</option>
//                     <option value="crypto">Cryptocurrency</option>
//                     <option value="food">Food & Dining</option>
//                     <option value="fashion">Fashion & Style</option>
//                     <option value="fitness">Health & Fitness</option>
//                     <option value="travel">Travel</option>
//                     <option value="business">Business</option>
//                     <option value="entertainment">Entertainment</option>
//                     <option value="other">Other</option>
//                   </select>
//                   <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
//                     <ChevronDown className="h-4 w-4 text-neutral-400" />
//                   </div>
//                 </div>
//               </div>
//             </div>

//             {/* Visibility */}
//             <div>
//               <label className="block text-sm font-medium text-neutral-300 mb-3">
//                 Auction Visibility
//               </label>
//               <div className="space-y-3">
//                 <div className="flex items-center p-3 rounded-lg border border-neutral-800 bg-neutral-950 hover:border-neutral-700 transition-colors">
//                   <input
//                     id="visibility-public"
//                     name="visibility"
//                     type="radio"
//                     value="public"
//                     checked={formData.visibility === "public"}
//                     onChange={handleChange}
//                     className="h-4 w-4 text-blue-500 border-neutral-700 focus:ring-blue-500 focus:ring-offset-black"
//                   />
//                   <label
//                     htmlFor="visibility-public"
//                     className="ml-3 block text-sm font-medium text-white"
//                   >
//                     Public (Anyone can bid)
//                   </label>
//                 </div>
//                 <div className="flex items-center p-3 rounded-lg border border-neutral-800 bg-neutral-950 hover:border-neutral-700 transition-colors">
//                   <input
//                     id="visibility-invite"
//                     name="visibility"
//                     type="radio"
//                     value="invite"
//                     checked={formData.visibility === "invite"}
//                     onChange={handleChange}
//                     className="h-4 w-4 text-blue-500 border-neutral-700 focus:ring-blue-500 focus:ring-offset-black"
//                   />
//                   <label
//                     htmlFor="visibility-invite"
//                     className="ml-3 block text-sm font-medium text-white"
//                   >
//                     NFT-gated (Only users with a specific NFT can bid)
//                   </label>
//                 </div>
//               </div>
//             </div>

//             {/* NFT Requirement - only show if invite-only */}
//             {formData.visibility === "invite" && (
//               <div>
//                 <label
//                   htmlFor="nftRequirement"
//                   className="block text-sm font-medium text-neutral-300 mb-2"
//                 >
//                   Required NFT Collection
//                 </label>
//                 <div className="relative rounded-lg">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <ShieldCheck className="h-5 w-5 text-blue-400" />
//                   </div>
//                   <select
//                     id="nftRequirement"
//                     name="nftRequirement"
//                     value={formData.nftRequirement}
//                     onChange={handleChange}
//                     required={formData.visibility === "invite"}
//                     className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm appearance-none"
//                   >
//                     <option value="" disabled>
//                       Select required NFT
//                     </option>
//                     <option value="premium-members">
//                       Premium Members Collection
//                     </option>
//                     <option value="early-adopters">
//                       Early Adopters Collection
//                     </option>
//                     <option value="vip-pass">VIP Pass Collection</option>
//                     <option value="custom">Custom Collection Address</option>
//                   </select>
//                   <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
//                     <ChevronDown className="h-4 w-4 text-neutral-400" />
//                   </div>
//                 </div>
//                 <p className="mt-2 text-sm text-neutral-400">
//                   Only users who own an NFT from this collection will be able to
//                   view and bid on your auction.
//                 </p>

//                 {/* Custom NFT Address Input */}
//                 {formData.nftRequirement === "custom" && (
//                   <div className="mt-4">
//                     <label
//                       htmlFor="nftCustomAddress"
//                       className="block text-sm font-medium text-neutral-300 mb-2"
//                     >
//                       Solana NFT Collection Address
//                     </label>
//                     <div className="relative">
//                       <input
//                         type="text"
//                         id="nftCustomAddress"
//                         name="nftCustomAddress"
//                         value={formData.nftCustomAddress}
//                         onChange={handleChange}
//                         required={formData.nftRequirement === "custom"}
//                         placeholder="e.g., So1aNA..."
//                         className={`block w-full bg-black border ${
//                           nftValidation.isValid
//                             ? "border-green-500"
//                             : nftValidation.error
//                               ? "border-red-500"
//                               : "border-neutral-700"
//                         } rounded-lg py-2.5 px-3 text-white placeholder-neutral-500 focus:ring-blue-500 focus:border-blue-500 sm:text-sm`}
//                       />
//                       {nftValidation.isValidating && (
//                         <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
//                           <div className="animate-spin h-5 w-5 border-2 border-blue-500 rounded-full border-t-transparent"></div>
//                         </div>
//                       )}
//                     </div>

//                     {/* NFT Collection Details */}
//                     {nftValidation.isValid ? (
//                       <div className="mt-3 p-3 bg-neutral-950 border border-green-800 rounded-lg">
//                         <h4 className="text-sm font-medium text-white">
//                           Collection Details
//                         </h4>
//                         <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
//                           <div>
//                             <span className="text-neutral-400">Name: </span>
//                             <span className="text-white">
//                               {nftValidation.collectionName}
//                             </span>
//                           </div>
//                           <div>
//                             <span className="text-neutral-400">Symbol: </span>
//                             <span className="text-white">
//                               {nftValidation.collectionSymbol}
//                             </span>
//                           </div>
//                           <div className="col-span-2">
//                             <span className="text-neutral-400">Size: </span>
//                             <span className="text-white">
//                               {nftValidation.collectionSize.toLocaleString()}{" "}
//                               items
//                             </span>
//                           </div>
//                         </div>
//                       </div>
//                     ) : nftValidation.error ? (
//                       <div className="mt-2 text-sm text-red-500">
//                         {nftValidation.error}
//                       </div>
//                     ) : null}

//                     <div className="mt-3 flex items-start text-sm text-yellow-500">
//                       <AlertTriangle className="h-4 w-4 mr-1 flex-shrink-0 mt-0.5" />
//                       <p>
//                         Custom NFT collections incur an additional 5% fee on all
//                         transactions. This applies only to NFTs not created
//                         through our platform.
//                       </p>
//                     </div>
//                   </div>
//                 )}
//               </div>
//             )}

//             {/* Information Note */}
//             <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 flex">
//               <Info className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
//               <div className="ml-3">
//                 <h3 className="text-sm font-medium text-white">
//                   Important Information
//                 </h3>
//                 <div className="mt-2 text-sm text-neutral-400">
//                   <p>
//                     By creating this auction, you agree to provide the winning
//                     bidder with a premium slot in your content schedule. You
//                     will not be able to post your own content during this
//                     reserved slot time.
//                   </p>
//                 </div>
//               </div>
//             </div>

//             {/* Submit Button */}
//             <div className="pt-4">
//               <button
//                 type="submit"
//                 className="w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black"
//               >
//                 Create Auction
//               </button>
//             </div>
//           </form>
//         </div>

//         {/* Help Section */}
//         <div className="mt-6 p-4 rounded-xl border border-neutral-800 bg-neutral-900">
//           <div className="flex items-start">
//             <HelpCircle className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
//             <div className="ml-3">
//               <h3 className="text-sm font-medium text-white">Need Help?</h3>
//               <p className="mt-1 text-sm text-neutral-400">
//                 Have questions about creating an auction? Check out our{" "}
//                 <a href="#" className="text-blue-400 hover:underline">
//                   auction guidelines
//                 </a>{" "}
//                 or{" "}
//                 <a href="#" className="text-blue-400 hover:underline">
//                   contact support
//                 </a>
//                 .
//               </p>
//             </div>
//           </div>
//         </div>
//       </main>
//     </div>
//   );
// };

// export default CreatePremiumSlotAuction;
