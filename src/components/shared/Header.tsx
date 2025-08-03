"use client";

import Link from "next/link";
import Image from "next/image";

interface HeaderProps {
  className?: string;
  variant?: "default" | "transparent";
}

const Header = ({ className = "", variant = "default" }: HeaderProps) => {
  const baseClasses = "backdrop-blur-sm";
  const variantClasses = {
    default: "border-b border-border bg-background/50",
    transparent: "border-b border-transparent bg-transparent",
  };

  return (
    <header
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
    >
      <div className="container mx-auto px-4 py-4">
        <nav className="flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-2">
              <Image
                src="/logo.png"
                alt="Harmonia Logo"
                width={32}
                height={32}
                className="h-8 w-8"
              />
              <span className="text-xl font-semibold">Harmonia</span>
            </Link>
            <div className="hidden md:flex items-center space-x-6">
              <Link
                href="/pricing"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                Pricing
              </Link>
              <Link
                href="/blog"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                Blog
              </Link>
              <Link
                href="/changelog"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                Changelog
              </Link>
              <a
                href="#"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                Help
              </a>
            </div>
          </div>
          <button
            className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background"
            onClick={() => {
              window.open("/content/editor");
            }}
          >
            Open app
          </button>
        </nav>
      </div>
    </header>
  );
};

export default Header;
