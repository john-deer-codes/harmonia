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
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
    title: "Quad Layout Creator",
    description:
      "Transform 4 images into high-performing content with our proven grid template (guaranteed to boost engagement 📈)",
    trending: false,
    views: "20M+ views",
    Icon: LayoutGrid,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "fade-video",
    title: "Smooth Transition Editor",
    description:
      "Classic format that consistently delivers massive reach – let your creativity flow while we handle the technical magic",
    trending: true,
    views: "500M+ views",
    Icon: ImageIcon,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "ai-ugc",
    title: "Smart Content Generator",
    description:
      "Instantly produce genuine user-generated style videos with our intelligent templates. Ideal for showcasing products, customer stories, and trending promotional content.",
    trending: false,
    views: "1B+ views",
    Icon: User,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  // Additional TikTok trending templates
  {
    id: "photo-carousel",
    title: "Photo Carousel Trend",
    description:
      "Turn up to 10 photos into a fast-cut carousel synced to trending audio.",
    trending: false,
    views: "200M+ views",
    Icon: LayoutGrid,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "velocity-edit",
    title: "Velocity Edit",
    description:
      "Create cinematic velocity edits with automatic beat detection.",
    trending: false,
    views: "300M+ views",
    Icon: ImageIcon,
    previewUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
  },
  {
    id: "auto-captions",
    title: "Auto Captions (CapCut)",
    description:
      "Generate bold captions that perfectly match the audio in your video.",
    trending: false,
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
      <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
        Content Studio
      </h1>

      {/* Highlighted AI Creator card */}
      <Card
        className={cn(
          "mt-6 overflow-hidden border border-border bg-gradient-to-br from-[#1D9BF0]/20 to-transparent", // subtle blue gradient
          "shadow-lg"
        )}
      >
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="mt-4 text-xl font-semibold text-foreground sm:text-2xl">
              AI UGC Video Creator
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Instantly turn your ideas into authentic UGC-style videos with the
              help of our AI-powered templates. Whether you want to showcase
              your product, share a testimonial, or create viral content, we've
              made it easy for you to get started.
            </p>

            {/* Meta info */}
            <div className="mt-4 flex items-center gap-4 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1 text-green-400">
                <Flame className="h-3 w-3" /> TRENDING
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" /> 200M+ views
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
              className="relative flex flex-col justify-between border border-border bg-black/50 p-6 shadow-sm transition hover:bg-accent"
            >
              {/* Icon */}
              <Icon className="h-8 w-8 text-blue-400" />

              {/* Preview eye icon */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewTemplate(template);
                }}
                className="absolute top-4 right-4 rounded-full p-1 text-neutral-600 transition hover:bg-accent hover:text-muted-foreground focus:outline-none"
              >
                <Eye className="h-4 w-4" />
              </button>

              {/* Header */}
              <div className="mt-4">
                <CardTitle className="text-lg font-semibold text-foreground">
                  {title}
                </CardTitle>
                <CardDescription className="mt-1 text-sm text-muted-foreground">
                  {description}
                </CardDescription>
              </div>

              {/* Footer */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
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
        <DialogContent className="sm:max-w-lg rounded-xl border border-border bg-background shadow-lg">
          {previewTemplate && (
            <>
              <DialogHeader>
                <DialogTitle className="text-foreground text-lg font-semibold">
                  {previewTemplate.title} Example Output
                </DialogTitle>
              </DialogHeader>

              <div className="relative mt-4">
                <video
                  src={previewTemplate.previewUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full rounded-lg border border-border"
                />

                {/* Close Button */}
                <button
                  onClick={() => setPreviewTemplate(null)}
                  className="absolute -right-3 -top-3 rounded-full bg-muted p-1 text-foreground hover:bg-neutral-700"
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
