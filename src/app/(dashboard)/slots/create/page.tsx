// File: app/slots/create/page.tsx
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
  Plus,
} from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Keypair } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import {
  useCreateSlot,
  useCreateAuction,
} from "@/hooks/helm/slot-auction-data-access";
import {
  useRegisterTwitterAccount,
  useTwitterAccount,
} from "@/hooks/helm/helm-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";

interface CreateSlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateSlot: (slotData: {
    date: string;
    time: string;
    expectedEngagement: number;
    maxRevisions: number;
  }) => Promise<void>;
  isSubmitting: boolean;
}

// Component for creating a new slot
const CreateSlotModal: React.FC<CreateSlotModalProps> = ({
  isOpen,
  onClose,
  onCreateSlot,
  isSubmitting,
}) => {
  const [date, setDate] = useState<string>("");
  const [time, setTime] = useState<string>("12:00");
  const [engagement, setEngagement] = useState<number>(4.5);
  const [revisions, setRevisions] = useState<number>(3);

  useEffect(() => {
    if (isOpen) {
      // Set default date to tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setDate(tomorrow.toISOString().split("T")[0]);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateSlot({
      date,
      time,
      expectedEngagement: engagement,
      maxRevisions: revisions,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-neutral-900 rounded-xl p-6 max-w-md w-full">
        <h2 className="text-xl font-bold text-white mb-4">Create New Slot</h2>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="date"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Date
              </label>
              <input
                type="date"
                id="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
                required
                className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="time"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Time
              </label>
              <input
                type="time"
                id="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="engagement"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Expected Engagement Rate (%)
              </label>
              <input
                type="number"
                id="engagement"
                value={engagement}
                onChange={(e) => setEngagement(parseFloat(e.target.value))}
                step="0.1"
                min="0.1"
                max="20"
                required
                className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="revisions"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Maximum Revisions
              </label>
              <select
                id="revisions"
                value={revisions}
                onChange={(e) => setRevisions(parseInt(e.target.value))}
                required
                className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500"
              >
                <option value={1}>1 revision</option>
                <option value={2}>2 revisions</option>
                <option value={3}>3 revisions</option>
                <option value={5}>5 revisions</option>
                <option value={7}>7 revisions</option>
                <option value={10}>10 revisions</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 border border-neutral-600 rounded-full text-neutral-300 hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-500 rounded-full text-white hover:bg-blue-600 transition-colors flex items-center"
            >
              {isSubmitting ? (
                <>
                  <Loader className="animate-spin h-4 w-4 mr-2" />
                  Creating...
                </>
              ) : (
                "Create Slot"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface RegisterAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (twitterId: string, twitterHandle: string) => Promise<void>;
  isSubmitting: boolean;
  required?: boolean;
}

const RegisterAccountModal: React.FC<RegisterAccountModalProps> = ({
  isOpen,
  onClose,
  onRegister,
  isSubmitting,
  required = true,
}) => {
  const [twitterHandle, setTwitterHandle] = useState<string>("");

  // Get twitter ID from localStorage
  useEffect(() => {
    const userId = localStorage.getItem("helm_app_current_user_id");
    if (userId && twitterHandle === "") {
      // Try to get handle from user details
      const userDetailsStr = localStorage.getItem(
        `helm_app_${userId}_user_details`
      );
      if (userDetailsStr) {
        try {
          const userDetails = JSON.parse(userDetailsStr);
          setTwitterHandle(userDetails.handle || "");
        } catch (e) {
          console.error("Error parsing user details", e);
        }
      }
    }
  }, [twitterHandle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const userId = localStorage.getItem("helm_app_current_user_id");
    if (!userId) {
      alert("Twitter ID not found. Please reconnect your account.");
      return;
    }
    await onRegister(userId, twitterHandle);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-neutral-900 rounded-xl p-6 max-w-md w-full">
        <h2 className="text-xl font-bold text-white mb-4">
          Register Your Account
        </h2>
        <p className="text-neutral-300 mb-6">
          Register your Twitter account with Harmonia Helm to create slots and
          auctions.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="twitterHandle"
                className="block text-sm font-medium text-neutral-300 mb-2"
              >
                Twitter Handle
              </label>
              <input
                type="text"
                id="twitterHandle"
                value={twitterHandle}
                onChange={(e) => setTwitterHandle(e.target.value)}
                disabled={twitterHandle !== ""}
                required
                className="block w-full bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500"
              />
              {twitterHandle !== "" && (
                <p className="mt-1 text-sm text-neutral-400">
                  Twitter handle pre-filled from your connected account
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex justify-end space-x-3">
            {/* Only show Cancel button if registration is not required */}
            {!required && (
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 border border-neutral-600 rounded-full text-neutral-300 hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting || twitterHandle === ""}
              className="px-4 py-2 bg-blue-500 rounded-full text-white hover:bg-blue-600 transition-colors flex items-center"
            >
              {isSubmitting ? (
                <>
                  <Loader className="animate-spin h-4 w-4 mr-2" />
                  Registering...
                </>
              ) : (
                "Register Account"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Helper for working with slot dates and times
class SlotService {
  static dateTimeToBlockchainFormat(date: string, time: string): number {
    const [hours, minutes] = time.split(":").map(Number);
    const dateObj = new Date(date);
    dateObj.setHours(hours, minutes, 0, 0);
    return Math.floor(dateObj.getTime() / 1000); // Unix timestamp in seconds
  }
}

interface SlotWithMeta {
  id: string;
  date: string;
  time: string;
  expectedEngagement: number;
  maxRevisions: number;
  blockchainSlotId?: string;
}

const CreatePremiumSlotAuction = () => {
  const router = useRouter();
  const { publicKey, connected } = useWallet();
  const transactionToast = useTransactionToast();

  // Use the hooks from your data access layers
  const { mutateAsync: createSlotMutation, isPending: isCreatingSlot } =
    useCreateSlot();
  const { mutateAsync: createAuctionMutation, isPending: isCreatingAuction } =
    useCreateAuction();
  const [twitterId, setTwitterId] = useState("");
  const {
    data: twitterAccount,
    isLoading: isFetchingAccount,
    refetch: refetchAccount,
  } = useTwitterAccount({
    twitterId: twitterId,
  });

  const {
    mutateAsync: registerAccountMutation,
    isPending: isRegisteringAccount,
  } = useRegisterTwitterAccount();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createSlotModalOpen, setCreateSlotModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<SlotWithMeta[]>([]);
  const [userDetails, setUserDetails] = useState<{
    handle: string;
    profileImageUrl: string;
  }>({
    handle: "",
    profileImageUrl: "/api/placeholder/60/60", // Default placeholder
  });
  const [userTwitterAccount, setUserTwitterAccount] = useState<any>(null);
  const [suggestedPrice, setSuggestedPrice] = useState(250);
  const [registerAccountModalOpen, setRegisterAccountModalOpen] =
    useState(false);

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

  // Load user details from localStorage
  useEffect(() => {
    const userId = localStorage.getItem("helm_app_current_user_id");
    setTwitterId(userId || "");

    if (userId) {
      try {
        const userDetailsStr = localStorage.getItem(
          `helm_app_${userId}_user_details`
        );
        if (userDetailsStr) {
          const details = JSON.parse(userDetailsStr);
          setUserDetails({
            handle: details.handle || "",
            profileImageUrl:
              details.profileImageUrl || "/api/placeholder/60/60",
          });
        }
      } catch (e) {
        console.error("Error parsing user details", e);
      }
    }
  }, []);

  // Load user's twitter account and available slots
  useEffect(() => {
    const loadUserData = async () => {
      if (!connected || !publicKey) return;
      try {
        setLoading(true);
        setError(null);

        // Set Twitter account data from our hook
        if (twitterAccount) {
          setUserTwitterAccount(twitterAccount);

          // Only fetch slots once after we have the account
          // This prevents refetching on every twitterAccount change
          if (!availableSlots.length) {
            await fetchAvailableSlots();
          }

          // Determine suggested price based on user's followers count
          // need to fetch users followers from the db;
          // TODO: do up

          // const followerCount = twitterAccount?.followerCount || 0;
          const followerCount = 0;

          if (followerCount > 100000) {
            setSuggestedPrice(500);
          } else if (followerCount > 50000) {
            setSuggestedPrice(250);
          } else if (followerCount > 10000) {
            setSuggestedPrice(100);
          } else {
            setSuggestedPrice(50);
          }
        }
      } catch (err) {
        console.error("Error loading user data:", err);
        setError("Failed to load your account data. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    loadUserData();
  }, [connected, publicKey, twitterAccount, availableSlots.length]);

  // Check if user is registered when connected
  useEffect(() => {
    const checkRegistration = async () => {
      if (connected && publicKey && !userTwitterAccount && !isFetchingAccount) {
        try {
          // Only refetch when needed
          await refetchAccount();

          // If no twitter account found, show registration modal
          if (!twitterAccount) {
            setRegisterAccountModalOpen(true);
            // Rest of the code...
          }
        } catch (err) {
          console.error("Error checking registration:", err);
        }
      }
    };
    checkRegistration();
  }, [
    connected,
    publicKey,
    twitterAccount,
    refetchAccount,
    userTwitterAccount,
    isFetchingAccount,
  ]);

  // Initial fetch of available slots
  useEffect(() => {
    if (connected && publicKey) {
      fetchAvailableSlots();
    }
  }, [connected, publicKey]); // Only run when wallet connection changes

  // Fetch available slots from the API
  const fetchAvailableSlots = async () => {
    try {
      const response = await fetch("/api/slots/auction-eligible");
      if (!response.ok) {
        throw new Error("Failed to fetch available slots");
      }

      const data = await response.json();
      setAvailableSlots(data.slots || []);
    } catch (err) {
      console.error("Error fetching available slots:", err);
      setError("Failed to load available slots. Please try again.");
    }
  };

  // Function to create a new content slot in database and blockchain
  const handleCreateSlot = async (slotData: {
    date: string;
    time: string;
    expectedEngagement: number;
    maxRevisions: number;
  }) => {
    if (!connected || !publicKey || !twitterAccount) {
      setError("Please connect your wallet and register your account first");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // 1. First create the slot in the database through API
      const response = await fetch("/api/slots/auction-eligible", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: slotData.date,
          time: slotData.time,
          isRecurring: false, // Non-recurring slots for auction
          expectedEngagement: slotData.expectedEngagement,
          maxRevisions: slotData.maxRevisions,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create slot in database");
      }

      const { slotId } = await response.json();

      // 2. Create slot on blockchain using the mutation from slot-auction-data-access
      const slotTime = SlotService.dateTimeToBlockchainFormat(
        slotData.date,
        slotData.time
      );

      // Derive Twitter account PDA - the hook will need this
      const twitterId = localStorage.getItem("helm_app_current_user_id") || "";
      if (!twitterId) {
        throw new Error("Twitter ID not found");
      }

      // Create blockchain slot
      const result = await createSlotMutation({
        twitterAccountPDA: twitterAccount.publicKey,
        slotTime,
        expectedEngagement: Math.floor(slotData.expectedEngagement * 10), // Convert to expected format
        maxRevisions: slotData.maxRevisions,
        historicalEngagement: null, // Optional
      });

      if (result && result.signature) {
        transactionToast(result.signature);
      }

      // Close the modal and refresh available slots
      setCreateSlotModalOpen(false);
      await fetchAvailableSlots();
    } catch (err) {
      console.error("Error creating slot:", err);
      setError("Failed to create a new slot. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Use effect to provide pricing feedback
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

    if (!connected || !publicKey || !twitterAccount) {
      setError("Please connect your wallet and register your account first");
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

      // Create the slot on blockchain if it doesn't exist yet
      let blockchainSlotId = selectedSlot.blockchainSlotId;
      if (!blockchainSlotId) {
        // Convert date/time to blockchain format
        const slotTime = SlotService.dateTimeToBlockchainFormat(
          selectedSlot.date,
          selectedSlot.time
        );

        // Create the slot on blockchain using our hook
        const slotResult = await createSlotMutation({
          twitterAccountPDA: twitterAccount.publicKey,
          slotTime,
          expectedEngagement: Math.floor(selectedSlot.expectedEngagement * 10),
          maxRevisions: selectedSlot.maxRevisions,
          historicalEngagement: null,
        });

        if (!slotResult) {
          throw new Error("Failed to create blockchain slot");
        }

        if (slotResult.signature) {
          transactionToast(slotResult.signature);
        }

        // Get the blockchain slot ID
        blockchainSlotId = slotResult.slotPDA.toString();

        // Update the slot in the database with the blockchain ID via API
        const updateResponse = await fetch(
          `/api/slots/${selectedSlot.id}/blockchain`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ blockchainSlotId }),
          }
        );

        if (!updateResponse.ok) {
          throw new Error("Failed to update slot with blockchain ID");
        }
      }

      // Now we have a blockchain slot ID, so we can create the auction
      const slotPublicKey = new PublicKey(blockchainSlotId);

      // Create auction parameters
      const basePrice = new BN(
        Math.floor(parseFloat(formData.basePrice) * 1_000_000)
      ); // Convert to USDC format (6 decimals)

      // Calculate auction start time
      const startDate = new Date(formData.auctionStartDate);
      const startsAt = Math.floor(startDate.getTime() / 1000); // Unix timestamp in seconds

      // Calculate auction end time (start time + duration)
      const endsAt = startsAt + parseInt(formData.duration) * 3600; // Add hours in seconds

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
          nftCollection = new PublicKey(
            "So11111111111111111111111111111111111111112"
          );
        }
      }

      // USDC mint address on Solana
      const usdcMint = new PublicKey(
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
      );

      // Create the auction using our hook
      const result = await createAuctionMutation({
        slotPDA: slotPublicKey,
        title: formData.title,
        description: formData.description,
        category: formData.category,
        basePrice,
        startsAt: startsAt,
        endsAt: endsAt,
        nftRequired,
        nftCollection,
        usdcMint,
      });

      if (result && result.signature) {
        transactionToast(result.signature);

        // Mark the slot as auctioned in the database via API
        const markAuctionedResponse = await fetch(
          `/api/slots/${selectedSlot.id}/auction`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              auctionId: result.auctionPDA.toString(),
              blockchainSlotId,
            }),
          }
        );

        if (!markAuctionedResponse.ok) {
          console.warn(
            "Failed to mark slot as auctioned in database",
            await markAuctionedResponse.text()
          );
        }

        // Add any additional metadata to your backend if needed
        await fetch("/api/auctions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            auctionId: result.auctionPDA.toString(),
            slotId: selectedSlot.id,
            title: formData.title,
            description: formData.description,
            category: formData.category,
            basePrice: formData.basePrice,
            startsAt: formData.auctionStartDate,
            duration: formData.duration,
            visibility: formData.visibility,
            nftRequirement: nftRequired ? formData.nftRequirement : null,
            nftCollection: nftRequired ? nftCollection?.toString() : null,
            maxRevisions: formData.maxRevisions,
          }),
        });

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

  const handleRegisterAccount = async (
    twitterId: string,
    twitterHandle: string
  ) => {
    if (!connected || !publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Use our registration mutation
      const result = await registerAccountMutation({
        twitterId,
        twitterHandle,
        requiredApprovals: 1, // Default value
      });

      if (result && result.signature) {
        transactionToast(result.signature);

        // Update local state with the new account
        await refetchAccount();
        setRegisterAccountModalOpen(false);
      }
    } catch (err) {
      console.error("Error registering account:", err);
      setError("Failed to register your account. Please try again.");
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
              onClick={() => setCreateSlotModalOpen(true)}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create a Slot
            </button>
          </div>
        </main>

        {/* Create Slot Modal */}
        <CreateSlotModal
          isOpen={createSlotModalOpen}
          onClose={() => setCreateSlotModalOpen(false)}
          onCreateSlot={handleCreateSlot}
          isSubmitting={submitting || isCreatingSlot}
        />
      </div>
    );
  }

  // Show registration required state
  if (connected && publicKey && !twitterAccount && !isFetchingAccount) {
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
              You need to register your Twitter account before creating slots.
            </p>
            <button
              onClick={() => setRegisterAccountModalOpen(true)}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
            >
              Register Now
            </button>
          </div>
        </main>

        {/* Register Account Modal */}
        <RegisterAccountModal
          isOpen={registerAccountModalOpen}
          onClose={() => setRegisterAccountModalOpen(false)}
          onRegister={handleRegisterAccount}
          isSubmitting={submitting || isRegisteringAccount}
          required={true}
        />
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

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6">
        {/* Loading State */}
        {(loading || isFetchingAccount) && (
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

        {!loading && !isFetchingAccount && (
          <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-900">
            {/* Your Account Info */}
            <div className="bg-neutral-950 p-4 border-b border-neutral-800">
              <div className="flex items-center">
                <img
                  src={userDetails.profileImageUrl}
                  alt="Your profile"
                  className="h-12 w-12 rounded-full border-2 border-blue-500"
                />
                <div className="ml-4">
                  <h3 className="font-bold text-white">
                    {userDetails.handle
                      ? `@${userDetails.handle}`
                      : "Your Account"}
                  </h3>
                  <div className="flex items-center text-sm text-neutral-400 mt-1">
                    <Users className="h-4 w-4 mr-1 text-blue-400" />
                    <span>
                      {/* TODO */}
                      {/* {twitterAccount?.followerCount || "0"} followers */}
                    </span>
                    <span className="mx-2">•</span>
                    <span>
                      {/* TODO */}
                      {/* {twitterAccount?.engagementRate || "0%"} engagement rate */}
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
                    Note: You will not be able to make another post 15mins ± of
                    this slot timeframe.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreateSlotModalOpen(true)}
                    className="text-sm text-blue-400 hover:text-blue-300 transition-colors flex items-center"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Create New Slot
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
                    <option value="7">7 revisions</option>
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
                  disabled={
                    submitting ||
                    isCreatingAuction ||
                    isCreatingSlot ||
                    !connected
                  }
                  className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white ${
                    submitting ||
                    isCreatingAuction ||
                    isCreatingSlot ||
                    !connected
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black`}
                >
                  {submitting || isCreatingAuction || isCreatingSlot ? (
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

      {/* Create Slot Modal */}
      <CreateSlotModal
        isOpen={createSlotModalOpen}
        onClose={() => setCreateSlotModalOpen(false)}
        onCreateSlot={handleCreateSlot}
        isSubmitting={submitting || isCreatingSlot}
      />

      {/* Register Account Modal */}
      <RegisterAccountModal
        isOpen={registerAccountModalOpen}
        onClose={() => setRegisterAccountModalOpen(false)}
        onRegister={handleRegisterAccount}
        isSubmitting={submitting || isRegisteringAccount}
        required={true}
      />
    </div>
  );
};

export default CreatePremiumSlotAuction;
