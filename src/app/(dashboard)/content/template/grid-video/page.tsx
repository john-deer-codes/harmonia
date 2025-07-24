"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, Music4, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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

interface PageProps {
  params: {
    id: string;
  };
}

type UploadedFile = {
  file: File;
  url: string;
};

export default function TemplateDetailPage() {
  const router = useRouter();

  // 2x2 grid supports 4 images
  const [images, setImages] = useState<(UploadedFile | null)[]>([
    null,
    null,
    null,
    null,
  ]);
  const [captions, setCaptions] = useState<string[]>(["", "", "", ""]);
  const freeTracks = [
    { label: "Acoustic Sunrise", url: "https://example.com/acoustic.mp3" },
    { label: "Chill Vibes", url: "https://example.com/chill.mp3" },
    { label: "Upbeat Pop", url: "https://example.com/pop.mp3" },
  ];

  const [music, setMusic] = useState<UploadedFile | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<string>("");

  const handleImageChange = (index: number, file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const updated = images.slice();
    updated[index] = { file, url };
    setImages(updated);
  };

  const handleGenerate = () => {
    // Placeholder – navigate to render page or trigger API
    alert("Video generation triggered! (placeholder)");
  };

  const renderImageSlot = (index: number) => {
    const data = images[index];

    return (
      <label
        key={index}
        className={cn(
          "relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-neutral-700 bg-neutral-900 text-neutral-500 transition hover:border-blue-500 hover:bg-neutral-800",
          data && "border-blue-500"
        )}
      >
        {data ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.url}
            alt={`uploaded-${index}`}
            className="h-full w-full rounded-lg object-cover"
          />
        ) : (
          <>
            <ImageIcon className="h-8 w-8" />
            <span className="mt-2 text-xs">
              Click to upload image {index + 1}
            </span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            if (file) handleImageChange(index, file);
          }}
        />
      </label>
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="mb-8 text-2xl font-bold text-white sm:text-3xl">
          2×2 Grid Video
        </h1>

        {/* Main caption */}
        <div className="mt-10 max-w-2xl py-10">
          <Textarea
            placeholder="Write your main caption here..."
            className="border-neutral-700 bg-neutral-950 placeholder:text-neutral-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[2fr_1fr]">
        {/* Left – image grid */}
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex flex-col gap-2">
              {renderImageSlot(idx)}
              <Input
                placeholder={`Add a caption for image ${idx + 1}`}
                value={captions[idx]}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const newCaps = captions.slice();
                  newCaps[idx] = e.target.value;
                  setCaptions(newCaps);
                }}
                className="border-neutral-700 bg-neutral-950 placeholder:text-neutral-500"
              />
            </div>
          ))}
        </div>

        {/* Right – music + about */}
        <div className="flex flex-col gap-6">
          {/* Upload / choose music */}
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
              This 4-image grid format has been used to bring in 100,000+ new
              users to mobile apps. Optimal conversion comes from adding a CTA
              in captions or making the last picture your business/app. Use
              catchy music and aim to spark comments!
            </p>
          </Card>
        </div>
      </div>

      {/* Generate button */}
      <div className="mt-6 flex justify-center">
        <Button
          size="lg"
          onClick={handleGenerate}
          className="w-full max-w-md rounded-full text-base"
          disabled={images.some((img) => !img)}
        >
          Generate Video
        </Button>
      </div>
    </div>
  );
}
