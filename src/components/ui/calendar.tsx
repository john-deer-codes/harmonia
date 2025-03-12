"use client";

import * as React from "react";
import { DayPicker, DayPickerProps } from "react-day-picker";
import { cn } from "@/utils/ts-merge";

// Define a local button styles function since buttonVariants isn't available
const getButtonStyles = (variant: "ghost" | "outline" = "outline") => {
  // Based on your Button component styles
  const base =
    "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9BF0] focus-visible:ring-offset-1 focus-visible:ring-offset-black disabled:pointer-events-none disabled:opacity-50";

  if (variant === "outline") {
    return cn(
      base,
      "border border-neutral-800 bg-black hover:bg-neutral-900 text-neutral-200 h-10 px-4 py-2"
    );
  }

  if (variant === "ghost") {
    return cn(base, "hover:bg-neutral-900 text-neutral-200 h-10 px-4 py-2");
  }

  return "";
};

// We need to extend the DayPickerProps type to allow our custom components
type CalendarProps = DayPickerProps & {
  className?: string;
};

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium text-neutral-200",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          getButtonStyles("outline"),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell: "text-neutral-400 rounded-md w-9 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-neutral-800/50 [&:has([aria-selected])]:bg-neutral-800 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
        day: cn(
          getButtonStyles("ghost"),
          "h-9 w-9 p-0 font-normal aria-selected:opacity-100"
        ),
        day_range_end: "day-range-end",
        day_selected:
          "bg-[#1D9BF0] text-white hover:bg-[#1A8CD8] hover:text-white focus:bg-[#1A8CD8] focus:text-white",
        day_today: "bg-neutral-800 text-neutral-100",
        day_outside:
          "day-outside text-neutral-500 opacity-50 aria-selected:bg-neutral-800/50 aria-selected:text-neutral-400 aria-selected:opacity-30",
        day_disabled: "text-neutral-500 opacity-50",
        day_range_middle:
          "aria-selected:bg-neutral-800 aria-selected:text-neutral-100",
        day_hidden: "invisible",
        ...classNames,
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
