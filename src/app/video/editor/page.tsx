"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Upload,
  Search,
  Grid3X3,
  List,
  SlidersHorizontal,
  X,
  File,
  Video,
  Music,
  Image,
  AlertCircle,
  CheckCircle,
  Loader2,
  GripVertical,
  Type as TypeIcon,
  Smile,
  Sparkles,
  Shuffle,
  FileText,
  Filter as FilterIcon,
} from "lucide-react";

interface MediaFile {
  id: string;
  name: string;
  type: "video" | "audio" | "image";
  size: number;
  url: string;
  thumbnail?: string;
  duration?: number;
  uploadProgress?: number;
  status: "uploading" | "success" | "error";
}

interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface TimelineLayer {
  id: string;
  name: string;
  type: "video" | "audio" | "image";
  mediaFile: MediaFile;
  startTime: number;
  duration: number;
  trackIndex: number; // Individual track for each layer
  selected: boolean;
}

export default function VideoEditorPage() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(300); // 5 minutes in seconds

  // Media management state
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Panel sizing
  const [leftPanelWidth, setLeftPanelWidth] = useState(320); // 80 * 4 = 320px
  const [rightPanelWidth, setRightPanelWidth] = useState(320);
  const [timelineHeight, setTimelineHeight] = useState(33); // Percentage of screen height

  // Timeline and drag/drop state
  const [timelineLayers, setTimelineLayers] = useState<TimelineLayer[]>([]);
  const [draggedMedia, setDraggedMedia] = useState<MediaFile | null>(null);
  const [draggedLayer, setDraggedLayer] = useState<TimelineLayer | null>(null);
  const [dragOverTrack, setDragOverTrack] = useState<number | null>(null);
  const [selectedLayer, setSelectedLayer] = useState<TimelineLayer | null>(
    null
  );
  const [zoom, setZoom] = useState(1);

  // Video/audio refs for playback control
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);

  // Ref for timeline container to enable auto-scroll
  const timelineContainerRef = useRef<HTMLDivElement>(null);

  // ==============================
  // Left panel tool tabs state
  // ==============================

  type ToolTab =
    | "assets"
    | "text"
    | "stickers"
    | "effects"
    | "transitions"
    | "captions"
    | "filters";

  const [selectedToolTab, setSelectedToolTab] = useState<ToolTab>("assets");

  const toolTabs: {
    key: ToolTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: "assets", label: "Assets", Icon: File },
    { key: "text", label: "Text", Icon: TypeIcon },
    { key: "stickers", label: "Stickers", Icon: Smile },
    { key: "effects", label: "Effects", Icon: Sparkles },
    { key: "transitions", label: "Transitions", Icon: Shuffle },
    { key: "captions", label: "Captions", Icon: FileText },
    { key: "filters", label: "Filters", Icon: FilterIcon },
  ];

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Playback control functions
  const togglePlayback = useCallback(() => {
    if (selectedMedia) {
      if (selectedMedia.type === "video" && previewVideoRef.current) {
        if (isPlaying) {
          previewVideoRef.current.pause();
        } else {
          previewVideoRef.current.play();
        }
      } else if (selectedMedia.type === "audio" && previewAudioRef.current) {
        if (isPlaying) {
          previewAudioRef.current.pause();
        } else {
          previewAudioRef.current.play();
        }
      }
    }
    setIsPlaying(!isPlaying);
  }, [isPlaying, selectedMedia]);

  const handleTimelinePlayback = useCallback(() => {
    // This will control timeline playback in the future
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  // Toast utilities
  const addToast = useCallback(
    (message: string, type: "success" | "error" | "info") => {
      const id = Math.random().toString(36).substr(2, 9);
      const newToast = { id, message, type };
      setToasts((prev) => [...prev, newToast]);

      // Auto remove after 3 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Get file accept string based on selected category
  const getFileAcceptString = () => {
    switch (selectedCategory) {
      case "Videos":
        return "video/*";
      case "Images":
        return "image/*";
      case "Audio":
        return "audio/*";
      default:
        return "video/*,audio/*,image/*";
    }
  };

  // File upload utilities
  const getMediaType = (file: File): "video" | "audio" | "image" | null => {
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    if (file.type.startsWith("image/")) return "image";
    return null;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const createThumbnail = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(file);
      } else if (file.type.startsWith("video/")) {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.currentTime = 1;
        video.onloadeddata = () => {
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(video, 0, 0);
          resolve(canvas.toDataURL());
        };
        video.src = URL.createObjectURL(file);
      } else {
        // Default thumbnail for audio files
        resolve("");
      }
    });
  };

  const handleFileUpload = useCallback(
    async (files: FileList) => {
      const validFiles = Array.from(files).filter((file) => {
        const type = getMediaType(file);
        const sizeValid = file.size <= 100 * 1024 * 1024; // 100MB limit

        // If a specific category is selected, only allow that type
        if (selectedCategory !== "All") {
          let categoryType: string;
          switch (selectedCategory) {
            case "Videos":
              categoryType = "video";
              break;
            case "Images":
              categoryType = "image";
              break;
            case "Audio":
              categoryType = "audio";
              break;
            default:
              categoryType = "";
          }
          return type === categoryType && sizeValid;
        }

        return type !== null && sizeValid;
      });

      if (validFiles.length === 0) {
        addToast("No valid files to upload", "error");
        return;
      }

      for (const file of validFiles) {
        const mediaType = getMediaType(file)!;
        const id = Math.random().toString(36).substr(2, 9);
        const url = URL.createObjectURL(file);

        // Add file with uploading status
        const newFile: MediaFile = {
          id,
          name: file.name,
          type: mediaType,
          size: file.size,
          url,
          status: "uploading",
          uploadProgress: 0,
        };

        setMediaFiles((prev) => [...prev, newFile]);

        try {
          // Simulate upload progress
          for (let progress = 0; progress <= 100; progress += 10) {
            await new Promise((resolve) => setTimeout(resolve, 100));
            setMediaFiles((prev) =>
              prev.map((f) =>
                f.id === id ? { ...f, uploadProgress: progress } : f
              )
            );
          }

          // Create thumbnail
          const thumbnail = await createThumbnail(file);

          // Mark as success
          setMediaFiles((prev) =>
            prev.map((f) =>
              f.id === id
                ? {
                    ...f,
                    status: "success",
                    thumbnail,
                    uploadProgress: 100,
                  }
                : f
            )
          );

          // Show success toast
          addToast(`${file.name} uploaded successfully!`, "success");
        } catch (error) {
          setMediaFiles((prev) =>
            prev.map((f) => (f.id === id ? { ...f, status: "error" } : f))
          );

          // Show error toast
          addToast(`Failed to upload ${file.name}`, "error");
        }
      }
    },
    [selectedCategory, addToast]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        handleFileUpload(files);
      }
    },
    [handleFileUpload]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const removeMediaFile = useCallback((id: string) => {
    setMediaFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file?.url) {
        URL.revokeObjectURL(file.url);
      }
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const filteredMedia = mediaFiles.filter((file) => {
    const matchesCategory =
      selectedCategory === "All" ||
      (selectedCategory === "Videos" && file.type === "video") ||
      (selectedCategory === "Images" && file.type === "image") ||
      (selectedCategory === "Audio" && file.type === "audio");

    const matchesSearch = file.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  const getMediaIcon = (type: "video" | "audio" | "image") => {
    switch (type) {
      case "video":
        return Video;
      case "audio":
        return Music;
      case "image":
        return Image;
      default:
        return File;
    }
  };

  // Timeline drag and drop handlers
  const handleMediaDragStart = useCallback(
    (e: React.DragEvent, media: MediaFile) => {
      setDraggedMedia(media);
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("text/plain", media.id);
    },
    []
  );

  const handleMediaDragEnd = useCallback(() => {
    setDraggedMedia(null);
    setDragOverTrack(null);
  }, []);

  const handleTrackDragOver = useCallback(
    (e: React.DragEvent, trackIndex: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDragOverTrack(trackIndex);
    },
    []
  );

  const handleTrackDragLeave = useCallback(() => {
    setDragOverTrack(null);
  }, []);

  const handleTrackDrop = useCallback(
    (e: React.DragEvent, trackIndex?: number) => {
      e.preventDefault();
      setDragOverTrack(null);

      if (!draggedMedia && !draggedLayer) return;

      // Calculate drop position based on mouse position
      const rect = e.currentTarget.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const timelineWidth = rect.width - 32; // Account for padding
      const dropTime = (relativeX / (timelineWidth * zoom)) * duration;

      if (draggedMedia) {
        // Find next available track index
        const usedTracks = timelineLayers.map((layer) => layer.trackIndex);
        const newTrackIndex = Math.max(0, ...usedTracks, -1) + 1;

        // Create new timeline layer
        const newLayer: TimelineLayer = {
          id: Math.random().toString(36).substr(2, 9),
          name: draggedMedia.name,
          type: draggedMedia.type,
          mediaFile: draggedMedia,
          startTime: Math.max(0, dropTime),
          duration: draggedMedia.type === "image" ? 5 : 10, // Default durations
          trackIndex: newTrackIndex,
          selected: false,
        };

        setTimelineLayers((prev) => [...prev, newLayer]);
        addToast(`Added ${draggedMedia.name} to timeline`, "success");
        setDraggedMedia(null);
      } else if (draggedLayer) {
        // Update existing layer position
        setTimelineLayers((prev) =>
          prev.map((layer) =>
            layer.id === draggedLayer.id
              ? { ...layer, startTime: Math.max(0, dropTime) }
              : layer
          )
        );
        setDraggedLayer(null);
      }
    },
    [draggedMedia, draggedLayer, duration, zoom, timelineLayers, addToast]
  );

  const removeTimelineLayer = useCallback((layerId: string) => {
    setTimelineLayers((prev) => prev.filter((layer) => layer.id !== layerId));
  }, []);

  // Clamp timelineHeight so preview is always at least 60vh
  const minTimelineHeight = 25; // vh
  const maxTimelineHeight = 40; // vh (so preview is at least 60vh)

  // Calculate preview panel padding based on timelineHeight
  const previewPadding = useMemo(() => {
    // Base padding 8px, add up to 16px as timeline grows
    return (
      8 +
      ((timelineHeight - minTimelineHeight) /
        (maxTimelineHeight - minTimelineHeight)) *
        32
    );
  }, [timelineHeight]);

  // Calculate preview panel vertical padding based on timelineHeight
  const previewVerticalPadding = useMemo(() => {
    // Base vertical padding 2px, add up to 12px as timeline grows
    return (
      2 +
      ((timelineHeight - minTimelineHeight) /
        (maxTimelineHeight - minTimelineHeight)) *
        32
    );
  }, [timelineHeight]);

  // ==============================
  // Playback ticker & auto-scroll
  // ==============================

  useEffect(() => {
    if (!isPlaying) return;

    let rafId: number;
    let lastTime: number | null = null;

    const step = (timestamp: number) => {
      if (lastTime === null) lastTime = timestamp;
      const delta = (timestamp - lastTime) / 1000; // seconds elapsed
      lastTime = timestamp;

      setCurrentTime((prev) => {
        const next = Math.min(prev + delta, duration);
        // Auto-scroll timeline so playhead stays visible
        if (timelineContainerRef.current) {
          const container = timelineContainerRef.current;
          const scrollableWidth = container.scrollWidth - container.clientWidth;
          if (scrollableWidth > 0) {
            container.scrollLeft = (next / duration) * scrollableWidth;
          }
        }

        // Stop playback when we reach the end
        if (next >= duration) {
          setIsPlaying(false);
        }
        return next;
      });

      if (isPlaying) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, duration]);

  // Ensure playhead position scrolls correctly when user scrubs manually
  useEffect(() => {
    if (timelineContainerRef.current) {
      const container = timelineContainerRef.current;
      const scrollableWidth = container.scrollWidth - container.clientWidth;
      if (scrollableWidth > 0) {
        container.scrollLeft = (currentTime / duration) * scrollableWidth;
      }
    }
  }, [currentTime, duration]);

  // ==============================
  // Spacebar play/pause shortcut
  // ==============================

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        // If a media clip is selected, control its playback; otherwise control timeline playback
        if (selectedMedia) {
          togglePlayback();
        } else {
          handleTimelinePlayback();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedMedia, togglePlayback, handleTimelinePlayback]);

  // ==============================
  // Scrubbing via playhead drag
  // ==============================

  const handleScrubMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();

      // Pause playback while scrubbing
      setIsPlaying(false);

      const container = timelineContainerRef.current;
      if (!container) return;

      const onMouseMove = (ev: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        const x = ev.clientX - rect.left + container.scrollLeft; // pixel position inside full timeline
        const ratio = x / container.scrollWidth;
        const newTime = Math.min(Math.max(ratio * duration, 0), duration);
        setCurrentTime(newTime);
      };

      const onMouseUp = () => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [duration]
  );

  // ==============================
  // Click-to-seek on timeline
  // ==============================

  const handleTimelineClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const container = timelineContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left + container.scrollLeft;
      const ratio = x / container.scrollWidth;
      const newTime = Math.min(Math.max(ratio * duration, 0), duration);
      setCurrentTime(newTime);
    },
    [duration]
  );

  return (
    <div className="h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-lg shadow-lg border backdrop-blur-sm transition-all transform translate-x-0 ${
              toast.type === "success"
                ? "bg-green-900/90 border-green-500 text-green-100"
                : toast.type === "error"
                  ? "bg-red-900/90 border-red-500 text-red-100"
                  : "bg-blue-900/90 border-blue-500 text-blue-100"
            }`}
          >
            <div className="flex items-center justify-between space-x-3">
              <div className="flex items-center space-x-2">
                {toast.type === "success" && (
                  <CheckCircle className="h-4 w-4" />
                )}
                {toast.type === "error" && <AlertCircle className="h-4 w-4" />}
                {toast.type === "info" && <AlertCircle className="h-4 w-4" />}
                <span className="text-sm font-medium">{toast.message}</span>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="text-current hover:opacity-70 transition-opacity"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      {/* Top Toolbar */}
      <div className="h-16 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between px-4">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold text-white">Video Editor</h1>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-neutral-400">Timeline:</span>
            <span className="text-sm text-blue-400 font-medium">
              {formatTime(currentTime)}
            </span>
            <span className="text-sm text-neutral-400">/</span>
            <span className="text-sm text-neutral-400">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button className="px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium transition-colors">
            Export
          </button>
          <button className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-lg text-sm font-medium transition-colors">
            Share
          </button>
        </div>
      </div>

      {/* Main Editor + Timeline Layout */}
      <div className="flex flex-col flex-1 min-h-0 w-full overflow-hidden">
        {/* Main Editor Layout */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Sidebar - Media Library */}
          <div
            className="bg-neutral-900 border-r border-neutral-800 flex flex-col relative"
            style={{
              width: `${leftPanelWidth}px`,
              minWidth: "280px",
              maxWidth: "480px",
            }}
          >
            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={getFileAcceptString()}
              onChange={(e) =>
                e.target.files && handleFileUpload(e.target.files)
              }
              className="hidden"
            />

            {/* Assets / Tools Header */}
            <div className="p-4 border-b border-neutral-800">
              {/* Tool Tabs */}
              <div className="flex items-center gap-1 mb-3 overflow-x-auto">
                {toolTabs.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    title={label}
                    onClick={() => setSelectedToolTab(key)}
                    className={`p-2 rounded-lg transition-colors flex-shrink-0 ${
                      selectedToolTab === key
                        ? "bg-blue-500 text-white"
                        : "bg-neutral-800 hover:bg-neutral-700 text-neutral-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                  {toolTabs.find((t) => t.key === selectedToolTab)?.label}
                </h2>
                {selectedToolTab === "assets" && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 bg-blue-500 hover:bg-blue-600 rounded-lg transition-colors"
                    title="Import"
                  >
                    <Upload className="h-4 w-4" />
                  </button>
                )}
              </div>

              {selectedToolTab === "assets" && (
                <div className="relative mt-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-3 py-1.5 bg-neutral-800 border border-neutral-700 rounded-lg text-xs text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>

            {selectedToolTab === "assets" && (
              <div className="px-4 border-b border-neutral-800 flex flex-col justify-center min-h-[38px]">
                <div className="flex flex-row gap-1 items-center justify-center">
                  {["All", "Videos", "Images", "Audio"].map((category) => (
                    <button
                      key={category}
                      onClick={() => setSelectedCategory(category)}
                      className={`relative px-1 py-0.5 text-xs font-medium rounded-t-lg transition-colors focus:outline-none
                        ${
                          selectedCategory === category
                            ? "text-blue-400 bg-neutral-900"
                            : "text-neutral-300 hover:text-white hover:bg-neutral-800"
                        }
                      `}
                      style={{ minWidth: 48 }}
                    >
                      {category}
                      {selectedCategory === category && (
                        <span className="absolute left-1 right-1 -bottom-1 h-0.5 rounded bg-gradient-to-r from-blue-500 to-blue-400" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Content Area per tab */}
            <div className="flex-1 p-4 overflow-y-auto min-h-0">
              {selectedToolTab === "assets" ? (
                filteredMedia.length === 0 ? (
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    className={`h-full border-2 border-dashed rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isDragOver
                        ? "border-blue-500 bg-blue-500/10"
                        : "border-neutral-700 hover:border-neutral-600"
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-12 w-12 text-neutral-500 mb-4" />
                    <p className="text-neutral-400 text-center mb-2">
                      Drag & drop assets here
                    </p>
                    <p className="text-neutral-500 text-sm text-center">
                      or click to browse
                    </p>
                    <p className="text-neutral-600 text-xs text-center mt-2">
                      Supports: MP4, MOV, MP3, WAV, JPG, PNG (max 100MB)
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {filteredMedia.map((file) => {
                      const IconComponent = getMediaIcon(file.type);

                      return (
                        <div
                          key={file.id}
                          draggable={file.status === "success"}
                          onClick={() => setSelectedMedia(file)}
                          onDragStart={(e) => handleMediaDragStart(e, file)}
                          onDragEnd={handleMediaDragEnd}
                          className={`relative group aspect-video bg-neutral-800 border rounded-lg overflow-hidden transition-all cursor-pointer ${
                            selectedMedia?.id === file.id
                              ? "border-blue-500 ring-2 ring-blue-500/30"
                              : "border-neutral-700 hover:border-blue-500"
                          } ${
                            draggedMedia?.id === file.id
                              ? "opacity-50 scale-95"
                              : ""
                          } ${file.status === "success" ? "hover:scale-[1.02]" : ""}`}
                        >
                          {/* Media Preview */}
                          {file.thumbnail ? (
                            <img
                              src={file.thumbnail}
                              alt={file.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <IconComponent className="h-8 w-8 text-neutral-500" />
                            </div>
                          )}

                          {/* Upload Progress Overlay */}
                          {file.status === "uploading" && (
                            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center">
                              <Loader2 className="h-6 w-6 text-blue-400 animate-spin mb-2" />
                              <div className="w-3/4 bg-neutral-700 rounded-full h-1">
                                <div
                                  className="bg-blue-400 h-1 rounded-full transition-all"
                                  style={{
                                    width: `${file.uploadProgress || 0}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs text-neutral-400 mt-1">
                                {file.uploadProgress || 0}%
                              </span>
                            </div>
                          )}

                          {/* Status Icons */}
                          {file.status === "success" && (
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <CheckCircle className="h-4 w-4 text-green-400" />
                            </div>
                          )}

                          {file.status === "error" && (
                            <div className="absolute top-2 right-2">
                              <AlertCircle className="h-4 w-4 text-red-400" />
                            </div>
                          )}

                          {/* Remove Button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeMediaFile(file.id);
                            }}
                            className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 p-1 bg-black/80 rounded-full hover:bg-red-500 transition-all"
                          >
                            <X className="h-3 w-3" />
                          </button>

                          {/* File Info Overlay */}
                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                            <p className="text-xs text-white truncate font-medium">
                              {file.name}
                            </p>
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-neutral-400">
                                {formatFileSize(file.size)}
                              </p>
                              {file.status === "success" && (
                                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <GripVertical className="h-3 w-3 text-blue-400" />
                                  <span className="text-xs text-blue-400">
                                    Drag
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add more tile */}
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className={`relative group aspect-video bg-neutral-800 border-2 border-dashed rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer hover:border-blue-500 hover:bg-blue-500/5 ${isDragOver ? "border-blue-500 bg-blue-500/10" : "border-neutral-700"}`}
                    >
                      <Upload className="h-6 w-6 text-neutral-500 group-hover:text-blue-400 transition-colors" />
                      <span className="mt-1 text-xs text-neutral-400 group-hover:text-blue-400">
                        Add more
                      </span>
                    </div>
                  </div>
                )
              ) : (
                <div className="h-full flex items-center justify-center text-neutral-500 text-sm">
                  {toolTabs.find((t) => t.key === selectedToolTab)?.label}
                </div>
              )}
            </div>

            {/* Left Panel Resize Handle */}
            <div
              className="absolute top-0 right-0 bottom-0 w-1 bg-transparent hover:bg-blue-500 cursor-col-resize transition-colors group z-10"
              onMouseDown={(e) => {
                e.preventDefault();
                const startX = e.clientX;
                const startWidth = leftPanelWidth;

                const handleMouseMove = (e: MouseEvent) => {
                  const newWidth = Math.min(
                    Math.max(startWidth + (e.clientX - startX), 240),
                    480
                  );
                  setLeftPanelWidth(newWidth);
                };

                const handleMouseUp = () => {
                  document.removeEventListener("mousemove", handleMouseMove);
                  document.removeEventListener("mouseup", handleMouseUp);
                };

                document.addEventListener("mousemove", handleMouseMove);
                document.addEventListener("mouseup", handleMouseUp);
              }}
            >
              <div className="absolute inset-y-0 -left-1 -right-1 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-800 group-hover:bg-blue-500 rounded">
                <GripVertical className="h-4 w-4 text-neutral-400 group-hover:text-white" />
              </div>
            </div>
          </div>

          {/* Center Content Area */}
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Preview Pane */}
            <div
              className="flex-1 min-h-0 bg-black flex items-center justify-center"
              style={{
                paddingTop: previewVerticalPadding,
                paddingBottom: previewVerticalPadding,
                paddingLeft: previewPadding,
                paddingRight: previewPadding,
              }}
            >
              <div className="relative w-full max-w-3xl aspect-video bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                {/* Video Preview Area */}
                <div className="w-full h-full flex items-center justify-center">
                  {selectedMedia ? (
                    <>
                      {selectedMedia.type === "image" &&
                        selectedMedia.thumbnail && (
                          <img
                            src={selectedMedia.thumbnail}
                            alt={selectedMedia.name}
                            className="max-w-full max-h-full object-contain"
                          />
                        )}
                      {selectedMedia.type === "video" && (
                        <video
                          ref={previewVideoRef}
                          src={selectedMedia.url}
                          className="max-w-full max-h-full object-contain"
                          controls
                          poster={selectedMedia.thumbnail}
                          preload="metadata"
                          onLoadStart={() => console.log("Video loading...")}
                          onError={(e) => console.error("Video error:", e)}
                          onPlay={() => setIsPlaying(true)}
                          onPause={() => setIsPlaying(false)}
                        />
                      )}
                      {selectedMedia.type === "audio" && (
                        <div className="text-center">
                          <Music className="h-16 w-16 text-blue-400 mx-auto mb-4" />
                          <audio
                            ref={previewAudioRef}
                            src={selectedMedia.url}
                            controls
                            className="mb-4"
                            onPlay={() => setIsPlaying(true)}
                            onPause={() => setIsPlaying(false)}
                          />
                          <p className="text-white text-lg font-medium">
                            {selectedMedia.name}
                          </p>
                          <p className="text-neutral-400 text-sm mt-2">
                            Audio file preview
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center">
                      <div className="w-16 h-16 bg-neutral-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        {isPlaying ? (
                          <Pause className="h-8 w-8 text-blue-400" />
                        ) : (
                          <Play className="h-8 w-8 text-blue-400" />
                        )}
                      </div>
                      <p className="text-neutral-400 text-lg">Preview Area</p>
                      <p className="text-neutral-500 text-sm mt-2">
                        Select media to preview or import to start editing
                      </p>
                    </div>
                  )}
                </div>

                {/* Video Controls Overlay */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center space-x-4 bg-black/80 backdrop-blur-sm rounded-full px-6 py-3">
                  <button className="p-2 hover:bg-neutral-700 rounded-full transition-colors">
                    <SkipBack className="h-5 w-5" />
                  </button>
                  <button
                    onClick={togglePlayback}
                    className="p-3 bg-blue-500 hover:bg-blue-600 rounded-full transition-colors"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6" />
                    ) : (
                      <Play className="h-6 w-6" />
                    )}
                  </button>
                  <button className="p-2 hover:bg-neutral-700 rounded-full transition-colors">
                    <SkipForward className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel Resize Handle */}
          <div
            className="w-1 bg-neutral-800 hover:bg-blue-500 cursor-col-resize transition-colors relative group"
            onMouseDown={(e) => {
              const startX = e.clientX;
              const startWidth = rightPanelWidth;

              const handleMouseMove = (e: MouseEvent) => {
                const newWidth = Math.min(
                  Math.max(startWidth - (e.clientX - startX), 240),
                  480
                );
                setRightPanelWidth(newWidth);
              };

              const handleMouseUp = () => {
                document.removeEventListener("mousemove", handleMouseMove);
                document.removeEventListener("mouseup", handleMouseUp);
              };

              document.addEventListener("mousemove", handleMouseMove);
              document.addEventListener("mouseup", handleMouseUp);
            }}
          >
            <div className="absolute inset-y-0 -left-1 -right-1 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <GripVertical className="h-4 w-4 text-neutral-400" />
            </div>
          </div>

          {/* Right Sidebar - Properties Panel */}
          <div
            className="bg-neutral-900 border-l border-neutral-800 flex flex-col overflow-hidden"
            style={{
              width: `${rightPanelWidth}px`,
              minWidth: "240px",
              maxWidth: "480px",
            }}
          >
            <div className="flex-1 overflow-y-auto min-h-0">
              <div className="p-4 border-b border-neutral-800">
                <h2 className="text-lg font-semibold text-white mb-4">
                  Properties
                </h2>

                {/* Transform Section */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Transform
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          Scale
                        </label>
                        <input
                          type="number"
                          defaultValue="100"
                          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          Rotation
                        </label>
                        <input
                          type="number"
                          defaultValue="0"
                          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Position
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          X
                        </label>
                        <input
                          type="number"
                          defaultValue="0"
                          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          Y
                        </label>
                        <input
                          type="number"
                          defaultValue="0"
                          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Blend Mode
                    </label>
                    <select className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option>Normal</option>
                      <option>Multiply</option>
                      <option>Screen</option>
                      <option>Overlay</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Opacity
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      defaultValue="100"
                      className="w-full accent-blue-500"
                    />
                    <div className="text-xs text-neutral-400 mt-1">100%</div>
                  </div>
                </div>
              </div>

              {/* Effects Section */}
              <div className="p-4 border-b border-neutral-800">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Effects
                </h3>
                <button className="w-full p-3 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg text-sm text-neutral-300 transition-colors flex items-center justify-center space-x-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Add Effect</span>
                </button>
              </div>

              {/* Quality Section */}
              <div className="p-4">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Export Quality
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">
                      Resolution
                    </label>
                    <select className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option>1920x1080 (Full HD)</option>
                      <option>1280x720 (HD)</option>
                      <option>3840x2160 (4K)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">
                      Frame Rate
                    </label>
                    <select className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option>30 FPS</option>
                      <option>60 FPS</option>
                      <option>24 FPS</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Timeline Section */}
        <div
          className="bg-neutral-900 border-t border-neutral-800"
          style={{
            height: `${timelineHeight}vh`,
            minHeight: "25vh",
            maxHeight: "50vh",
          }}
        >
          {/* Timeline Resize Handle */}
          <div
            className="h-1 bg-neutral-800 hover:bg-blue-500 cursor-row-resize transition-colors relative group"
            onMouseDown={(e) => {
              e.preventDefault();
              const startY = e.clientY;
              const startHeight = timelineHeight;

              const handleMouseMove = (e: MouseEvent) => {
                const deltaY = e.clientY - startY;
                const deltaVh = (deltaY / window.innerHeight) * 100;
                let newHeight = Math.min(
                  Math.max(startHeight - deltaVh, minTimelineHeight),
                  maxTimelineHeight
                );
                setTimelineHeight(newHeight);
              };

              const handleMouseUp = () => {
                document.removeEventListener("mousemove", handleMouseMove);
                document.removeEventListener("mouseup", handleMouseUp);
              };

              document.addEventListener("mousemove", handleMouseMove);
              document.addEventListener("mouseup", handleMouseUp);
            }}
          >
            <div className="absolute inset-x-0 -top-1 -bottom-1 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <GripVertical className="h-4 w-4 text-neutral-400 rotate-90" />
            </div>
          </div>

          <div className="h-full flex flex-col p-4">
            {/* Timeline Header with Transport Controls */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-4">
                <h3 className="text-lg font-semibold text-white">Timeline</h3>

                {/* Transport Controls */}
                <div className="flex items-center space-x-2 bg-neutral-800 rounded-lg p-2">
                  <button
                    onClick={() => setCurrentTime(0)}
                    className="p-2 hover:bg-neutral-700 rounded transition-colors"
                    title="Go to start"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    onClick={handleTimelinePlayback}
                    className="p-2 bg-blue-500 hover:bg-blue-600 rounded transition-colors"
                    title="Play/Pause"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => setCurrentTime(duration)}
                    className="p-2 hover:bg-neutral-700 rounded transition-colors"
                    title="Go to end"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>

                  <div className="w-px h-6 bg-neutral-700 mx-2" />

                  <span className="text-sm text-neutral-400">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-sm text-neutral-400">Zoom:</span>
                <input
                  type="range"
                  min="0.1"
                  max="5"
                  step="0.1"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-24 accent-blue-500"
                />
                <span className="text-xs text-neutral-400 w-8">
                  {zoom.toFixed(1)}x
                </span>

                <div className="w-px h-6 bg-neutral-700 mx-2" />

                <button className="p-2 bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors">
                  <Grid3X3 className="h-4 w-4" />
                </button>
                <button className="p-2 bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors">
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Timeline Content */}
            <div className="flex-1 overflow-y-auto">
              {/* Sticky header for background only */}
              <div className="sticky top-0 z-20 h-8 bg-neutral-800 border border-neutral-700 rounded-t-lg px-4 mb-2" />

              {/* Individual Layers Timeline (scrollable) */}
              <div
                ref={timelineContainerRef}
                className="relative space-y-1 overflow-x-auto scrollbar-thin scrollbar-thumb-blue-700 scrollbar-track-neutral-900"
                style={{
                  width: "100%",
                  boxShadow: "inset 0 -8px 16px -8px rgba(0,0,0,0.3)",
                }}
                onClick={handleTimelineClick}
                onDrop={(e) => handleTrackDrop(e)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                }}
                onDragLeave={handleTrackDragLeave}
              >
                <div
                  style={{ minWidth: `${zoom * 100}%`, position: "relative" }}
                >
                  {/* Time Ruler (now scrollable) */}
                  <div className="relative w-full h-8 mb-1">
                    {/* Major Timestamps (dynamic) */}
                    <div className="absolute inset-0 flex text-xs text-neutral-400 h-8">
                      {(() => {
                        // Dynamic interval: try to keep 80-120px between marks
                        const pxPerSec = (zoom * 1000) / duration;
                        let interval = 1;
                        const intervals = [
                          1, 2, 5, 10, 15, 30, 60, 120, 300, 600,
                        ];
                        for (let i = 0; i < intervals.length; i++) {
                          if (intervals[i] * pxPerSec >= 80) {
                            interval = intervals[i];
                            break;
                          }
                        }
                        const marks = [];
                        for (let t = 0; t <= duration; t += interval) {
                          const left = (t / duration) * 100;
                          marks.push(
                            <div
                              key={t}
                              className="flex-shrink-0 flex flex-col items-center"
                              style={{
                                position: "absolute",
                                left: `calc(${left}% - 1px)`,
                              }}
                            >
                              <span>{formatTime(t)}</span>
                            </div>
                          );
                        }
                        return marks;
                      })()}
                    </div>
                    {/* Micro Graduations */}
                    <div className="absolute inset-0 flex h-8 z-10 pointer-events-none">
                      {(() => {
                        // Micro graduations: more ticks as zoom increases
                        const graduationsPerMinute = Math.max(
                          4,
                          Math.floor(zoom * 10)
                        );
                        const totalMinutes = Math.ceil(duration / 60);
                        const ticks = [];
                        for (let min = 0; min <= totalMinutes; min++) {
                          for (let g = 0; g < graduationsPerMinute; g++) {
                            if (min === totalMinutes && g > 0) continue;
                            const left =
                              ((min + g / graduationsPerMinute) /
                                totalMinutes) *
                              100;
                            ticks.push(
                              <div
                                key={`tick-${min}-${g}`}
                                className="absolute"
                                style={{ left: `calc(${left}% - 0.5px)` }}
                              >
                                <div
                                  className={
                                    g === 0
                                      ? "w-0.5 h-4 bg-blue-400"
                                      : "w-0.5 h-2 bg-neutral-500"
                                  }
                                  style={{ marginTop: g === 0 ? 0 : 8 }}
                                />
                              </div>
                            );
                          }
                        }
                        return ticks;
                      })()}
                    </div>
                  </div>
                  {/* Playhead (draggable) */}
                  <div
                    onMouseDown={handleScrubMouseDown}
                    className="absolute top-0 bottom-0 -ml-2 w-4 cursor-ew-resize group z-40"
                    style={{ left: `${(currentTime / duration) * 100}%` }}
                  >
                    <div className="w-0.5 bg-blue-400 h-full mx-auto" />
                    {/* Handle shown on hover */}
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-4 h-2 bg-blue-400 rounded opacity-0 group-hover:opacity-100" />
                  </div>
                  {/* Tracks */}
                  {timelineLayers.length === 0 ? (
                    <div className="h-32 bg-neutral-800 border border-neutral-700 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <div className="text-neutral-500 mb-2">
                          No media in timeline
                        </div>
                        <div className="text-sm text-neutral-600">
                          Drag media files from the library to create layers
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Group layers by trackIndex and render each track
                    Array.from(
                      new Set(timelineLayers.map((layer) => layer.trackIndex))
                    ).map((trackIndex) => {
                      const trackLayers = timelineLayers.filter(
                        (layer) => layer.trackIndex === trackIndex
                      );

                      return (
                        <div
                          key={trackIndex}
                          className="relative h-16 bg-neutral-800 border border-neutral-700 rounded-lg p-2 transition-all hover:border-neutral-600"
                          style={{ width: "100%" }}
                        >
                          {/* Track Label */}
                          <div className="absolute left-2 top-1 z-10">
                            <span className="text-xs font-medium text-neutral-300">
                              Track {trackIndex + 1}
                            </span>
                          </div>

                          {/* Track Timeline */}
                          <div
                            className="h-full w-full relative mt-4"
                            style={{ width: "100%" }}
                          >
                            {trackLayers.map((layer) => {
                              const leftPercent =
                                (layer.startTime / duration) * 100;
                              const widthPercent =
                                (layer.duration / duration) * 100;
                              const LayerIcon = getMediaIcon(layer.type);
                              const layerColor =
                                layer.type === "video"
                                  ? "blue"
                                  : layer.type === "audio"
                                    ? "green"
                                    : "purple";

                              return (
                                <div
                                  key={layer.id}
                                  draggable
                                  onDragStart={(e) => setDraggedLayer(layer)}
                                  onDragEnd={() => setDraggedLayer(null)}
                                  onClick={() => setSelectedLayer(layer)}
                                  className={`absolute top-0 bottom-0 bg-${layerColor}-500/80 border border-${layerColor}-400 rounded px-2 flex items-center space-x-2 group hover:bg-${layerColor}-500 cursor-pointer transition-all ${
                                    selectedLayer?.id === layer.id
                                      ? `ring-2 ring-${layerColor}-400`
                                      : ""
                                  } ${draggedLayer?.id === layer.id ? "opacity-50 scale-95" : ""}`}
                                  style={{
                                    left: `${leftPercent}%`,
                                    width: `${Math.max(widthPercent, 8)}%`,
                                    minWidth: "80px",
                                  }}
                                  title={`${layer.name} (${formatTime(layer.startTime)} - ${formatTime(layer.startTime + layer.duration)})`}
                                >
                                  <LayerIcon className="h-3 w-3 text-white flex-shrink-0" />
                                  <span className="text-xs text-white truncate font-medium flex-1">
                                    {layer.name}
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeTimelineLayer(layer.id);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-red-500 rounded transition-all"
                                  >
                                    <X className="h-3 w-3 text-white" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                  {/* Drag Over Indicator */}
                  {draggedMedia && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-blue-500/5 border-2 border-dashed border-blue-500/30 rounded z-10">
                      <div className="bg-blue-500/90 px-4 py-2 rounded-lg">
                        <span className="text-white text-sm font-medium">
                          Drop {draggedMedia.name} to create new layer
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
