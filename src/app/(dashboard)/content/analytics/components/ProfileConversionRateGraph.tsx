"use client";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { ChartDataPoint } from "../types/analytics";

interface ProfileConversionRateGraphProps {
  data: ChartDataPoint[];
  totalConversionRate: number;
  conversionRateChange: number;
  theme: "light" | "dark";
}

const chartConfig = {
  value: {
    label: "Profile Conversion Rate",
    color: "var(--chart-4)",
  },
};

const ProfileConversionRateGraph: React.FC<ProfileConversionRateGraphProps> = ({
  data,
  theme,
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[55px] w-full p-4 rounded-lg border border-neutral-800 dark:border-neutral-800 border-gray-200 text-center">
        <span
          className={theme === "dark" ? "text-neutral-400" : "text-gray-500"}
        >
          When you have profile conversion rate data, it will appear here.
        </span>
      </div>
    );
  }
  return (
    <ChartContainer
      config={chartConfig}
      className="min-h-[55px] w-full p-4 rounded-lg border border-neutral-800 dark:border-neutral-800 border-gray-200"
    >
      <BarChart data={data} height={55}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          tickMargin={10}
          axisLine={false}
          tickFormatter={(date: string) => {
            const d = new Date(date);
            return d.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            });
          }}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar
          dataKey="value"
          fill={theme === "dark" ? "#fbbf24" : "var(--chart-4)"}
          radius={4}
        />
      </BarChart>
    </ChartContainer>
  );
};

export default ProfileConversionRateGraph;
