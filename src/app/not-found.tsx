// app/not-found.tsx
"use client";
import Link from "next/link";
import { ArrowLeft, Home, RefreshCw } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background px-4">
      <div className="max-w-md w-full rounded-xl border border-border bg-background shadow-lg overflow-hidden p-8 space-y-8">
        <div className="text-center">
          <h1 className="text-9xl font-bold text-blue-500">404</h1>
          <h2 className="text-3xl font-semibold text-foreground mt-6">
            Page Not Found
          </h2>
          <p className="text-muted-foreground mt-4">
            The page you're looking for doesn't seem to exist or might have been
            moved.
          </p>
        </div>

        {/* Twitter-style info container */}
        <div className="relative overflow-hidden rounded-lg bg-card p-4 border border-border">
          <div className="text-sm text-muted-foreground">
            You may want to check the URL or navigate back to a page that
            exists.
          </div>
        </div>

        <div className="flex flex-col space-y-3">
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            <span>Go Back</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background"
          >
            <Home className="mr-2 h-4 w-4" />
            <span>Go Home</span>
          </Link>

          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            <span>Refresh Page</span>
          </button>
        </div>

        <div className="border-t border-border pt-4 text-center text-sm text-neutral-500">
          <p>
            If you believe this is an error, please contact our support team.
          </p>
        </div>
      </div>
    </div>
  );
}
