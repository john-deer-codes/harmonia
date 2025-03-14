// /app/slots/create/page.tsx

"use client";
import React, { useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Clock,
  DollarSign,
  Users,
  Info,
  HelpCircle,
  ChevronDown,
} from "lucide-react";

const CreatePremiumSlotAuction = () => {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    basePrice: "",
    startDate: "",
    duration: "72", // Default 72 hours
    category: "",
    visibility: "public",
  });
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // In a real app, this would submit to your API
    console.log("Form submitted:", formData);
    alert("Auction created successfully!");
  };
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
              <p className="mt-2 text-sm text-neutral-400">
                This is the minimum bid required to participate in this auction.
              </p>
            </div>

            {/* Two column layout for date and duration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Start Date */}
              <div>
                <label
                  htmlFor="startDate"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Start Date
                </label>
                <div className="relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Calendar className="h-5 w-5 text-blue-400" />
                  </div>
                  <input
                    type="date"
                    id="startDate"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleChange}
                    required
                    className="block w-full pl-10 bg-black border border-neutral-700 rounded-lg py-2.5 px-3 text-white focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>

              {/* Duration */}
              <div>
                <label
                  htmlFor="duration"
                  className="block text-sm font-medium text-neutral-300 mb-2"
                >
                  Duration (hours)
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
                    Invite-only (Only selected users can bid)
                  </label>
                </div>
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
                    bidder with a premium slot in your content schedule. Ensure
                    you can fulfill this commitment before proceeding.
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
