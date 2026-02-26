// components/editor/media/MediaPreview.tsx

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { UserRound, AlignLeft } from "lucide-react";
import ImageTaggingModal from "./ImageTaggingModal";
import ImageDescriptionModal from "./ImageDescriptionModal";

interface User {
  id: string;
  username: string;
  name: string;
  profileImageUrl?: string;
}

interface Props {
  mediaIds: string[];
  onRemove: (index: number) => void;
  getMediaUrl: (id: string) => Promise<string | null>;
  isDraft?: boolean;
  onUpdateTaggedUsers?: (mediaId: string, users: User[]) => void;
  onUpdateDescriptions?: (descriptions: { [mediaId: string]: string }) => void;
  taggedUsers?: { [mediaId: string]: User[] };
  descriptions?: { [mediaId: string]: string };
  uploadStatus?: { [mediaId: string]: "uploading" | "success" | "error" };
  onRetryUpload?: (mediaIndex: number) => void;
}

export default function MediaPreview({
  mediaIds,
  onRemove,
  getMediaUrl,
  isDraft = true,
  onUpdateTaggedUsers,
  onUpdateDescriptions,
  taggedUsers = {},
  descriptions = {},
  uploadStatus,
  onRetryUpload,
}: Props) {
  const [mediaUrls, setMediaUrls] = useState<(string | null)[]>([]);
  const [fullscreenMedia, setFullscreenMedia] = useState<string | null>(null);
  const [currentFullscreenIndex, setCurrentFullscreenIndex] =
    useState<number>(-1);

  // Separate state for each modal
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [descriptionModalOpen, setDescriptionModalOpen] = useState(false);
  const [selectedMediaIndex, setSelectedMediaIndex] = useState<number>(-1);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [videoThumbnails, setVideoThumbnails] = useState<{
    [mediaId: string]: string;
  }>({});
  const [thumbnailLoading, setThumbnailLoading] = useState<{
    [mediaId: string]: boolean;
  }>({});
  const [fullscreenVideoUrl, setFullscreenVideoUrl] = useState<string | null>(
    null
  );
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);

  useEffect(() => {
    const loadMediaUrls = async () => {
      // Load URLs for images immediately, but not for videos
      const urls = await Promise.all(
        mediaIds.map(async (mediaId) => {
          try {
            const url = await getMediaUrl(mediaId);
            if (url && isImageUrl(url)) {
              return url; // Load images immediately
            }
            return null; // Don't load videos yet
          } catch (error) {
            console.warn("Failed to load media URL:", error);
            return null;
          }
        })
      );
      setMediaUrls(urls);

      // Generate thumbnails for videos
      mediaIds.forEach(async (mediaId) => {
        try {
          setThumbnailLoading((prev) => ({ ...prev, [mediaId]: true }));
          const url = await getMediaUrl(mediaId);
          if (url && isVideoUrl(url)) {
            const thumbnail = await generateVideoThumbnail(url, mediaId);
            setVideoThumbnails((prev) => ({
              ...prev,
              [mediaId]: thumbnail,
            }));
          }
        } catch (error) {
          console.warn("Failed to generate video thumbnail:", error);
        } finally {
          setThumbnailLoading((prev) => ({ ...prev, [mediaId]: false }));
        }
      });
    };

    loadMediaUrls();
  }, [mediaIds, getMediaUrl]);

  // Cleanup videos when component unmounts
  useEffect(() => {
    return () => {
      const videoElements = document.querySelectorAll("video");
      videoElements.forEach((video) => {
        video.pause();
        video.src = "";
        video.load();
      });
    };
  }, []);

  // Load video URL only when fullscreen is opened for a video
  useEffect(() => {
    if (
      currentFullscreenIndex >= 0 &&
      !fullscreenMedia &&
      !fullscreenVideoUrl &&
      !isLoadingVideo
    ) {
      const mediaId = mediaIds[currentFullscreenIndex];
      if (mediaId) {
        const url = mediaUrls[currentFullscreenIndex];
        if (!url) {
          // This is a video that needs URL loading
          setIsLoadingVideo(true);
          getMediaUrl(mediaId)
            .then((loadedUrl) => {
              if (loadedUrl) {
                setFullscreenVideoUrl(loadedUrl);
                setFullscreenMedia(loadedUrl);
              }
              setIsLoadingVideo(false);
            })
            .catch(() => {
              setIsLoadingVideo(false);
            });
        } else {
          // This is an image, just set it
          setFullscreenMedia(url);
        }
      }
    }
  }, [
    currentFullscreenIndex,
    fullscreenMedia,
    fullscreenVideoUrl,
    isLoadingVideo,
    mediaIds,
    mediaUrls,
    getMediaUrl,
  ]);

  const handleNavigation = (direction: "left" | "right") => {
    setCurrentFullscreenIndex((prev) => {
      let newIndex;
      if (direction === "left") {
        newIndex = prev > 0 ? prev - 1 : mediaUrls.length - 1;
      } else {
        newIndex = prev < mediaUrls.length - 1 ? prev + 1 : 0;
      }
      const newUrl = mediaUrls[newIndex];
      if (newUrl) setFullscreenMedia(newUrl);
      return newIndex;
    });
  };

  useEffect(() => {
    const handleKeyboard = (e: KeyboardEvent) => {
      if (fullscreenMedia) {
        switch (e.key) {
          case "Escape":
            handleCloseFullscreen();
            break;
          case "ArrowLeft":
            handleNavigation("left");
            break;
          case "ArrowRight":
            handleNavigation("right");
            break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [fullscreenMedia]);

  const isImageUrl = useCallback((url: string): boolean => {
    if (!url) return false;
    if (url.startsWith("data:image/")) {
      return true;
    }

    const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      return imageExtensions.some((ext) => pathname.endsWith(ext));
    } catch (e) {
      return imageExtensions.some((ext) => url.toLowerCase().endsWith(ext));
    }
  }, []);

  const isVideoUrl = useCallback((url: string): boolean => {
    if (!url) return false;
    if (url.startsWith("data:video/")) {
      return true;
    }

    const videoExtensions = [".mp4", ".mov", ".avi", ".webm", ".mkv", ".m4v"];

    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      return videoExtensions.some((ext) => pathname.endsWith(ext));
    } catch (e) {
      return videoExtensions.some((ext) => url.toLowerCase().endsWith(ext));
    }
  }, []);

  const generateVideoThumbnail = async (
    videoUrl: string,
    mediaId: string
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";

      video.onloadedmetadata = () => {
        try {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Could not get canvas context"));
            return;
          }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          // Seek to 1 second or duration/4, whichever is smaller
          const seekTime = Math.min(1, video.duration / 4);
          video.currentTime = seekTime;

          video.onseeked = () => {
            try {
              ctx.drawImage(video, 0, 0);
              const thumbnail = canvas.toDataURL("image/jpeg", 0.8);
              resolve(thumbnail);
            } catch (error) {
              reject(error);
            }
          };

          video.onerror = () => {
            reject(new Error("Failed to seek video for thumbnail generation"));
          };
        } catch (error) {
          reject(error);
        }
      };

      video.onerror = () => {
        reject(new Error("Failed to load video for thumbnail generation"));
      };

      video.src = videoUrl;
    });
  };

  const handleMediaClick = (url: string, index: number) => {
    setFullscreenMedia(url);
    setCurrentFullscreenIndex(index);
  };

  const handleCloseFullscreen = () => {
    // Pause and unload any playing video
    const videoElements = document.querySelectorAll("video");
    videoElements.forEach((video) => {
      video.pause();
      video.src = "";
      video.load();
    });

    setFullscreenMedia(null);
    setCurrentFullscreenIndex(-1);
    setFullscreenVideoUrl(null);
    setIsLoadingVideo(false);
  };

  const openTagModal = (mediaId: string, index: number) => {
    if (!mediaId) return;
    setSelectedMediaId(mediaId);
    setSelectedMediaIndex(index);
    setTagModalOpen(true);
  };

  const openDescriptionModal = (index: number) => {
    if (index < 0 || index >= mediaIds.length) return;
    setSelectedMediaIndex(index);
    setDescriptionModalOpen(true);
  };

  const handleSaveTaggedUsers = (users: User[]) => {
    if (
      selectedMediaId &&
      onUpdateTaggedUsers &&
      selectedMediaId.trim() !== ""
    ) {
      onUpdateTaggedUsers(selectedMediaId, users);
    }
  };

  const handleSaveDescriptions = (newDescriptions: {
    [mediaId: string]: string;
  }) => {
    if (onUpdateDescriptions) {
      onUpdateDescriptions(newDescriptions);
    }
  };

  // Calculate grid classes based on number of media items
  const getGridClasses = () => {
    switch (mediaIds.length) {
      case 1:
        return "grid-cols-1";
      case 2:
        return "grid-cols-2";
      case 3:
        return "grid-cols-2";
      case 4:
        return "grid-cols-2";
      default:
        return "grid-cols-2";
    }
  };

  // Memoize expensive operations
  const memoizedGridClasses = useMemo(
    () => getGridClasses(),
    [mediaIds.length]
  );

  const memoizedMediaItems = useMemo(() => {
    return mediaIds.map((mediaId, index) => {
      const url = mediaUrls[index];
      const hasDescription = mediaId ? descriptions[mediaId] : false;
      const taggedCount = mediaId ? taggedUsers[mediaId]?.length || 0 : 0;
      const status = mediaId ? uploadStatus?.[mediaId] : undefined;
      const isUploading = status === "uploading";
      const isError = status === "error";
      const isTempId = mediaId?.startsWith("temp-") || false;
      const isFirstOfThree = index === 0 && mediaIds.length === 3;

      return {
        mediaId,
        index,
        url,
        hasDescription,
        taggedCount,
        isUploading,
        isError,
        isTempId,
        isFirstOfThree,
      };
    });
  }, [mediaIds, mediaUrls, descriptions, taggedUsers, uploadStatus]);

  return (
    <>
      <div className={`grid gap-2 ${memoizedGridClasses}`}>
        {memoizedMediaItems.map((item) => {
          const {
            mediaId,
            index,
            url,
            hasDescription,
            taggedCount,
            isUploading,
            isError,
            isTempId,
            isFirstOfThree,
          } = item;

          return (
            <div
              key={`${index}_${mediaId}`}
              className={`relative group ${isFirstOfThree ? "col-span-2" : ""}`}
            >
              <div
                className={`relative rounded-lg overflow-hidden cursor-pointer w-full ${
                  mediaIds.length === 1 ? "aspect-video" : "aspect-square"
                } ${
                  isUploading || isError || isTempId ? "opacity-60" : ""
                }`}
                onClick={() => {
                  if (!isUploading && !isError) {
                    if (url) {
                      handleMediaClick(url, index);
                    } else {
                      // For videos, just open fullscreen with the mediaId
                      // The video URL will be loaded only when the modal opens
                      setFullscreenMedia(null); // Will be set in modal
                      setCurrentFullscreenIndex(index);
                    }
                  }
                }}
              >
                {url && isImageUrl(url) ? (
                  <img
                    src={url}
                    alt={
                      mediaId
                        ? descriptions[mediaId] || `Media ${index + 1}`
                        : `Media ${index + 1}`
                    }
                    className="object-cover w-full h-full"
                    loading="lazy"
                  />
                ) : !url && !isUploading && !isError ? (
                  // Show video thumbnail or placeholder
                  <div className="w-full h-full bg-muted flex items-center justify-center relative group">
                    {videoThumbnails[mediaId] ? (
                      // Show actual video thumbnail
                      <img
                        src={videoThumbnails[mediaId]}
                        alt={`Video thumbnail ${index + 1}`}
                        className="object-cover w-full h-full"
                      />
                    ) : thumbnailLoading[mediaId] ? (
                      // Show loading spinner
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="flex flex-col items-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mb-2"></div>
                          <span className="text-foreground text-xs">
                            Generating thumbnail...
                          </span>
                        </div>
                      </div>
                    ) : (
                      // Show fallback placeholder
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="bg-black/70 rounded-full p-3">
                          <svg
                            className="w-8 h-8 text-foreground animate-pulse"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    )}

                    {/* Video duration overlay */}
                    <div className="absolute bottom-2 right-2 bg-black/70 text-foreground text-xs px-2 py-1 rounded">
                      Video
                    </div>

                    {/* Play button overlay */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="bg-black/70 rounded-full p-4">
                        <svg
                          className="w-10 h-10 text-foreground"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Placeholder for uploading/error states when no URL yet
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    {isUploading && <span>Uploading...</span>}
                    {isError && <span>Upload failed</span>}
                  </div>
                )}

                {/* Uploading overlay */}
                {isUploading && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <svg
                      className="animate-spin h-8 w-8 text-foreground"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                  </div>
                )}

                {/* Error overlay */}
                {isError && (
                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center z-10">
                    <div className="text-red-400 mb-2">Upload Failed</div>
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemove(index);
                        }}
                        className="px-2 py-1 bg-red-900/70 text-white rounded-md text-sm hover:bg-red-900"
                      >
                        Delete
                      </button>
                      <button
                        className="px-2 py-1 bg-blue-900/70 text-white rounded-md text-sm hover:bg-blue-900"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRetryUpload?.(index);
                        }}
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                )}

                {/* Indicator badges for descriptions and tags */}
                <div className="absolute bottom-2 left-2 flex gap-1">
                  {hasDescription && (
                    <div className="bg-black/70 text-foreground text-xs px-2 py-1 rounded-full">
                      ALT
                    </div>
                  )}
                  {taggedCount > 0 && (
                    <div className="bg-black/70 text-foreground text-xs px-2 py-1 rounded-full">
                      {taggedCount} {taggedCount === 1 ? "person" : "people"}
                    </div>
                  )}
                </div>

                {/* Action buttons - positioned in top-right corner to avoid overlap */}
                {isDraft && !isUploading && !isError && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (mediaId) {
                          openTagModal(mediaId, index);
                        }
                      }}
                      className="p-2 bg-black/70 rounded-full hover:bg-background text-foreground"
                      title="Tag people"
                    >
                      <UserRound size={16} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openDescriptionModal(index);
                      }}
                      className="p-2 bg-black/70 rounded-full hover:bg-background text-foreground"
                      title="Add description"
                    >
                      <AlignLeft size={16} />
                    </button>
                  </div>
                )}
              </div>

              {isDraft && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(index);
                  }}
                  className="absolute -top-2 -right-2 bg-background rounded-full p-1 
                           hover:bg-muted text-red-400 z-10"
                  aria-label="Remove media"
                >
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Fullscreen Media Modal */}
      {(fullscreenMedia || currentFullscreenIndex >= 0) &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-50"
            onClick={handleCloseFullscreen}
          >
            <div
              className="max-w-[90vw] max-h-[90vh] relative"
              onClick={(e) => e.stopPropagation()}
            >
              {isLoadingVideo ? (
                <div className="flex items-center justify-center h-64 text-foreground">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
                  <span className="ml-3">Loading video...</span>
                </div>
              ) : fullscreenMedia && isImageUrl(fullscreenMedia) ? (
                <img
                  src={fullscreenMedia}
                  alt={
                    currentFullscreenIndex >= 0 &&
                    mediaIds[currentFullscreenIndex]
                      ? descriptions[mediaIds[currentFullscreenIndex]] ||
                        `Fullscreen media ${currentFullscreenIndex + 1}`
                      : `Fullscreen media ${currentFullscreenIndex + 1}`
                  }
                  className="max-w-full max-h-[90vh] object-contain"
                />
              ) : fullscreenMedia && isVideoUrl(fullscreenMedia) ? (
                <video
                  src={fullscreenMedia}
                  className="max-w-full max-h-[90vh]"
                  controls
                  autoPlay
                  preload="metadata"
                />
              ) : fullscreenMedia ? (
                <video
                  src={fullscreenMedia}
                  className="max-w-full max-h-[90vh]"
                  controls
                  autoPlay
                />
              ) : null}

              {/* Navigation UI */}
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <span className="text-foreground bg-black/50 px-3 py-1 rounded-full text-sm">
                  {currentFullscreenIndex + 1} / {mediaUrls.length}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseFullscreen();
                  }}
                  className="bg-background/50 hover:bg-background 
                         rounded-full p-2 text-foreground transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Arrow buttons - only show if there's more than one media item */}
              {mediaUrls.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigation("left");
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background 
                           rounded-full p-2 sm:p-3 text-foreground transition-colors z-10"
                    aria-label="Previous image"
                  >
                    ←
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigation("right");
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background 
                           rounded-full p-2 sm:p-3 text-foreground transition-colors z-10"
                    aria-label="Next image"
                  >
                    →
                  </button>
                </>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Tag Modal with correct selected media */}
      <ImageTaggingModal
        isOpen={tagModalOpen}
        onClose={() => {
          setTagModalOpen(false);
          // Clear selection state when closing
          setSelectedMediaId(null);
          setSelectedMediaIndex(-1);
        }}
        onSave={handleSaveTaggedUsers}
        initialTaggedUsers={
          selectedMediaId ? taggedUsers[selectedMediaId] || [] : []
        }
      />

      {/* Updated Description Modal to focus on the selected image */}
      <ImageDescriptionModal
        isOpen={descriptionModalOpen}
        onClose={() => setDescriptionModalOpen(false)}
        onSave={handleSaveDescriptions}
        mediaIds={mediaIds}
        getMediaUrl={getMediaUrl}
        initialDescriptions={descriptions}
        initialMediaIndex={selectedMediaIndex}
      />
    </>
  );
}
