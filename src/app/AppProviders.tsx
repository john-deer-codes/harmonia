"use client";
import { usePathname } from "next/navigation";
import { UserAccountProvider } from "@/components/editor/context/account";
import { UiLayout } from "@/components/ui/ui-layout";

const links = [
  { label: "Account", path: "/account" },
  { label: "Clusters", path: "/clusters" },
];

// List of public routes (add more as needed)
const PUBLIC_ROUTES = new Set([
  "/",
  "/landing",
  "/about",
  "/privacy",
  "/terms",
  "/pricing",
  "/help",
  "/change-log",
  "/contact",
  "/faq",
  "/features",
  "/shared",
]);

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthPage = pathname.startsWith("/auth");
  const isPublicPage = PUBLIC_ROUTES.has(pathname);

  if (isAuthPage || isPublicPage) {
    return <UiLayout links={links}>{children}</UiLayout>;
  }

  return (
    <UserAccountProvider>
      <UiLayout links={links}>{children}</UiLayout>
    </UserAccountProvider>
  );
}
