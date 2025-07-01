"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  LayoutGrid,
  Image as ImageIcon,
  Mic,
  Eye,
  Flame,
  X,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useState } from "react";

interface Template {
  id: string;
  title: string;
  description: string;
  trending: boolean;
  views: string;
  Icon: React.ComponentType<any>;
  previewUrl: string;
}

const templates: Template[] = [
  {
    id: "grid-video",
    title: "2x2 Grid Video",
    description:
      "Create viral videos with this 4 image grid format (tested & proven to 🚀)",
    trending: true,
    views: "20M+ views",
    Icon: LayoutGrid,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "fade-video",
    title: "Single Fade-in Video",
    description:
      "Simple format with billions of views – use your imagination to make a viral banger (we do the editing)",
    trending: true,
    views: "500M+ views",
    Icon: ImageIcon,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "ai-ugc",
    title: "AI UGC Creator",
    description:
      "Create authentic UGC-style videos in seconds using our AI-powered templates. Perfect for product demos, testimonials, and viral marketing content.",
    trending: true,
    views: "1B+ views",
    Icon: Mic,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  // Additional TikTok trending templates
  {
    id: "photo-carousel",
    title: "Photo Carousel Trend",
    description:
      "Turn up to 10 photos into a fast-cut carousel synced to trending audio.",
    trending: true,
    views: "200M+ views",
    Icon: LayoutGrid,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "velocity-edit",
    title: "Velocity Edit",
    description:
      "Create cinematic velocity edits with automatic beat detection.",
    trending: true,
    views: "300M+ views",
    Icon: ImageIcon,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "auto-captions",
    title: "Auto Captions (CapCut)",
    description:
      "Generate bold captions that perfectly match the audio in your video.",
    trending: true,
    views: "100M+ views",
    Icon: Mic,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
];

export default function TemplatePage() {
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Page Heading */}
      <h1 className="text-2xl font-bold text-white sm:text-3xl">
        Content Studio
      </h1>

      {/* Highlighted AI Creator card */}
      <Card
        className={cn(
          "mt-6 overflow-hidden border border-neutral-800 bg-gradient-to-br from-[#1D9BF0]/20 to-transparent", // subtle blue gradient
          "shadow-lg"
        )}
      >
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="success"
                className="bg-green-600/20 text-green-400"
              >
                NEW
              </Badge>
              <Badge className="bg-blue-600/20 text-blue-400">AI-Powered</Badge>
            </div>

            <h2 className="mt-4 text-xl font-semibold text-white sm:text-2xl">
              AI UGC Video Creator
            </h2>
            <p className="mt-2 text-sm text-neutral-400">
              Create authentic UGC-style videos in seconds using our AI-powered
              templates. Perfect for product demos, testimonials, and viral
              marketing content.
            </p>

            {/* Meta info */}
            <div className="mt-4 flex items-center gap-4 text-xs font-medium text-neutral-400">
              <span className="flex items-center gap-1 text-green-400">
                <Flame className="h-3 w-3" /> SUPERHOT
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" /> Infinite views
              </span>
            </div>
          </div>

          {/* CTA */}
          <div className="shrink-0">
            <Button size="lg" className="rounded-full">
              Try AI UGC Creator →
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Grid of other templates */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((template) => {
          const { id, title, description, trending, views, Icon } = template;
          return (
            <Card
              key={id}
              className="relative flex flex-col justify-between border border-neutral-800 bg-black/50 p-6 shadow-sm transition hover:bg-neutral-900"
            >
              {/* Icon */}
              <Icon className="h-8 w-8 text-blue-400" />

              {/* Preview eye icon */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewTemplate(template);
                }}
                className="absolute top-4 right-4 rounded-full p-1 text-neutral-600 transition hover:bg-neutral-800 hover:text-neutral-300 focus:outline-none"
              >
                <Eye className="h-4 w-4" />
              </button>

              {/* Header */}
              <div className="mt-4">
                <CardTitle className="text-lg font-semibold text-white">
                  {title}
                </CardTitle>
                <CardDescription className="mt-1 text-sm text-neutral-400">
                  {description}
                </CardDescription>
              </div>

              {/* Footer */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-neutral-400">
                  {trending && <span className="text-green-400">Trending</span>}
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" /> {views}
                  </span>
                </div>
                <Button asChild size="sm" className="rounded-full px-4 py-2">
                  <Link href={`/content/template/${id}`}>Use Template</Link>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Preview Modal */}
      <Dialog
        open={!!previewTemplate}
        onOpenChange={(open) => {
          if (!open) setPreviewTemplate(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-xl border border-neutral-800 bg-black shadow-lg">
          {previewTemplate && (
            <>
              <DialogHeader>
                <DialogTitle className="text-white text-lg font-semibold">
                  {previewTemplate.title} Example Output
                </DialogTitle>
              </DialogHeader>

              <div className="relative mt-4">
                <video
                  src={previewTemplate.previewUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full rounded-lg border border-neutral-800"
                />

                {/* Close Button */}
                <button
                  onClick={() => setPreviewTemplate(null)}
                  className="absolute -right-3 -top-3 rounded-full bg-neutral-800 p-1 text-neutral-200 hover:bg-neutral-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
