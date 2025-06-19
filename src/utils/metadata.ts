import { Metadata } from "next";

interface PageMetadata {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: "website" | "article" | "profile";
}

export function generateMetadata({
  title,
  description,
  image = "/logo.png",
  url = "/",
  type = "website",
}: PageMetadata = {}): Metadata {
  const defaultTitle = "Harmonia Suite - Elevate Your Social Presence";
  const defaultDescription =
    "A comprehensive content management and collaboration platform designed to transform how creators and brands work together.";

  const metaTitle = title ? `${title} | Harmonia Suite` : defaultTitle;
  const metaDescription = description || defaultDescription;
  const metaUrl = url.startsWith("/") ? url : `/${url}`;

  return {
    title: metaTitle,
    description: metaDescription,
    openGraph: {
      type,
      url: metaUrl,
      title: metaTitle,
      description: metaDescription,
      siteName: "Harmonia Suite",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: metaTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      images: [image],
    },
  };
}

// Pre-defined metadata for common pages
export const pageMetadata = {
  campaigns: generateMetadata({
    title: "Campaigns",
    description:
      "Manage and create powerful marketing campaigns with advanced collaboration tools.",
    url: "/campaigns",
  }),

  content: generateMetadata({
    title: "Content Management",
    description:
      "Create, schedule, and manage your social media content with our comprehensive content management system.",
    url: "/content",
  }),

  dashboard: generateMetadata({
    title: "Dashboard",
    description:
      "Monitor your social media performance and campaign analytics in real-time.",
    url: "/dashboard",
  }),

  pricing: generateMetadata({
    title: "Pricing",
    description:
      "Choose the perfect plan for your social media management needs. Start free or upgrade for advanced features.",
    url: "/pricing",
  }),
};
