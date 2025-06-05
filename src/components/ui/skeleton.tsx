// @/components/ui/skeleton.tsx
import * as React from "react";
import { cn } from "@/utils/ts-merge";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-neutral-800", className)}
      {...props}
    />
  );
}

export { Skeleton };
