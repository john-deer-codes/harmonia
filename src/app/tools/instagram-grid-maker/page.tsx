"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";

type GridSize = "3x1" | "3x2" | "3x3" | "3x4" | "3x5" | "3x6";
type BackgroundColor = "black" | "white" | "gray" | "yellow";

interface ImageState {
  src: string;
  x: number;
  y: number;
  scale: number;
  naturalWidth: number;
  naturalHeight: number;
  initX: number;
  initY: number;
  initScale: number;
}

const gridConfigs = {
  "3x1": { cols: 3, rows: 1, ratio: "12:5" },
  "3x2": { cols: 3, rows: 2, ratio: "6:5" },
  "3x3": { cols: 3, rows: 3, ratio: "4:5" },
  "3x4": { cols: 3, rows: 4, ratio: "3:5" },
  "3x5": { cols: 3, rows: 5, ratio: "12:25" },
  "3x6": { cols: 3, rows: 6, ratio: "2:5" },
};

const backgroundColors: Record<BackgroundColor, string> = {
  black: "#000000",
  white: "#FFFFFF",
  gray: "#f3f4f6",
  yellow: "#fef3c7",
};

export default function InstagramGridMaker() {
  const [selectedGrid, setSelectedGrid] = useState<GridSize>("3x3");
  const [bgColor, setBgColor] = useState<BackgroundColor>("black");
  const [image, setImage] = useState<ImageState | null>(null);
  const [splitImages, setSplitImages] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // track container resize
  useEffect(() => {
    if (!canvasContainerRef.current) return;
    const update = () => {
      const rect = canvasContainerRef.current!.getBoundingClientRect();
      setContainerSize({ width: rect.width, height: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(canvasContainerRef.current);
    return () => ro.disconnect();
  }, []);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert("File size must be less than 4MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      const img = new window.Image();
      img.onload = () => {
        // placeholder state, real centering after render
        setImage({
          src,
          x: 0,
          y: 0,
          scale: 1,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          initX: 0,
          initY: 0,
          initScale: 1,
        });
        setSplitImages([]);
        // Wait next tick for container dimensions
        setTimeout(() => {
          if (!canvasContainerRef.current) return;
          const rect = canvasContainerRef.current.getBoundingClientRect();
          const fitScale = Math.min(
            1,
            rect.width / img.naturalWidth,
            rect.height / img.naturalHeight
          );
          const centerX = (rect.width - img.naturalWidth * fitScale) / 2;
          const centerY = (rect.height - img.naturalHeight * fitScale) / 2;
          setImage((prev) =>
            prev
              ? {
                  ...prev,
                  x: centerX,
                  y: centerY,
                  scale: fitScale,
                  initX: centerX,
                  initY: centerY,
                  initScale: fitScale,
                }
              : prev
          );
        }, 0);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!image) return;
      e.preventDefault();
      setIsDragging(true);
      setDragStart({
        x: e.clientX - image.x,
        y: e.clientY - image.y,
      });
    },
    [image]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging || !image) return;

      const newX = e.clientX - dragStart.x;
      const newY = e.clientY - dragStart.y;

      setImage((prev) => (prev ? { ...prev, x: newX, y: newY } : null));
    },
    [isDragging, dragStart, image]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleScaleChange = (value: number[]) => {
    if (!image) return;
    const newScale = value[0] / 100;
    // keep image center fixed
    const imgCenterX = image.x + (image.naturalWidth * image.scale) / 2;
    const imgCenterY = image.y + (image.naturalHeight * image.scale) / 2;
    const newX = imgCenterX - (image.naturalWidth * newScale) / 2;
    const newY = imgCenterY - (image.naturalHeight * newScale) / 2;
    setImage((prev) =>
      prev ? { ...prev, scale: newScale, x: newX, y: newY } : prev
    );
  };

  const resetPosition = () => {
    if (!image) return;
    setImage((prev) =>
      prev
        ? {
            ...prev,
            x: prev.initX,
            y: prev.initY,
            scale: prev.initScale,
          }
        : prev
    );
  };

  const splitImageIntoGrid = async () => {
    if (
      !image ||
      !imageRef.current ||
      !containerSize.width ||
      !containerSize.height
    )
      return;
    const { cols, rows } = gridConfigs[selectedGrid];
    const pieces: string[] = [];
    const pieceWidth = 1080;
    const pieceHeight = 1350;
    const uiPieceW = containerSize.width / cols;
    const uiPieceH = containerSize.height / rows;
    const scaleFactor = pieceWidth / uiPieceW; // same for height because ratio maintained 4:5

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const canvas = document.createElement("canvas");
        canvas.width = pieceWidth;
        canvas.height = pieceHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        // bg
        ctx.fillStyle = backgroundColors[bgColor];
        ctx.fillRect(0, 0, pieceWidth, pieceHeight);
        ctx.save();
        ctx.scale(scaleFactor, scaleFactor);
        // translate so that the piece's ui origin aligns to 0,0 in canvas
        ctx.translate(-col * uiPieceW, -row * uiPieceH);
        // apply user image transform
        ctx.translate(image.x, image.y);
        ctx.scale(image.scale, image.scale);
        ctx.drawImage(imageRef.current, 0, 0);
        ctx.restore();
        pieces.push(canvas.toDataURL("image/jpeg", 0.9));
      }
    }
    setSplitImages(pieces);
  };

  const downloadImages = () => {
    splitImages.forEach((dataUrl, index) => {
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `grid-piece-${index + 1}.jpg`;
      link.click();
    });
  };

  const config = gridConfigs[selectedGrid];
  const lineClass = bgColor === "white" ? "bg-black/50" : "bg-white/50";

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="text-center mb-8">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">
          Instagram Grid Maker
        </h1>
        <p className="text-base-content/70 max-w-2xl mx-auto text-lg">
          Split any image into Instagram posts. Create stunning grid effects.
        </p>
      </div>

      {/* Controls */}
      <div className="text-center space-y-4 mb-8">
        <div className="flex justify-center gap-2 flex-wrap">
          {Object.keys(gridConfigs).map((size) => (
            <Button
              key={size}
              variant={selectedGrid === size ? "default" : "outline"}
              onClick={() => setSelectedGrid(size as GridSize)}
              size="sm"
            >
              {size}
            </Button>
          ))}
        </div>

        <div className="flex justify-center items-center gap-3">
          <span className="text-sm text-base-content/70">Background:</span>
          <div className="flex gap-2">
            {Object.entries(backgroundColors).map(([color, hex]) => (
              <button
                key={color}
                onClick={() => setBgColor(color as BackgroundColor)}
                className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 ${
                  bgColor === color
                    ? "border-primary border-4 shadow-lg"
                    : "border-base-300 shadow-md"
                }`}
                style={{ backgroundColor: hex }}
                title={color.charAt(0).toUpperCase() + color.slice(1)}
              />
            ))}
          </div>
        </div>

        {image && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            Change Image
          </Button>
        )}
      </div>

      {/* Main Content */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Image Editor */}
        <div className="space-y-4">
          {image ? (
            <>
              <Card className="relative overflow-hidden h-[500px]">
                <div
                  ref={canvasContainerRef}
                  className="relative w-full h-full cursor-move select-none"
                  style={{ backgroundColor: backgroundColors[bgColor] }}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                >
                  {/* Grid overlay */}
                  <div className="absolute inset-0 pointer-events-none">
                    {/* Vertical lines */}
                    {Array.from({ length: config.cols - 1 }).map((_, i) => (
                      <div
                        key={`v-${i}`}
                        className={`absolute top-0 bottom-0 w-0.5 ${lineClass} border-dashed z-10`}
                        style={{ left: `${((i + 1) * 100) / config.cols}%` }}
                      />
                    ))}
                    {/* Horizontal lines */}
                    {Array.from({ length: config.rows - 1 }).map((_, i) => (
                      <div
                        key={`h-${i}`}
                        className={`absolute left-0 right-0 h-0.5 ${lineClass} border-dashed z-10`}
                        style={{ top: `${((i + 1) * 100) / config.rows}%` }}
                      />
                    ))}
                  </div>

                  {/* Image */}
                  <img
                    ref={imageRef}
                    src={image.src}
                    alt="Upload preview"
                    className="absolute pointer-events-none"
                    style={{
                      transform: `translate(${image.x}px, ${image.y}px) scale(${image.scale})`,
                      transformOrigin: "0 0",
                    }}
                    draggable={false}
                  />
                </div>
              </Card>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">
                    Scale: {Math.round(image.scale * 100)}%
                  </span>
                  <Button variant="outline" size="sm" onClick={resetPosition}>
                    Reset Position
                  </Button>
                </div>

                <Slider
                  value={[image.scale * 100]}
                  onValueChange={handleScaleChange}
                  min={10}
                  max={300}
                  step={1}
                  className="w-full"
                />

                <Button
                  onClick={splitImageIntoGrid}
                  className="w-full bg-green-500 hover:bg-green-600"
                >
                  Split into {selectedGrid} ({config.ratio})
                </Button>
              </div>
            </>
          ) : (
            <Card className="border-2 border-dashed border-base-300 hover:border-primary transition-colors">
              <div className="card-body items-center text-center py-16">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-16 text-base-300 mb-4"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" x2="12" y1="3" y2="15"></line>
                </svg>
                <h3 className="text-xl font-semibold mb-2">Upload Image</h3>
                <p className="text-base-content/70 mb-6">
                  Choose an image to split into {selectedGrid} grid (
                  {config.ratio})
                </p>
                <p className="text-xs text-base-content/50 mb-4">
                  Maximum file size: 4MB
                </p>
                <Button onClick={() => fileInputRef.current?.click()}>
                  Choose File
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>
            </Card>
          )}
        </div>

        {/* Preview Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Preview</h3>
          </div>

          {splitImages.length > 0 ? (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-lg shadow-sm border mx-auto w-fit">
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${config.cols}, 1fr)`,
                  }}
                >
                  {splitImages.map((src, index) => (
                    <div
                      key={index}
                      className="relative bg-gray-100 border border-gray-200 rounded-sm"
                      style={{ width: "85px", height: "106px" }}
                    >
                      <Image
                        src={src}
                        alt={`Grid piece ${index + 1}`}
                        fill
                        className="object-cover rounded-sm"
                      />
                      <div className="absolute inset-0 border border-dashed border-gray-300 opacity-50 rounded-sm"></div>
                      <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground font-mono bg-white/80 opacity-0 hover:opacity-100 transition-opacity rounded">
                        {Math.floor(index / config.cols) + 1}-
                        {(index % config.cols) + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                onClick={downloadImages}
                className="w-full bg-green-500 hover:bg-green-600"
              >
                Download All Pieces
              </Button>
            </div>
          ) : (
            <Card className="bg-base-100 border">
              <div className="card-body p-6">
                <div className="text-center py-6">
                  <div className="flex justify-center items-center">
                    <div
                      className="grid gap-1 bg-white p-4 rounded-lg shadow-sm border mx-auto"
                      style={{
                        gridTemplateColumns: `repeat(${config.cols}, 1fr)`,
                        width: "fit-content",
                      }}
                    >
                      {Array.from({ length: config.cols * config.rows }).map(
                        (_, index) => (
                          <div
                            key={index}
                            className="bg-gray-100 border border-gray-200 rounded-sm flex items-center justify-center relative"
                            style={{ width: "85px", height: "106px" }}
                          >
                            <div className="absolute inset-0 border border-dashed border-gray-300 opacity-50 rounded-sm"></div>
                            <span className="text-xs text-muted-foreground font-mono bg-white px-1 rounded">
                              {Math.floor(index / config.cols) + 1}-
                              {(index % config.cols) + 1}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-base-content/70">
                    Upload an image to see grid preview
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
