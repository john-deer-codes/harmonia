import { Loader2 } from "lucide-react";
import { cn } from "@/utils/ts-merge";

interface LoadingStateProps {
  message?: string;
  className?: string;
}

const LoadingState = ({
  message = "Loading...",
  className,
}: LoadingStateProps) => {
  return (
    <div
      className={cn(
        "min-h-screen flex items-center justify-center bg-black p-4",
        className
      )}
    >
      <div className="w-full max-w-md">
        <div className="rounded-xl border border-neutral-800 bg-black shadow-lg p-8">
          <div className="flex flex-col items-center space-y-4">
            <div className="relative">
              <Loader2 className="h-12 w-12 animate-spin text-blue-400" />
              <div className="absolute inset-0 h-12 w-12 rounded-full bg-blue-400/20 animate-pulse" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-xl font-semibold text-white">{message}</h3>
              <p className="text-sm text-neutral-400">
                Please wait while we load your content
              </p>
            </div>

            {/* Progress indicator */}
            <div className="w-full bg-neutral-800 rounded-full h-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full animate-pulse"
                style={{ width: "60%" }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoadingState;
