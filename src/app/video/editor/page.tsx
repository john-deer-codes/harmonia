"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
// @ts-ignore – remotion player types may not be present in Next.js project yet
import { Player, PlayerRef } from "@remotion/player";
import ColorPicker from "react-best-gradient-color-picker";
import { TimelineComposition } from "../../../components/editor/TimelineComposition";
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
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Mic,
  ArrowUp,
  ArrowDown,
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
  type: "video" | "audio" | "image" | "text";
  mediaFile?: MediaFile;
  text?: string;
  startTime: number;
  duration: number;
  trackIndex: number; // Individual track for each layer
  selected: boolean;
  locked?: boolean;
  hidden?: boolean; // visibility toggle
  muted?: boolean; // for audio
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number; // uniform scale (1 = 100%)
  rotation?: number; // degrees
  fontSize?: number; // px
  color?: string; // CSS color string
  fontFamily?: string;
  textCase?: "none" | "uppercase" | "lowercase" | "sentence";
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
  // Dragging timeline layer horizontally
  const [layerDrag, setLayerDrag] = useState<{
    id: string;
    startClientX: number;
    originalStart: number;
  } | null>(null);
  const [resizingLayer, setResizingLayer] = useState<{
    id: string;
    side: "start" | "end";
    startClientX: number;
    originalStart: number;
    originalDuration: number;
  } | null>(null);
  const [dragOverTrack, setDragOverTrack] = useState<number | null>(null);
  const [selectedLayer, setSelectedLayer] = useState<TimelineLayer | null>(
    null
  );
  const [zoom, setZoom] = useState(1);
  const [showSnapIndicator, setShowSnapIndicator] = useState(false);
  const [snapIndicatorTime, setSnapIndicatorTime] = useState(0);
  const [fps, setFps] = useState(30); // Make fps a state variable
  const [showZoomIndicator, setShowZoomIndicator] = useState(false);
  const zoomIndicatorTimeoutRef = useRef<number | null>(null);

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
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        playerRef.current?.play?.();
      } else {
        playerRef.current?.pause?.();
      }
      return next;
    });
  }, []);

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

  const createThumbnailAndDuration = async (
    file: File
  ): Promise<{ thumbnail: string; duration: number | undefined }> => {
    return new Promise((resolve) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (e) =>
          resolve({
            thumbnail: e.target?.result as string,
            duration: undefined,
          });
        reader.readAsDataURL(file);
      } else if (file.type.startsWith("video/")) {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.preload = "metadata";
        video.currentTime = 0;
        video.onloadeddata = () => {
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(video, 0, 0);
          resolve({ thumbnail: canvas.toDataURL(), duration: video.duration });
        };
        video.src = URL.createObjectURL(file);
      } else if (file.type.startsWith("audio/")) {
        const audio = document.createElement("audio");
        audio.preload = "metadata";
        audio.onloadedmetadata = () => {
          resolve({ thumbnail: "", duration: audio.duration });
        };
        audio.src = URL.createObjectURL(file);
      } else {
        resolve({ thumbnail: "", duration: undefined });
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

          // Create thumbnail and duration
          const { thumbnail, duration } =
            await createThumbnailAndDuration(file);

          // Mark as success
          setMediaFiles((prev) =>
            prev.map((f) =>
              f.id === id
                ? {
                    ...f,
                    status: "success",
                    thumbnail,
                    uploadProgress: 100,
                    duration,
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

  const getMediaIcon = (type: "video" | "audio" | "image" | "text") => {
    switch (type) {
      case "video":
        return Video;
      case "audio":
        return Music;
      case "image":
        return Image;
      case "text":
        return TypeIcon;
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

  // Deprecated HTML5 drag for layers – we now use custom drag for smoothness
  const handleTrackDragLeave = useCallback(() => {
    setDragOverTrack(null);
  }, []);

  // Custom layer drag effect
  useEffect(() => {
    if (!layerDrag) return;

    let rafId: number | null = null;

    const onMouseMove = (e: MouseEvent) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!timelineContainerRef.current) return;
        const SIDEBAR_W = 64;
        const rulerWidth = timelineContainerRef.current.scrollWidth - SIDEBAR_W;
        const pxPerSec = rulerWidth / duration;
        const deltaX = e.clientX - layerDrag.startClientX;
        const deltaSec = deltaX / pxPerSec;
        const newStart = Math.max(0, layerDrag.originalStart + deltaSec);

        setTimelineLayers((prev) =>
          prev.map((l) =>
            l.id === layerDrag.id ? { ...l, startTime: newStart } : l
          )
        );
      });
    };

    const onMouseUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setLayerDrag(null);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);

    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [layerDrag, duration]);

  // ==============================
  // Timeline utility functions
  // ==============================

  // Snap time to nearest frame for precise timeline positioning
  const snapToFrame = useCallback(
    (time: number): number => {
      const frameTime = 1 / fps; // Duration of one frame in seconds
      const frameNumber = Math.round(time / frameTime);
      const snapped = frameNumber * frameTime;

      // Show snap indicator if we're snapping to a different value
      if (
        Math.abs(time - snapped) < frameTime * 0.5 &&
        Math.abs(time - snapped) > 0.001
      ) {
        setSnapIndicatorTime(snapped);
        setShowSnapIndicator(true);

        // Hide indicator after a short delay
        setTimeout(() => setShowSnapIndicator(false), 300);
      }

      return snapped;
    },
    [fps]
  );

  const handleTrackDrop = useCallback(
    (e: React.DragEvent, trackIndex?: number) => {
      e.preventDefault();
      setDragOverTrack(null);

      if (!draggedMedia && !layerDrag) return;

      // Calculate drop position based on mouse position with high precision
      const rect = e.currentTarget.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const timelineWidth = rect.width - 32; // Account for padding
      const rawDropTime = (relativeX / (timelineWidth * zoom)) * duration;

      // Snap to nearest second for precise positioning
      const dropTime = snapToFrame(rawDropTime);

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
          duration:
            draggedMedia.duration ?? (draggedMedia.type === "image" ? 5 : 10),
          trackIndex: newTrackIndex,
          selected: false,
          x: 240,
          y: 160,
          width: 800,
          height: 400,
          scale: 1,
          rotation: 0,
        };

        setTimelineLayers((prev) => [...prev, newLayer]);
        addToast(`Added ${draggedMedia.name} to timeline`, "success");
        setDraggedMedia(null);
      } else if (layerDrag) {
        // Update existing layer position with snapping
        setTimelineLayers((prev) =>
          prev.map((layer) =>
            layer.id === layerDrag.id
              ? { ...layer, startTime: Math.max(0, dropTime) }
              : layer
          )
        );
        setLayerDrag(null);
      }
    },
    [
      draggedMedia,
      layerDrag,
      duration,
      zoom,
      timelineLayers,
      addToast,
      snapToFrame,
    ]
  );

  // Remove timeline layer function
  const removeTimelineLayer = useCallback((layerId: string) => {
    setTimelineLayers((prev) => prev.filter((layer) => layer.id !== layerId));
  }, []);

  // Move layer up/down in the stack with proper swapping
  const moveLayerUp = useCallback((layerId: string) => {
    setTimelineLayers((prev) => {
      const layer = prev.find((l) => l.id === layerId);
      if (!layer) return prev;

      // Get all unique track indices sorted in descending order (highest first)
      const sortedTrackIndices = Array.from(
        new Set(prev.map((l) => l.trackIndex))
      ).sort((a, b) => b - a);
      const currentIndex = sortedTrackIndices.indexOf(layer.trackIndex);

      // If already at the top, can't move up
      if (currentIndex === 0) return prev;

      // Get the trackIndex above this one
      const targetTrackIndex = sortedTrackIndices[currentIndex - 1];

      // Find the layer(s) at the target trackIndex and swap
      return prev.map((l) => {
        if (l.id === layerId) {
          return { ...l, trackIndex: targetTrackIndex };
        } else if (l.trackIndex === targetTrackIndex) {
          return { ...l, trackIndex: layer.trackIndex };
        }
        return l;
      });
    });
  }, []);

  const moveLayerDown = useCallback((layerId: string) => {
    setTimelineLayers((prev) => {
      const layer = prev.find((l) => l.id === layerId);
      if (!layer) return prev;

      // Get all unique track indices sorted in descending order (highest first)
      const sortedTrackIndices = Array.from(
        new Set(prev.map((l) => l.trackIndex))
      ).sort((a, b) => b - a);
      const currentIndex = sortedTrackIndices.indexOf(layer.trackIndex);

      // If already at the bottom, can't move down
      if (currentIndex === sortedTrackIndices.length - 1) return prev;

      // Get the trackIndex below this one
      const targetTrackIndex = sortedTrackIndices[currentIndex + 1];

      // Find the layer(s) at the target trackIndex and swap
      return prev.map((l) => {
        if (l.id === layerId) {
          return { ...l, trackIndex: targetTrackIndex };
        } else if (l.trackIndex === targetTrackIndex) {
          return { ...l, trackIndex: layer.trackIndex };
        }
        return l;
      });
    });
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
  // Sync currentTime with Player when playing
  // ==============================

  useEffect(() => {
    if (!isPlaying) return;

    let rafId: number;

    const update = () => {
      const frame = playerRef.current?.getCurrentFrame?.() ?? 0;
      const time = frame / fps;

      setCurrentTime((prev) => {
        if (Math.abs(prev - time) > 0.01) {
          // Update scroll position
          if (timelineContainerRef.current) {
            const container = timelineContainerRef.current;
            const scrollableWidth =
              container.scrollWidth - container.clientWidth;
            if (scrollableWidth > 0) {
              container.scrollLeft = (time / duration) * scrollableWidth;
            }
          }
        }
        return time;
      });

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);

    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, fps, duration]);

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

  // Utility function to show zoom level indicator briefly
  const showZoomIndicatorBriefly = useCallback(() => {
    setShowZoomIndicator(true);

    // Clear any existing timeout
    if (zoomIndicatorTimeoutRef.current) {
      clearTimeout(zoomIndicatorTimeoutRef.current);
    }

    // Hide after 1.5 seconds
    zoomIndicatorTimeoutRef.current = window.setTimeout(() => {
      setShowZoomIndicator(false);
    }, 1500);
  }, []);

  // ==============================
  // Keyboard shortcuts (spacebar, zoom)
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

      // Zoom shortcuts
      if (
        (e.key === "=" || e.key === "+") &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setZoom((prev) => Math.min(prev + 0.2, 10));
        showZoomIndicatorBriefly();
      }

      if (
        (e.key === "-" || e.key === "_") &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setZoom((prev) => Math.max(prev - 0.2, 0.1));
        showZoomIndicatorBriefly();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedMedia,
    togglePlayback,
    handleTimelinePlayback,
    showZoomIndicatorBriefly,
  ]);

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
        const rawTime = ratio * duration;

        // Snap to nearest second for precise scrubbing
        const snappedTime = snapToFrame(rawTime);
        const newTime = Math.min(Math.max(snappedTime, 0), duration);
        setCurrentTime(newTime);
      };

      const onMouseUp = () => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [duration, snapToFrame]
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
      const rawTime = ratio * duration;

      // Snap to nearest second for precise seeking
      const snappedTime = snapToFrame(rawTime);
      const newTime = Math.min(Math.max(snappedTime, 0), duration);
      setCurrentTime(newTime);
    },
    [duration, snapToFrame]
  );

  // ==============================
  // Mouse wheel zoom on timeline
  // ==============================

  const handleTimelineWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      // Only zoom if holding Ctrl/Cmd key
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const zoomDelta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom((prev) => Math.min(Math.max(prev + zoomDelta, 0.1), 10));
        showZoomIndicatorBriefly();

        // Show zoom level briefly
        const container = timelineContainerRef.current;
        if (container) {
          // Store current scroll position ratio
          const scrollRatio =
            container.scrollLeft /
            (container.scrollWidth - container.clientWidth);

          // After zoom change, restore relative scroll position
          setTimeout(() => {
            const newScrollableWidth =
              container.scrollWidth - container.clientWidth;
            if (newScrollableWidth > 0) {
              container.scrollLeft = scrollRatio * newScrollableWidth;
            }
          }, 0);
        }
      }
    },
    []
  );

  // Utility to create and add a simple text layer at the current playhead position
  const addTextLayer = useCallback(() => {
    const id = Math.random().toString(36).substr(2, 9);

    const usedTracks = timelineLayers.map((l) => l.trackIndex);
    const newTrackIndex = Math.max(0, ...usedTracks, -1) + 1;

    const newLayer: TimelineLayer = {
      id,
      name: "Text",
      type: "text",
      text: "New Text",
      startTime: currentTime,
      duration: 5,
      trackIndex: newTrackIndex,
      selected: false,
      x: 340,
      y: 260,
      width: 600,
      height: 200,
      scale: 1,
      rotation: 0,
      fontSize: 48,
      color: "rgba(255,255,255,1)",
      fontFamily: "Inter, sans-serif",
      textCase: "none",
    };

    setTimelineLayers((prev) => [...prev, newLayer]);
    addToast("Added text layer", "success");
  }, [timelineLayers, currentTime, addToast]);

  // Remotion Player related refs and constants
  const playerRef = useRef<PlayerRef>(null);

  // Keep Remotion Player in sync with currentTime
  useEffect(() => {
    if (playerRef.current) {
      playerRef.current.seekTo(Math.round(currentTime * fps));
    }
  }, [currentTime, fps]);

  // Recalculate overall timeline duration when layers change
  useEffect(() => {
    const max = timelineLayers.reduce(
      (acc, l) => Math.max(acc, l.startTime + l.duration),
      0
    );
    // Ensure minimum 5 seconds
    setDuration(Math.max(5, max));
  }, [timelineLayers]);

  // Add preview mode state
  const [isPreviewMode, setIsPreviewMode] = useState(true); // Default to preview mode for editing

  // ==============================
  // Right panel tabs state (Properties panel)
  // ==============================

  type PropertyTab = "properties" | "text" | "video" | "animation" | "tts";

  const [selectedPropTab, setSelectedPropTab] =
    useState<PropertyTab>("properties");

  const propertyTabs: {
    key: PropertyTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: "properties", label: "Properties", Icon: SlidersHorizontal },
    { key: "text", label: "Text", Icon: TypeIcon },
    { key: "video", label: "Video", Icon: Video },
    { key: "animation", label: "Animation", Icon: Sparkles },
    { key: "tts", label: "Text-to-Speech", Icon: Mic },
  ];

  // Preview resolution state (width x height)
  const [resolution, setResolution] = useState<{
    width: number;
    height: number;
  }>({
    width: 1280,
    height: 720,
  });
  // Social-media friendly resolution presets (max 1080p)
  const RESOLUTION_PRESETS = [
    { label: "1280x720 (HD 16:9)", width: 1280, height: 720 },
    { label: "1920x1080 (Full HD 16:9)", width: 1920, height: 1080 },
    { label: "1080x1080 (Square 1:1)", width: 1080, height: 1080 },
    { label: "1080x1350 (4:5 Portrait)", width: 1080, height: 1350 },
    { label: "1080x1920 (9:16 Portrait)", width: 1080, height: 1920 },
  ];

  // --- Responsive preview sizing ---
  const [viewportH, setViewportH] = useState<number>(
    typeof window !== "undefined" ? window.innerHeight : 800
  );

  useEffect(() => {
    const handleResize = () => setViewportH(window.innerHeight);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const MAX_PREVIEW_HEIGHT = viewportH * 0.6; // 60% of viewport height
  const MAX_PREVIEW_WIDTH = window.innerWidth * 0.6; // 60% of viewport width
  const previewScale = Math.min(
    1,
    MAX_PREVIEW_HEIGHT / resolution.height,
    MAX_PREVIEW_WIDTH / resolution.width
  );
  const previewDisplayWidth = resolution.width * previewScale;
  const previewDisplayHeight = resolution.height * previewScale;

  // ==============================
  // Timeline trim (resize) handlers
  // ==============================

  const startTimelineResize = useCallback(
    (layerId: string, side: "start" | "end", clientX: number) => {
      const layer = timelineLayers.find((l) => l.id === layerId);
      if (!layer) return;
      if (layer.locked) return;
      setResizingLayer({
        id: layerId,
        side,
        startClientX: clientX,
        originalStart: layer.startTime,
        originalDuration: layer.duration,
      });
    },
    [timelineLayers]
  );

  useEffect(() => {
    if (!resizingLayer) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!timelineContainerRef.current) return;

      const SIDEBAR_W = 64;
      const rulerWidth = timelineContainerRef.current.scrollWidth - SIDEBAR_W;
      const pxPerSec = rulerWidth / duration;
      const deltaX = e.clientX - resizingLayer.startClientX;
      const deltaSec = deltaX / pxPerSec;

      setTimelineLayers((prev) =>
        prev.map((l) => {
          if (l.id !== resizingLayer.id) return l;

          if (resizingLayer.side === "start") {
            const newStart = Math.max(
              0,
              Math.min(
                resizingLayer.originalStart + deltaSec,
                resizingLayer.originalStart +
                  resizingLayer.originalDuration -
                  0.1
              )
            );
            const newDuration =
              resizingLayer.originalDuration -
              (newStart - resizingLayer.originalStart);
            return { ...l, startTime: newStart, duration: newDuration };
          } else {
            // end side
            const newDuration = Math.max(
              0.1,
              resizingLayer.originalDuration + deltaSec
            );
            return { ...l, duration: newDuration };
          }
        })
      );
    };

    const handleMouseUp = () => {
      setResizingLayer(null);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizingLayer, duration]);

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

      {/* Zoom Level Indicator */}
      {showZoomIndicator && (
        <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none">
          <div className="bg-black/90 border border-neutral-600 rounded-lg px-6 py-4 backdrop-blur-sm">
            <div className="flex items-center space-x-3">
              <Search className="h-5 w-5 text-blue-400" />
              <div className="text-center">
                <div className="text-lg font-bold text-white">
                  {Math.round(zoom * 100)}%
                </div>
                <div className="text-xs text-neutral-400">Timeline Zoom</div>
              </div>
            </div>
          </div>
        </div>
      )}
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

            {/* Assets / Tools Header (sticky) */}
            <div className="p-4 border-b border-neutral-800 sticky top-0 z-10 bg-neutral-900">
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
              <div className="px-4 border-b border-neutral-800 flex flex-col justify-center min-h-[38px] sticky top-[72px] z-10 bg-neutral-900">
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
                          onClick={() => {
                            setSelectedMedia(file);
                            setSelectedLayer(null);
                          }}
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
              ) : selectedToolTab === "text" ? (
                <div className="flex flex-col items-center justify-center space-y-4">
                  <button
                    onClick={addTextLayer}
                    className="w-full p-3 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium"
                  >
                    Add Text Layer
                  </button>
                </div>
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
              className="flex-1 min-h-0 bg-black flex items-center justify-center h-full"
              style={{
                paddingTop: previewVerticalPadding,
                paddingBottom: previewVerticalPadding,
                paddingLeft: previewPadding,
                paddingRight: previewPadding,
              }}
            >
              <div
                className="relative bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden"
                style={{
                  width: `${previewDisplayWidth}px`,
                  height: `${previewDisplayHeight}px`,
                  maxWidth: "100%",
                  maxHeight: "100%",
                }}
              >
                {/* Video Preview Area */}
                <div
                  className="w-full h-full flex items-center justify-center"
                  onClick={(e) => {
                    // Only deselect if clicking directly on the preview area (not on child elements)
                    if (e.target === e.currentTarget) {
                      setSelectedLayer(null);
                    }
                  }}
                >
                  {selectedLayer ||
                  (timelineLayers.length > 0 && !selectedMedia) ? (
                    <Player
                      ref={playerRef}
                      component={TimelineComposition}
                      durationInFrames={Math.round(duration * fps)}
                      compositionWidth={resolution.width}
                      compositionHeight={resolution.height}
                      fps={fps}
                      inputProps={{
                        layers: timelineLayers,
                        fps,
                        width: resolution.width,
                        height: resolution.height,
                        isPreviewMode,
                        selectedLayerId: selectedLayer?.id || null,
                        onLayerSelect: (layerId: string) => {
                          if (layerId === "") {
                            setSelectedLayer(null);
                          } else {
                            const layer = timelineLayers.find(
                              (l) => l.id === layerId
                            );
                            setSelectedLayer(layer || null);
                            if (layer) {
                              setSelectedMedia(null);
                            }
                          }
                        },
                        onLayerUpdate: (
                          layerId: string,
                          updates: Partial<TimelineLayer>
                        ) => {
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === layerId ? { ...l, ...updates } : l
                            )
                          );
                          // Update selectedLayer if it's the one being modified
                          if (selectedLayer?.id === layerId) {
                            setSelectedLayer((prev) =>
                              prev ? { ...prev, ...updates } : null
                            );
                          }
                        },
                      }}
                      controls={true}
                      clickToPlay={false}
                      style={{ width: "100%", height: "100%" }}
                    />
                  ) : selectedMedia && !selectedLayer ? (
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

                {/* Preview Mode Toggle */}
                <div className="absolute top-4 right-4 z-50">
                  <button
                    onClick={() => setIsPreviewMode(!isPreviewMode)}
                    className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                      isPreviewMode
                        ? "bg-blue-500 text-white"
                        : "bg-neutral-700 text-neutral-300 hover:bg-neutral-600"
                    }`}
                  >
                    {isPreviewMode ? "Edit Mode" : "Play Mode"}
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
              {/* Right panel tabs header (sticky) */}
              <div className="p-4 border-b border-neutral-800 sticky top-0 z-10 bg-neutral-900">
                <div className="flex items-center gap-1 mb-3 overflow-x-auto">
                  {propertyTabs.map(({ key, label, Icon }) => (
                    <button
                      key={key}
                      title={label}
                      onClick={() => setSelectedPropTab(key)}
                      className={`p-2 rounded-lg transition-colors flex-shrink-0 ${
                        selectedPropTab === key
                          ? "bg-blue-500 text-white"
                          : "bg-neutral-800 hover:bg-neutral-700 text-neutral-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
                <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                  {propertyTabs.find((t) => t.key === selectedPropTab)?.label}
                </h2>
              </div>

              {/* Transform Section */}
              <div
                className={`p-4 border-b border-neutral-800 ${
                  selectedPropTab === "properties" ? "" : "hidden"
                }`}
              >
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
                        value={
                          selectedLayer
                            ? Math.round((selectedLayer.scale ?? 1) * 100)
                            : 100
                        }
                        disabled={!selectedLayer}
                        onChange={(e) => {
                          if (!selectedLayer) return;
                          const newScale =
                            Math.max(1, parseFloat(e.target.value)) / 100;
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, scale: newScale }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, scale: newScale } : null
                          );
                        }}
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">
                        Rotation
                      </label>
                      <input
                        type="number"
                        value={
                          selectedLayer ? (selectedLayer.rotation ?? 0) : 0
                        }
                        disabled={!selectedLayer}
                        onChange={(e) => {
                          if (!selectedLayer) return;
                          const newRotation = parseFloat(e.target.value);
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, rotation: newRotation }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, rotation: newRotation } : null
                          );
                        }}
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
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
                        value={selectedLayer ? (selectedLayer.x ?? 0) : 0}
                        disabled={!selectedLayer}
                        onChange={(e) => {
                          if (!selectedLayer) return;
                          const newX = parseFloat(e.target.value);
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id ? { ...l, x: newX } : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, x: newX } : null
                          );
                        }}
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">
                        Y
                      </label>
                      <input
                        type="number"
                        value={selectedLayer ? (selectedLayer.y ?? 0) : 0}
                        disabled={!selectedLayer}
                        onChange={(e) => {
                          if (!selectedLayer) return;
                          const newY = parseFloat(e.target.value);
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id ? { ...l, y: newY } : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, y: newY } : null
                          );
                        }}
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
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

              {/* Effects Section */}
              <div
                className={`p-4 border-b border-neutral-800 ${
                  selectedPropTab === "properties" ? "" : "hidden"
                }`}
              >
                <h3 className="text-sm font-semibold text-white mb-3">
                  Effects
                </h3>
                <button className="w-full p-3 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg text-sm text-neutral-300 transition-colors flex items-center justify-center space-x-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Add Effect</span>
                </button>
              </div>

              {/* Quality Section */}
              <div
                className={`p-4 ${
                  selectedPropTab === "properties" ? "" : "hidden"
                }`}
              >
                <h3 className="text-sm font-semibold text-white mb-3">
                  Export Quality
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">
                      Resolution
                    </label>
                    <select
                      className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={`${resolution.width}x${resolution.height}`}
                      onChange={(e) => {
                        const [w, h] = e.target.value.split("x").map(Number);
                        setResolution({ width: w, height: h });
                      }}
                    >
                      {RESOLUTION_PRESETS.map((r) => (
                        <option
                          key={`${r.width}x${r.height}`}
                          value={`${r.width}x${r.height}`}
                        >
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">
                      Frame Rate
                    </label>
                    <select
                      className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={`${fps} FPS`}
                      onChange={(e) => {
                        const newFps = parseInt(
                          e.target.value.replace(" FPS", "")
                        );
                        setFps(newFps);
                      }}
                    >
                      <option value="24 FPS">24 FPS</option>
                      <option value="30 FPS">30 FPS</option>
                      <option value="60 FPS">60 FPS</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Text Properties Section */}
              <div
                className={`p-4 space-y-4 ${
                  selectedPropTab === "text" ? "" : "hidden"
                }`}
              >
                {selectedLayer && selectedLayer.type === "text" ? (
                  <>
                    {/* Text Content */}
                    <div>
                      <label className="block text-sm font-medium text-neutral-300 mb-2">
                        Text Content
                      </label>
                      <textarea
                        rows={3}
                        value={selectedLayer.text || ""}
                        onChange={(e) => {
                          const newText = e.target.value;
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, text: newText }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, text: newText } : null
                          );
                        }}
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Font Size */}
                    <div>
                      <label className="block text-sm font-medium text-neutral-300 mb-2">
                        Font Size ({selectedLayer.fontSize ?? 48}px)
                      </label>
                      <input
                        type="range"
                        min="10"
                        max="200"
                        value={selectedLayer.fontSize ?? 48}
                        onChange={(e) => {
                          const newSize = parseInt(e.target.value);
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, fontSize: newSize }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, fontSize: newSize } : null
                          );
                        }}
                        className="w-full accent-blue-500"
                      />
                    </div>

                    {/* Color Picker */}
                    <div>
                      <label className="block text-sm font-medium text-neutral-300 mb-2">
                        Color
                      </label>
                      <ColorPicker
                        value={selectedLayer.color ?? "rgba(255,255,255,1)"}
                        onChange={(val: string) => {
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, color: val }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, color: val } : null
                          );
                        }}
                        width={220}
                        height={180}
                      />
                    </div>

                    {/* Font Family */}
                    <div>
                      <label className="block text-sm font-medium text-neutral-300 mb-2">
                        Font Family
                      </label>
                      <select
                        className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value={selectedLayer.fontFamily || "Inter, sans-serif"}
                        onChange={(e) => {
                          const newFamily = e.target.value;
                          setTimelineLayers((prev) =>
                            prev.map((l) =>
                              l.id === selectedLayer.id
                                ? { ...l, fontFamily: newFamily }
                                : l
                            )
                          );
                          setSelectedLayer((prev) =>
                            prev ? { ...prev, fontFamily: newFamily } : null
                          );
                        }}
                      >
                        {[
                          "Inter, sans-serif",
                          "Arial, sans-serif",
                          "Helvetica, sans-serif",
                          "Roboto, sans-serif",
                          "Times New Roman, serif",
                          "Georgia, serif",
                          "Courier New, monospace",
                          "Montserrat, sans-serif",
                        ].map((font) => (
                          <option
                            key={font}
                            value={font}
                            style={{ fontFamily: font }}
                          >
                            {font.split(",")[0]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Text Case */}
                    <div>
                      <label className="block text-sm font-medium text-neutral-300 mb-2">
                        Text Case
                      </label>
                      <div className="flex items-center space-x-2">
                        {[
                          { key: "none", label: "Aa" },
                          { key: "uppercase", label: "AA" },
                          { key: "lowercase", label: "aa" },
                          { key: "sentence", label: "Sentence" },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            onClick={() => {
                              setTimelineLayers((prev) =>
                                prev.map((l) =>
                                  l.id === selectedLayer.id
                                    ? { ...l, textCase: opt.key as any }
                                    : l
                                )
                              );
                              setSelectedLayer((prev) =>
                                prev
                                  ? { ...prev, textCase: opt.key as any }
                                  : null
                              );
                            }}
                            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                              selectedLayer.textCase === opt.key
                                ? "bg-blue-500 text-white"
                                : "bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-neutral-400 text-sm">
                    Select a text layer to edit its properties.
                  </div>
                )}
              </div>

              {/* Placeholder for non-implemented right-panel tabs */}
              {!["properties", "text"].includes(selectedPropTab) && (
                <div className="p-4 text-neutral-400 text-sm">
                  Controls for the "
                  {propertyTabs.find((t) => t.key === selectedPropTab)?.label}"
                  tab will be added soon.
                </div>
              )}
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
                <div className="flex items-center space-x-2 bg-neutral-800 rounded-lg p-2 overflow-visible">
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
                <span className="text-sm text-neutral-400">
                  Frame: {Math.round(currentTime * fps)}/
                  {Math.round(duration * fps)}
                </span>

                <div className="w-px h-6 bg-neutral-700 mx-2" />

                <span className="text-sm text-neutral-400">Zoom:</span>
                <input
                  type="range"
                  min="0.1"
                  max="10"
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

            {/* Timeline Grid (sidebar + tracks) */}
            {(() => {
              const trackIndexes = Array.from(
                new Set(timelineLayers.map((l) => l.trackIndex))
              ).sort((a, b) => b - a); // Reverse order: higher trackIndex at top

              const SIDEBAR_W = 64;

              return (
                <div className="flex flex-row h-full overflow-y-auto">
                  {/* Sidebar Headers */}
                  <div
                    className="flex flex-col flex-shrink-0 sticky left-0 z-20 h-full space-y-1 mr-1"
                    style={{ width: SIDEBAR_W }}
                  >
                    {/* space for the time ruler height */}
                    <div className="h-12 bg-neutral-900" />
                    {trackIndexes.map((ti) => {
                      const layersOfTrack = timelineLayers.filter(
                        (l) => l.trackIndex === ti
                      );
                      const hidden = layersOfTrack.every((l) => l.hidden);
                      const locked = layersOfTrack.every((l) => l.locked);
                      const muted = layersOfTrack
                        .filter((l) => l.type === "audio")
                        .every((l) => l.muted);

                      return (
                        <div
                          key={`header-${ti}`}
                          className="h-16 flex items-center justify-center bg-neutral-800 border border-neutral-700 space-x-1"
                        >
                          {/* visibility toggle */}
                          <button
                            className="p-1 hover:bg-neutral-800 rounded"
                            onClick={() =>
                              setTimelineLayers((prev) =>
                                prev.map((l) =>
                                  l.trackIndex === ti
                                    ? { ...l, hidden: !hidden }
                                    : l
                                )
                              )
                            }
                            title="Toggle Visibility"
                          >
                            {hidden ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>

                          {/* lock toggle */}
                          <button
                            className="p-1 hover:bg-neutral-800 rounded"
                            onClick={() =>
                              setTimelineLayers((prev) =>
                                prev.map((l) =>
                                  l.trackIndex === ti
                                    ? { ...l, locked: !locked }
                                    : l
                                )
                              )
                            }
                            title="Toggle Lock"
                          >
                            {locked ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <Unlock className="h-4 w-4" />
                            )}
                          </button>

                          {/* mute toggle (for audio tracks) */}
                          {layersOfTrack.some((l) => l.type === "audio") && (
                            <button
                              className="p-1 hover:bg-neutral-800 rounded"
                              onClick={() =>
                                setTimelineLayers((prev) =>
                                  prev.map((l) =>
                                    l.trackIndex === ti && l.type === "audio"
                                      ? { ...l, muted: !muted }
                                      : l
                                  )
                                )
                              }
                              title="Toggle Mute"
                            >
                              {muted ? (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-4 w-4"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 9v6h4l5 5V4l-5 5H9z"
                                  />
                                </svg>
                              ) : (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-4 w-4"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 9v6h4l5 5V4l-5 5H9z"
                                  />
                                </svg>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Main Timeline Column */}

                  <div className="flex-1 flex flex-col">
                    {/* Time Ruler */}
                    <div
                      className="relative h-12 mb-1 sticky top-0 z-30 bg-neutral-800"
                      style={{
                        paddingLeft: SIDEBAR_W,
                        width: `${zoom * 100}%`,
                      }}
                      onWheel={handleTimelineWheel}
                    >
                      {/* Major Timestamps (dynamic) */}
                      <div
                        className="absolute inset-0 flex text-xs text-neutral-400 h-12 items-center"
                        style={{ zIndex: 10 }}
                      >
                        {(() => {
                          // Determine an appropriate time interval based on zoom so that
                          // neighbouring major ticks are roughly 70-120px apart.
                          const container = timelineContainerRef.current;
                          const rulerWidth = container
                            ? container.scrollWidth - SIDEBAR_W
                            : 1000;
                          const pxPerSec = rulerWidth / duration;

                          let interval = 1;
                          const intervals = [
                            0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300,
                            600,
                          ];
                          for (const candidate of intervals) {
                            if (candidate * pxPerSec >= 70) {
                              interval = candidate;
                              break;
                            }
                          }

                          // Helper to format time including milliseconds when needed
                          const formatTimelineLabel = (time: number) => {
                            if (interval >= 1) {
                              return formatTime(time);
                            }
                            const mins = Math.floor(time / 60);
                            const secs = Math.floor(time % 60);
                            const ms = Math.round(
                              (time - Math.floor(time)) * 1000
                            )
                              .toString()
                              .padStart(3, "0");
                            return `${mins.toString().padStart(2, "0")}:${secs
                              .toString()
                              .padStart(2, "0")}.${ms}`;
                          };

                          const marks = [];
                          for (let t = 0; t <= duration; t += interval) {
                            const left = (t / duration) * 100;
                            marks.push(
                              <div
                                key={t}
                                className="flex-shrink-0 flex flex-col items-center absolute"
                                style={{
                                  left: `calc(${left}% - 1px)`,
                                  height: "100%",
                                }}
                              >
                                <span className="mt-1">
                                  {formatTimelineLabel(t)}
                                </span>
                                {/* Tick mark */}
                                <div
                                  className="w-0.5 bg-neutral-500 mt-1"
                                  style={{ height: "8px" }}
                                />
                              </div>
                            );
                          }

                          // Add minor tick marks between major ones
                          const minorInterval = interval / 4; // Quarter intervals
                          if (minorInterval >= 0.25) {
                            // Only show if at least 0.25 second intervals
                            for (
                              let t = minorInterval;
                              t <= duration;
                              t += minorInterval
                            ) {
                              // Skip if this would be a major tick
                              if (t % interval !== 0) {
                                const left = (t / duration) * 100;
                                marks.push(
                                  <div
                                    key={`minor-${t}`}
                                    className="absolute"
                                    style={{
                                      left: `calc(${left}% - 0.5px)`,
                                      bottom: "4px",
                                    }}
                                  >
                                    <div
                                      className="w-px bg-neutral-600"
                                      style={{ height: "4px" }}
                                    />
                                  </div>
                                );
                              }
                            }
                          }

                          return marks;
                        })()}
                      </div>

                      {/* Playhead - positioned in time ruler to be above timestamps */}
                      <div
                        onMouseDown={handleScrubMouseDown}
                        className="absolute cursor-ew-resize group pointer-events-auto"
                        style={{
                          left: `${(currentTime / duration) * 100}%`,
                          top: 0,
                          bottom: 0,
                          width: "2px",
                          transform: "translateX(-1px)",
                          zIndex: 50, // Above timestamps in same container
                        }}
                      >
                        {/* Arrow head at top with hover effect */}
                        <div
                          className="absolute -top-1 left-1/2 transform -translate-x-1/2 cursor-grab group-active:cursor-grabbing shadow-lg transition-all duration-200 group-hover:scale-125"
                          style={{
                            width: 0,
                            height: 0,
                            borderLeft: "8px solid transparent",
                            borderRight: "8px solid transparent",
                            borderTop: "12px solid #ef4444", // red-500
                          }}
                        />

                        {/* Draggable handle area (invisible but interactive) */}
                        <div
                          className="absolute -top-3 -left-4 w-8 h-8 cursor-grab group-active:cursor-grabbing"
                          style={{ borderRadius: "50%" }}
                        />

                        {/* Time display on hover */}
                        <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-black/90 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg">
                          {formatTime(currentTime)}
                        </div>
                      </div>

                      {/* Playhead line extending down through tracks */}
                      <div
                        className="absolute pointer-events-none"
                        style={{
                          left: `${(currentTime / duration) * 100}%`,
                          top: "100%",
                          width: "1px",
                          height: "calc(100vh - 100%)", // Extend down
                          transform: "translateX(-0.5px)",
                          zIndex: 40,
                        }}
                      >
                        <div className="w-px bg-red-500 h-full shadow-lg" />
                      </div>

                      {/* Snap Indicator */}
                      {showSnapIndicator && (
                        <div
                          className="absolute pointer-events-none"
                          style={{
                            left: `${(snapIndicatorTime / duration) * 100}%`,
                            top: 0,
                            bottom: 0,
                            width: "1px",
                            transform: "translateX(-0.5px)",
                            zIndex: 45, // Above timestamps but below playhead
                          }}
                        >
                          {/* Snap line in ruler */}
                          <div className="w-px bg-yellow-400 h-full opacity-80 animate-pulse" />

                          {/* Snap time label */}
                          <div className="absolute -top-6 left-1/2 transform -translate-x-1/2 bg-yellow-400 text-black text-xs px-2 py-0.5 rounded font-medium whitespace-nowrap">
                            {formatTime(snapIndicatorTime)}
                          </div>

                          {/* Snap line extending down through tracks */}
                          <div
                            className="absolute pointer-events-none"
                            style={{
                              left: 0,
                              top: "100%",
                              width: "1px",
                              height: "calc(100vh - 100%)",
                              zIndex: 35,
                            }}
                          >
                            <div className="w-px bg-yellow-400 h-full opacity-60 animate-pulse" />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Tracks area */}
                    <div
                      className="relative space-y-1 overflow-x-auto scrollbar-thin scrollbar-thumb-blue-700 scrollbar-track-neutral-900 flex-1"
                      ref={timelineContainerRef}
                      style={{
                        width: "100%",
                        boxShadow: "inset 0 -8px 16px -8px rgba(0,0,0,0.3)",
                      }}
                      onClick={handleTimelineClick}
                      onWheel={handleTimelineWheel}
                      onDrop={(e) => handleTrackDrop(e)}
                      onDragOver={(e) => {
                        if (draggedMedia) {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "copy";
                        }
                      }}
                      onDragLeave={handleTrackDragLeave}
                    >
                      <div
                        className="space-y-1"
                        style={{
                          minWidth: `${zoom * 100}%`,
                          position: "relative",
                        }}
                      >
                        {/* Tracks */}
                        {timelineLayers.length === 0 ? (
                          <div className="h-32 bg-neutral-800 border border-neutral-700 rounded-lg flex items-center justify-center">
                            <div className="text-center">
                              <div className="text-neutral-500 mb-2">
                                No media in timeline
                              </div>
                              <div className="text-sm text-neutral-600">
                                Drag media files from the library to create
                                layers
                              </div>
                            </div>
                          </div>
                        ) : (
                          // Group layers by trackIndex and render each track (higher trackIndex = top)
                          Array.from(
                            new Set(
                              timelineLayers.map((layer) => layer.trackIndex)
                            )
                          )
                            .sort((a, b) => b - a)
                            .map((trackIndex) => {
                              const trackLayers = timelineLayers.filter(
                                (layer) => layer.trackIndex === trackIndex
                              );

                              return (
                                <div
                                  key={trackIndex}
                                  className="relative h-16 bg-neutral-800 border border-neutral-700 p-2 transition-all hover:border-neutral-600"
                                  style={{ width: "100%" }}
                                >
                                  {/* Track Timeline */}
                                  <div
                                    className="h-full w-full relative"
                                    style={{ width: "100%" }}
                                  >
                                    {trackLayers.map((layer) => {
                                      const leftPercent =
                                        (layer.startTime / duration) * 100;
                                      const widthPercent =
                                        (layer.duration / duration) * 100;
                                      const LayerIcon = getMediaIcon(
                                        layer.type
                                      );
                                      const layerColor =
                                        layer.type === "video"
                                          ? "blue"
                                          : layer.type === "audio"
                                            ? "green"
                                            : layer.type === "image"
                                              ? "purple"
                                              : "yellow";

                                      return (
                                        <div
                                          key={layer.id}
                                          draggable={false}
                                          onMouseDown={(e) => {
                                            if (e.button !== 0 || resizingLayer)
                                              return;
                                            e.stopPropagation();
                                            setLayerDrag({
                                              id: layer.id,
                                              startClientX: e.clientX,
                                              originalStart: layer.startTime,
                                            });
                                          }}
                                          onClick={() =>
                                            setSelectedLayer(layer)
                                          }
                                          className={`absolute top-0 bottom-0 bg-${layerColor}-500/80 border border-${layerColor}-400 rounded px-2 flex items-center space-x-2 group hover:bg-${layerColor}-500 cursor-pointer transition-all ${
                                            selectedLayer?.id === layer.id
                                              ? `ring-2 ring-${layerColor}-400`
                                              : ""
                                          } ${layerDrag?.id === layer.id ? "opacity-60" : ""}`}
                                          style={{
                                            left: `${leftPercent}%`,
                                            width: `${Math.max(widthPercent, 8)}%`,
                                            minWidth: "80px",
                                          }}
                                          title={`${layer.name} (${formatTime(layer.startTime)} - ${formatTime(layer.startTime + layer.duration)})`}
                                        >
                                          {/* Trim handles */}
                                          <div
                                            className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20"
                                            onMouseDown={(e) => {
                                              e.stopPropagation();
                                              startTimelineResize(
                                                layer.id,
                                                "start",
                                                e.clientX
                                              );
                                            }}
                                          />
                                          <div
                                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20"
                                            onMouseDown={(e) => {
                                              e.stopPropagation();
                                              startTimelineResize(
                                                layer.id,
                                                "end",
                                                e.clientX
                                              );
                                            }}
                                          />
                                          <LayerIcon className="h-3 w-3 text-white flex-shrink-0" />
                                          <span className="text-xs text-white truncate font-medium flex-1">
                                            {layer.name}
                                          </span>
                                          <div className="opacity-0 group-hover:opacity-100 flex items-center space-x-1">
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                moveLayerUp(layer.id);
                                              }}
                                              className="p-0.5 hover:bg-blue-500 rounded transition-all"
                                              title="Move layer up"
                                            >
                                              <ArrowUp className="h-3 w-3 text-white" />
                                            </button>
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                moveLayerDown(layer.id);
                                              }}
                                              className="p-0.5 hover:bg-blue-500 rounded transition-all"
                                              title="Move layer down"
                                            >
                                              <ArrowDown className="h-3 w-3 text-white" />
                                            </button>
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                removeTimelineLayer(layer.id);
                                              }}
                                              className="p-0.5 hover:bg-red-500 rounded transition-all"
                                            >
                                              <X className="h-3 w-3 text-white" />
                                            </button>
                                          </div>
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
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
