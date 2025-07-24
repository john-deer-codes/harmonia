"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, Music4, Upload } from "lucide-react";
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

export default function SingleFadeVideoPage() {
  const router = useRouter();

  const [image, setImage] = useState<UploadedFile | null>(null);
  const [caption, setCaption] = useState<string>("");

  const freeTracks = [
    { label: "Soft Piano", url: "https://example.com/piano.mp3" },
    { label: "Lo-fi Beat", url: "https://example.com/lofi.mp3" },
    { label: "Epic Rise", url: "https://example.com/epic.mp3" },
  ];

  const [music, setMusic] = useState<UploadedFile | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<string>("");

  const handleGenerate = () => {
    alert("Single fade-in video generation triggered! (placeholder)");
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-white sm:text-3xl">
        Single Fade-in Video
      </h1>

      {/* Main caption */}
      <div className="mt-8">
        <label className="mb-2 block text-sm font-medium text-neutral-300">
          Main Caption
        </label>
        <Textarea
          placeholder="Write your main caption here..."
          value={caption}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
            setCaption(e.target.value)
          }
          className="border-neutral-700 bg-neutral-950 placeholder:text-neutral-500"
        />
      </div>

      {/* Editor section */}
      <div className="mt-10 flex flex-col gap-8 lg:flex-row">
        {/* Image upload */}
        <div className="flex-1">
          <label
            className={cn(
              "relative flex aspect-video w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-neutral-700 bg-neutral-900 text-neutral-500 transition hover:border-blue-500 hover:bg-neutral-800",
              image && "border-blue-500"
            )}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.url}
                alt="uploaded"
                className="h-full w-full rounded-lg object-cover"
              />
            ) : (
              <>
                <ImageIcon className="h-10 w-10" />
                <span className="mt-2 text-sm">
                  Click to upload image
                  <br /> (Recommended 1080 × 1920)
                </span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = URL.createObjectURL(file);
                setImage({ file, url });
              }}
            />
          </label>
        </div>

        {/* Sidebar */}
        <div className="w-full max-w-sm space-y-6">
          {/* Music card */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6 text-center space-y-6">
            <h2 className="text-lg font-semibold text-neutral-100 flex items-center justify-center gap-2">
              Music <Music4 className="h-5 w-5" />
            </h2>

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
              <SelectTrigger className="border-neutral-700 bg-neutral-950">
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

            <div className="text-xs uppercase tracking-wide text-neutral-500">
              or
            </div>

            {/* Upload custom music */}
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-neutral-950 py-8 text-neutral-500 transition hover:border-blue-500 hover:bg-neutral-900">
              <Upload className="h-6 w-6" />
              <span className="text-sm">
                Click or drag to upload music
                <br /> MP3, WAV accepted
              </span>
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

          {/* About template */}
          <Card className="border border-neutral-800 bg-neutral-900 p-6">
            <h3 className="mb-3 text-lg font-semibold text-neutral-100">
              About This Template
            </h3>
            <p className="text-sm text-neutral-400">
              This simple fade-in format has amassed billions of views. Pair a
              single striking image with catchy audio. Perfect for inspirational
              quotes, product reveals, or quick promos.
            </p>
          </Card>
        </div>
      </div>

      {/* Generate button */}
      <div className="mt-10 flex justify-center">
        <Button
          size="lg"
          className="w-full max-w-md rounded-full text-base"
          onClick={handleGenerate}
          disabled={!image}
        >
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
