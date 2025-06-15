import { AlertCircle, RefreshCw, Home } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/utils/ts-merge";

interface ErrorStateProps {
  error: string;
  onRetry?: () => void;
  showHomeButton?: boolean;
  className?: string;
}

const ErrorState = ({
  error,
  onRetry,
  showHomeButton = true,
  className,
}: ErrorStateProps) => {
  const router = useRouter();

  const handleGoHome = () => {
    router.push("/");
  };

  return (
    <div
      className={cn(
        "min-h-screen flex items-center justify-center bg-black p-4",
        className
      )}
    >
      <div className="w-full max-w-md">
        <div className="rounded-xl border border-neutral-800 bg-black shadow-lg p-8">
          <div className="flex flex-col items-center space-y-6">
            {/* Error Icon */}
            <div className="relative">
              <div className="h-16 w-16 rounded-full bg-red-500/10 flex items-center justify-center">
                <AlertCircle className="h-8 w-8 text-red-400" />
              </div>
              <div className="absolute inset-0 h-16 w-16 rounded-full border-2 border-red-400/20 animate-pulse" />
            </div>

            {/* Error Content */}
            <div className="text-center space-y-3">
              <h3 className="text-xl font-semibold text-white">
                Oops! Something went wrong
              </h3>
              <div className="rounded-lg bg-neutral-900 p-4 border border-neutral-800">
                <p className="text-sm text-red-300 break-words">{error}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 w-full">
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Try Again
                </button>
              )}

              {showHomeButton && (
                <button
                  onClick={handleGoHome}
                  className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
                >
                  <Home className="mr-2 h-4 w-4" />
                  Go Home
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ErrorState;
