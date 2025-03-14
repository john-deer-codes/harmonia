// /app/slots/create/page.tsx

"use client";
import React, { useState, useEffect } from "react";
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
} from "lucide-react";

// Sample data for empty slots - this would come from your API in a real app
const EMPTY_SLOTS = [
  { id: "slot1", date: "2025-03-20", time: "18:00", expectedEngagement: 4.9 },
  { id: "slot2", date: "2025-03-22", time: "12:00", expectedEngagement: 5.2 },
  { id: "slot3", date: "2025-03-25", time: "20:00", expectedEngagement: 6.1 },
  { id: "slot4", date: "2025-04-01", time: "15:00", expectedEngagement: 4.7 },
];

const CreatePremiumSlotAuction = () => {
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

  const [availableSlots, setAvailableSlots] = useState(EMPTY_SLOTS);
  const [pricingFeedback, setPricingFeedback] = useState({
    message: "",
    type: "", // "warning" or "error"
  });

  const [suggestedPrice, setSuggestedPrice] = useState(250); // Example suggested price

  useEffect(() => {
    // In a real app, you would fetch available slots from your API
    // If no slots are available, you could show a message
    if (availableSlots.length === 0) {
      alert(
        "You have no available slots to auction. Please create slots first."
      );
      // In a real app, you might redirect to a slot creation page
    }
  }, [availableSlots]);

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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate that a slot is selected
    if (!formData.slot) {
      alert("Please select an available slot to auction.");
      return;
    }

    // Validate that NFT collection is valid if using custom collection
    if (
      formData.visibility === "invite" &&
      formData.nftRequirement === "custom" &&
      !nftValidation.isValid
    ) {
      alert("Please enter a valid Solana NFT collection address.");
      return;
    }

    // In a real app, this would submit to your API
    console.log("Form submitted:", formData);
    alert("Auction created successfully!");
  };

  // Render a message if no slots are available
  if (availableSlots.length === 0) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <header className="border-b border-neutral-800">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex items-center">
              <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
                <ArrowLeft className="h-5 w-5" />
              </button>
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
            <a
              href="/slots/manage"
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
            >
              Manage Your Slots
            </a>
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
            <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-xl font-bold text-white">
              Create Premium Slot Auction
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6">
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
                  <span>55.2K followers</span>
                  <span className="mx-2">•</span>
                  <span>4.8% engagement rate</span>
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
                      at {slot.time} - {slot.expectedEngagement}% expected
                      engagement
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <ChevronDown className="h-4 w-4 text-neutral-400" />
                </div>
              </div>
              <p className="mt-2 text-sm text-neutral-400">
                Note: You will not be able to make another post during this slot
                timeframe.
              </p>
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
                      {getSlotDetails(formData.slot)?.expectedEngagement}%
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
                  Only users who own an NFT from this collection will be able to
                  view and bid on your auction.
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
                        Custom NFT collections incur an additional 5% fee on all
                        transactions. This applies only to NFTs not created
                        through our platform.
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
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black"
              >
                Create Auction
              </button>
            </div>
          </form>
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
