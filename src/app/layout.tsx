import "./globals.css";
import { ClusterProvider } from "@/components/cluster/cluster-data-access";
import { SolanaProvider } from "@/components/solana/solana-provider";
import { UiLayout } from "@/components/ui/ui-layout";
import { ReactQueryProvider } from "./react-query-provider";
import { UserAccountProvider } from "@/components/editor/context/account";
import { TeamProvider } from "@/components/editor/context/TeamContext";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Harmonia Suite - Elevate Your Social Presence",
    template: "%s | Harmonia Suite",
  },
  description:
    "A comprehensive content management and collaboration platform designed to transform how creators and brands work together. Streamline your social media workflow with advanced scheduling, team collaboration, and campaign management.",
  keywords: [
    "social media management",
    "content creation",
    "brand collaboration",
    "creator tools",
    "campaign management",
    "social media scheduling",
    "team collaboration",
    "content calendar",
    "influencer marketing",
    "brand partnerships",
    "solana",
    "web3",
    "blockchain",
  ],
  authors: [{ name: "Harmonia Suite Team" }],
  creator: "Harmonia Suite",
  publisher: "Harmonia Suite",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://harmoniasuite.com"
  ),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "Harmonia Suite - Elevate Your Social Presence",
    description:
      "A comprehensive content management and collaboration platform designed to transform how creators and brands work together. Streamline your social media workflow with advanced scheduling, team collaboration, and campaign management.",
    siteName: "Harmonia Suite",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "Harmonia Suite - Social Media Management Platform",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Harmonia Suite - Elevate Your Social Presence",
    description:
      "Transform how creators and brands collaborate. Advanced social media management with scheduling, team tools, and campaign management.",
    images: ["/logo.png"],
    creator: "@harmoniasuite",
    site: "@harmoniasuite",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "", // Add your Google Search Console verification code here
    yandex: "", // Add your Yandex verification code here
    yahoo: "", // Add your Yahoo verification code here
  },
  category: "technology",
};

const links: { label: string; path: string }[] = [
  { label: "Account", path: "/account" },
  { label: "Clusters", path: "/clusters" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ReactQueryProvider>
          <ClusterProvider>
            <SolanaProvider>
              {/* <HelmProvider> */}
              <UserAccountProvider>
                <TeamProvider>
                  <UiLayout links={links}>{children}</UiLayout>
                </TeamProvider>
              </UserAccountProvider>
              {/* </HelmProvider> */}
            </SolanaProvider>
          </ClusterProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
