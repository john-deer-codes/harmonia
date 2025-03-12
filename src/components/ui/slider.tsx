"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { cn } from "@/utils/ts-merge"

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
    showValue?: boolean;
    valueDisplay?: "tooltip" | "label";
  }
>(({ className, showValue, valueDisplay = "tooltip", ...props }, ref) => {
  const [hovering, setHovering] = React.useState(false);
  const [value, setValue] = React.useState<number[]>(
    props.defaultValue || props.value || [0]
  );

  React.useEffect(() => {
    if (props.value) {
      setValue(props.value);
    }
  }, [props.value]);

  const handleValueChange = (newValue: number[]) => {
    setValue(newValue);
    if (props.onValueChange) {
      props.onValueChange(newValue);
    }
  };

  return (
    <div className="relative flex w-full flex-col space-y-2">
      <SliderPrimitive.Root
        ref={ref}
        className={cn(
          "relative flex h-9 w-full touch-none select-none items-center",
          className
        )}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onValueChange={handleValueChange}
        {...props}
      >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-neutral-800 border border-neutral-700">
          <SliderPrimitive.Range className="absolute h-full bg-blue-500" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="relative block h-5 w-5 rounded-full border-2 border-blue-500 bg-black ring-offset-black shadow-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-110 hover:border-blue-400">
          {showValue && valueDisplay === "tooltip" && hovering && (
            <div className="absolute bottom-7 left-1/2 -translate-x-1/2 rounded-md bg-blue-500 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 pointer-events-none">
              {value[0]}
            </div>
          )}
        </SliderPrimitive.Thumb>
      </SliderPrimitive.Root>
      
      {showValue && valueDisplay === "label" && (
        <div className="flex justify-between text-xs text-neutral-400">
          <span>{props.min || 0}</span>
          <span className="text-blue-400 font-medium">{value[0]}</span>
          <span>{props.max || 100}</span>
        </div>
      )}
    </div>
  );
});

Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };