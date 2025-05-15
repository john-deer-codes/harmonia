"use client";

import React, { createContext, useContext, ReactNode, useState, useEffect } from "react";
import { useMyCampaigns, useAvailableCampaigns, Campaign } from "@/hooks/helm/campaign-management-data-access";

interface CampaignContextType {
  myCampaigns: Campaign[];
  availableCampaigns: Campaign[];
  isLoadingMyCampaigns: boolean;
  isLoadingAvailableCampaigns: boolean;
  error: Error | null;
  refreshCampaigns: () => void;
  setFilters: (filters: {
    minPayment?: number;
    categories?: string[];
    contentTypes?: string[];
    audienceType?: string;
  }) => void;
}

const CampaignContext = createContext<CampaignContextType | undefined>(undefined);

export function CampaignProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<{
    minPayment?: number;
    categories?: string[];
    contentTypes?: string[];
    audienceType?: string;
  }>({});

  // Fetch campaigns created by the current user
  const { 
    data: myCampaigns = [], 
    isLoading: isLoadingMyCampaigns, 
    error: myError,
    refetch: refetchMyCampaigns
  } = useMyCampaigns();

  // Fetch available campaigns from other users
  const { 
    data: availableCampaigns = [], 
    isLoading: isLoadingAvailableCampaigns, 
    error: availableError,
    refetch: refetchAvailableCampaigns
  } = useAvailableCampaigns(filters);

  const refreshCampaigns = () => {
    refetchMyCampaigns();
    refetchAvailableCampaigns();
  };

  // Determine if there's an error
  const error = myError || availableError || null;

  const value = {
    myCampaigns,
    availableCampaigns,
    isLoadingMyCampaigns,
    isLoadingAvailableCampaigns,
    error,
    refreshCampaigns,
    setFilters,
  };

  return <CampaignContext.Provider value={value}>{children}</CampaignContext.Provider>;
}

export function useCampaignContext() {
  const context = useContext(CampaignContext);
  if (context === undefined) {
    throw new Error("useCampaignContext must be used within a CampaignProvider");
  }
  return context;
}