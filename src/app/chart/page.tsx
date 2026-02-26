"use client";
import React from "react";
import dynamic from "next/dynamic";
import Head from "next/head";

// Use dynamic import with no SSR since chart libraries often require window object
const CryptoChart = dynamic(() => import("@/components/CryptoChart"), {
  ssr: false,
});

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <CryptoChart />
    </div>
  );
}
