import { Loader2 } from "lucide-react";

export default function SupportLoading() {
  return (
    <div className="min-h-screen bg-black">
      {/* Hero Section Skeleton */}
      <div className="relative overflow-hidden bg-gradient-to-b from-blue-600/20 to-transparent pb-16 pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="mx-auto h-12 w-64 animate-pulse rounded-lg bg-neutral-800" />
            <div className="mx-auto mt-6 h-6 w-96 animate-pulse rounded-lg bg-neutral-800" />
          </div>
        </div>
      </div>

      {/* Main Content Skeleton */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Search Bar Skeleton */}
        <div className="mb-8 h-12 animate-pulse rounded-full bg-neutral-800" />

        {/* Category Tabs Skeleton */}
        <div className="mb-8 flex gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-10 w-24 animate-pulse rounded-full bg-neutral-800"
            />
          ))}
        </div>

        {/* FAQ List Skeleton */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="border-b border-neutral-800 py-4">
              <div className="h-6 w-3/4 animate-pulse rounded bg-neutral-800" />
            </div>
          ))}
        </div>

        {/* Contact Support Section Skeleton */}
        <div className="mt-12 flex items-center justify-center rounded-xl border border-neutral-800 bg-gradient-to-br from-blue-500/10 to-purple-500/10 p-8">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
        </div>
      </div>
    </div>
  );
}
