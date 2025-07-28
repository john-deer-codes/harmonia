"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Image as ImageIcon,
  Music4,
  Upload,
  Video,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface UploadedFile {
  file: File;
  url: string;
}

export default function AIUGCCreatorPage() {
  const router = useRouter();

  const [videoText, setVideoText] = useState<string>("");
  const [selectedPosition, setSelectedPosition] = useState<string>("Middle");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [ctaVideo, setCtaVideo] = useState<UploadedFile | null>(null);
  const [music, setMusic] = useState<UploadedFile | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<string>("");

  const freeTracks = [
    { label: "Trending Beat #1", url: "https://example.com/beat1.mp3" },
    { label: "Viral Sound #2", url: "https://example.com/viral2.mp3" },
    { label: "Popular Audio #3", url: "https://example.com/popular3.mp3" },
  ];

  // Mock UGC templates - mix of videos and images
  const ugcTemplates = Array.from({ length: 28 }, (_, i) => ({
    id: `template-${i + 1}`,
    thumbnail: `https://picsum.photos/80/80?random=${i + 1}`,
    name: `Creator ${i + 1}`,
    type: i % 3 === 0 ? "video" : "image", // Every 3rd item is a video
    mediaUrl:
      i % 3 === 0
        ? `https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4`
        : `https://picsum.photos/400/600?random=${i + 1}`,
  }));

  const handleGenerate = () => {
    alert("AI UGC video generation triggered! (placeholder)");
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-white sm:text-3xl">
        AI UGC Video Creator
      </h1>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Left side - Controls */}
        <div className="space-y-8">
          {/* Add Video Text */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-100">
                Add Video Text
              </h2>
              <Button size="sm" variant="ghost" className="text-neutral-400">
                <Sparkles className="mr-1 h-4 w-4" />
                generate
              </Button>
            </div>

            <Textarea
              placeholder="text here"
              value={videoText}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setVideoText(e.target.value)
              }
              className="mb-4 border-neutral-700 bg-neutral-950 placeholder:text-neutral-500"
            />

            {/* Position selector */}
            <div className="flex gap-2">
              {["Top", "Middle", "Bottom"].map((position) => (
                <Button
                  key={position}
                  size="sm"
                  variant={
                    selectedPosition === position ? "default" : "outline"
                  }
                  onClick={() => setSelectedPosition(position)}
                  className={cn(
                    "flex-1",
                    selectedPosition === position
                      ? "bg-green-600 hover:bg-green-700"
                      : "border-neutral-700 text-neutral-300"
                  )}
                >
                  {position}
                </Button>
              ))}
            </div>
          </Card>

          {/* Select UGC Template */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <h2 className="mb-4 text-lg font-semibold text-neutral-100">
              Select UGC Template
            </h2>

            <div className="grid grid-cols-7 gap-2">
              {ugcTemplates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template.id)}
                  className={cn(
                    "aspect-square overflow-hidden rounded-lg border-2 transition",
                    selectedTemplate === template.id
                      ? "border-blue-500"
                      : "border-transparent hover:border-neutral-600"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={template.thumbnail}
                    alt={template.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </Card>

          {/* Call to Action */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <h2 className="mb-4 text-lg font-semibold text-neutral-100">
              Call to Action
            </h2>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-neutral-950 py-10 text-neutral-500 transition hover:border-blue-500 hover:bg-neutral-900">
              <Video className="h-8 w-8" />
              <div className="text-center">
                <div className="font-medium">Click to upload CTA video</div>
                <div className="text-xs text-neutral-600">3-15 seconds</div>
              </div>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const url = URL.createObjectURL(file);
                  setCtaVideo({ file, url });
                }}
              />
            </label>
          </Card>
        </div>

        {/* Right side - Preview & Music */}
        <div className="space-y-8">
          {/* Preview */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <div className="aspect-[9/16] rounded-lg bg-neutral-950 relative overflow-hidden">
              {selectedTemplate ? (
                <div className="relative h-full w-full">
                  {(() => {
                    const template = ugcTemplates.find(
                      (t) => t.id === selectedTemplate
                    );
                    if (!template) return null;

                    return template.type === "video" ? (
                      <video
                        src={template.mediaUrl}
                        autoPlay
                        loop
                        muted
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={template.mediaUrl}
                        alt="Preview"
                        className="h-full w-full object-cover"
                      />
                    );
                  })()}
                  {videoText && (
                    <div
                      className={cn(
                        "absolute left-1/2 transform -translate-x-1/2 bg-black/80 text-white px-3 py-1 rounded text-sm font-medium",
                        selectedPosition === "Top" && "top-4",
                        selectedPosition === "Middle" &&
                          "top-1/2 -translate-y-1/2",
                        selectedPosition === "Bottom" && "bottom-4"
                      )}
                    >
                      {videoText}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-neutral-500">
                  <div className="text-center">
                    <User className="mx-auto h-12 w-12 mb-2" />
                    <div>Select a UGC template to preview</div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Upload Music */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-100 flex items-center gap-2">
                Upload Music <Music4 className="h-5 w-5" />
              </h2>
              <Button
                size="sm"
                variant="outline"
                className="border-neutral-700 text-neutral-300"
              >
                Free Tracks
              </Button>
            </div>

            {/* Free track selector */}
            <Select
              value={selectedTrack}
              onValueChange={(val) => {
                setSelectedTrack(val);
                const track = freeTracks.find((t) => t.label === val);
                if (track) {
                  setMusic({ file: new File([], track.label), url: track.url });
                }
              }}
            >
              <SelectTrigger className="mb-4 border-neutral-700 bg-neutral-950">
                <SelectValue placeholder="Choose a free track" />
              </SelectTrigger>
              <SelectContent>
                {freeTracks.map((track) => (
                  <SelectItem key={track.label} value={track.label}>
                    {track.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="mb-4 text-center text-xs uppercase tracking-wide text-neutral-500">
              or
            </div>

            {/* Upload custom music */}
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-neutral-950 py-8 text-neutral-500 transition hover:border-blue-500 hover:bg-neutral-900">
              <Music4 className="h-6 w-6" />
              <div className="text-center">
                <div className="font-medium">Click or drag to upload music</div>
                <div className="text-xs">MP3, WAV files accepted</div>
              </div>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const url = URL.createObjectURL(file);
                  setMusic({ file, url });
                  setSelectedTrack("");
                }}
              />
            </label>
          </Card>
        </div>
      </div>

      {/* Generate Button */}
      <div className="mt-10">
        <Button
          size="lg"
          onClick={handleGenerate}
          className="w-full rounded-lg bg-green-600 py-4 text-lg font-medium hover:bg-green-700"
          disabled={!selectedTemplate || !videoText}
        >
          <Video className="mr-2 h-5 w-5" />
          Generate Video
        </Button>
      </div>

      {/* Back */}
      <div className="mt-6 flex justify-center">
        <Button variant="ghost" onClick={() => router.back()}>
          ← Back to templates
        </Button>
      </div>
    </div>
  );
}
