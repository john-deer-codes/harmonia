"use client";
import React, { useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Clock,
  DollarSign,
  Users,
  Info,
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
    <div className="bg-gray-50 min-h-screen">
      {/* Header */}
      <header className=" shadow">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <button className="mr-4 text-gray-500 hover:text-gray-700">
              <ArrowLeft className="h-6 w-6" />
            </button>
            <h1 className="text-3xl font-bold text-gray-900">
              Create Premium Slot Auction
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className=" shadow rounded-lg overflow-hidden">
          {/* Your Account Info */}
          <div className="bg-blue-50 p-6 border-b border-blue-100">
            <div className="flex items-center">
              <img
                src="/api/placeholder/60/60"
                alt="Your profile"
                className="h-12 w-12 rounded-full"
              />
              <div className="ml-4">
                <h3 className="font-bold text-gray-900">Your Account</h3>
                <div className="flex items-center text-sm text-gray-500 mt-1">
                  <Users className="h-4 w-4 mr-1" />
                  <span>55.2K followers</span>
                  <span className="mx-2">•</span>
                  <span>4.8% engagement rate</span>
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Title */}
            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-gray-700 mb-1"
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
                className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                placeholder="e.g., 'Prime Time Content Slot'"
              />
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 mb-1"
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
                className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                placeholder="Describe what the winner will get, audience details, and any other important information."
              />
            </div>

            {/* Base Price */}
            <div>
              <label
                htmlFor="basePrice"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Base Price ($)
              </label>
              <div className="relative rounded-md">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 sm:text-sm">$</span>
                </div>
                <input
                  type="number"
                  id="basePrice"
                  name="basePrice"
                  value={formData.basePrice}
                  onChange={handleChange}
                  min="1"
                  required
                  className="block w-full pl-7 pr-12 border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="0.00"
                />
              </div>
              <p className="mt-1 text-sm text-gray-500">
                This is the minimum bid required to participate in this auction.
              </p>
            </div>

            {/* Two column layout for date and duration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Start Date */}
              <div>
                <label
                  htmlFor="startDate"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Start Date
                </label>
                <div className="relative rounded-md">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Calendar className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="date"
                    id="startDate"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleChange}
                    required
                    className="block w-full pl-10 border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>

              {/* Duration */}
              <div>
                <label
                  htmlFor="duration"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Duration (hours)
                </label>
                <div className="relative rounded-md">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Clock className="h-5 w-5 text-gray-400" />
                  </div>
                  <select
                    id="duration"
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    required
                    className="block w-full pl-10 border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  >
                    <option value="24">24 hours (1 day)</option>
                    <option value="48">48 hours (2 days)</option>
                    <option value="72">72 hours (3 days)</option>
                    <option value="96">96 hours (4 days)</option>
                    <option value="120">120 hours (5 days)</option>
                    <option value="168">168 hours (7 days)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Category */}
            <div>
              <label
                htmlFor="category"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Category
              </label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
                className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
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
            </div>

            {/* Visibility */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Auction Visibility
              </label>
              <div className="space-y-4">
                <div className="flex items-center">
                  <input
                    id="visibility-public"
                    name="visibility"
                    type="radio"
                    value="public"
                    checked={formData.visibility === "public"}
                    onChange={handleChange}
                    className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="visibility-public"
                    className="ml-3 block text-sm font-medium text-gray-700"
                  >
                    Public (Anyone can bid)
                  </label>
                </div>
                <div className="flex items-center">
                  <input
                    id="visibility-invite"
                    name="visibility"
                    type="radio"
                    value="invite"
                    checked={formData.visibility === "invite"}
                    onChange={handleChange}
                    className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="visibility-invite"
                    className="ml-3 block text-sm font-medium text-gray-700"
                  >
                    Invite-only (Only selected users can bid)
                  </label>
                </div>
              </div>
            </div>

            {/* Information Note */}
            <div className="bg-yellow-50 p-4 rounded-md flex">
              <Info className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">
                  Important Information
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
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
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Create Auction
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export default CreatePremiumSlotAuction;
