import React from "react";
import {
  AbsoluteFill,
  Sequence,
  Video as RemotionVideo,
  Audio,
  Img,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// Timeline layer interface mirrors the one used by the editor.
export interface TimelineLayer {
  id: string;
  name: string;
  type: "video" | "audio" | "image" | "text";
  // For media layers, mediaFile.url contains the blob / url. For text layers this is undefined.
  mediaFile?: {
    id: string;
    name: string;
    type: "video" | "audio" | "image";
    size: number;
    url: string;
    thumbnail?: string;
    duration?: number;
    uploadProgress?: number;
    status: "uploading" | "success" | "error";
  };
  text?: string;
  startTime: number; // seconds
  duration: number; // seconds
  trackIndex: number;
  hidden?: boolean;
  muted?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  selected?: boolean;
  scale?: number;
  rotation?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  textCase?: "none" | "uppercase" | "lowercase" | "sentence";
}

interface TimelineCompositionProps {
  layers: TimelineLayer[];
  fps: number;
  width?: number;
  height?: number;
  isPreviewMode?: boolean;
  selectedLayerId?: string | null;
  onLayerSelect?: (layerId: string) => void;
  onLayerUpdate?: (layerId: string, updates: Partial<TimelineLayer>) => void;
}

/**
 * Individual layer component that can be selected and shows selection handles
 */
const EditableLayer: React.FC<{
  layer: TimelineLayer;
  isSelected: boolean;
  onSelect: () => void;
  isPreviewMode: boolean;
  compositionWidth: number;
  compositionHeight: number;
  onLayerUpdate?: (layerId: string, updates: Partial<TimelineLayer>) => void;
}> = ({
  layer,
  isSelected,
  onSelect,
  isPreviewMode,
  compositionWidth,
  compositionHeight,
  onLayerUpdate,
}) => {
  const [isDragging, setIsDragging] = React.useState(false);
  const [isResizing, setIsResizing] = React.useState<string | null>(null);
  const [dragStart, setDragStart] = React.useState({
    x: 0,
    y: 0,
    layerX: 0,
    layerY: 0,
  });
  const [resizeStart, setResizeStart] = React.useState({
    x: 0,
    y: 0,
    layerX: 0,
    layerY: 0,
    layerWidth: 0,
    layerHeight: 0,
  });

  const layerStyle: React.CSSProperties = {
    position: "absolute",
    left: layer.x ?? 0,
    top: layer.y ?? 0,
    width: layer.width ?? compositionWidth,
    height: layer.height ?? compositionHeight,
    cursor: isPreviewMode ? (isDragging ? "grabbing" : "grab") : "default",
    transform: `scale(${layer.scale ?? 1}) rotate(${layer.rotation ?? 0}deg)`,
    transformOrigin: "center center",
  };

  const selectionStyle: React.CSSProperties = {
    position: "absolute",
    inset: -2,
    border: "2px dashed #3B82F6",
    backgroundColor: "rgba(59, 130, 246, 0.1)",
    pointerEvents: "none",
    zIndex: 1000,
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isPreviewMode || !isSelected) return;

    e.stopPropagation();
    e.preventDefault();

    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      layerX: layer.x ?? 0,
      layerY: layer.y ?? 0,
    });
  };

  const handleResizeMouseDown = (e: React.MouseEvent, direction: string) => {
    if (!isPreviewMode || !isSelected) return;

    e.stopPropagation();
    e.preventDefault();

    setIsResizing(direction);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      layerX: layer.x ?? 0,
      layerY: layer.y ?? 0,
      layerWidth: layer.width ?? compositionWidth,
      layerHeight: layer.height ?? compositionHeight,
    });
  };

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const deltaX = e.clientX - dragStart.x;
        const deltaY = e.clientY - dragStart.y;

        const newX = Math.max(
          0,
          Math.min(
            dragStart.layerX + deltaX,
            compositionWidth - (layer.width ?? compositionWidth)
          )
        );
        const newY = Math.max(
          0,
          Math.min(
            dragStart.layerY + deltaY,
            compositionHeight - (layer.height ?? compositionHeight)
          )
        );

        onLayerUpdate?.(layer.id, { x: newX, y: newY });
      }

      if (isResizing) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;

        let newX = resizeStart.layerX;
        let newY = resizeStart.layerY;
        let newWidth = resizeStart.layerWidth;
        let newHeight = resizeStart.layerHeight;

        switch (isResizing) {
          case "nw-resize":
            newX = Math.max(0, resizeStart.layerX + deltaX);
            newY = Math.max(0, resizeStart.layerY + deltaY);
            newWidth = Math.max(50, resizeStart.layerWidth - deltaX);
            newHeight = Math.max(50, resizeStart.layerHeight - deltaY);
            break;
          case "ne-resize":
            newY = Math.max(0, resizeStart.layerY + deltaY);
            newWidth = Math.max(50, resizeStart.layerWidth + deltaX);
            newHeight = Math.max(50, resizeStart.layerHeight - deltaY);
            break;
          case "sw-resize":
            newX = Math.max(0, resizeStart.layerX + deltaX);
            newWidth = Math.max(50, resizeStart.layerWidth - deltaX);
            newHeight = Math.max(50, resizeStart.layerHeight + deltaY);
            break;
          case "se-resize":
            newWidth = Math.max(50, resizeStart.layerWidth + deltaX);
            newHeight = Math.max(50, resizeStart.layerHeight + deltaY);
            break;
          case "n-resize":
            newY = Math.max(0, resizeStart.layerY + deltaY);
            newHeight = Math.max(50, resizeStart.layerHeight - deltaY);
            break;
          case "s-resize":
            newHeight = Math.max(50, resizeStart.layerHeight + deltaY);
            break;
          case "w-resize":
            newX = Math.max(0, resizeStart.layerX + deltaX);
            newWidth = Math.max(50, resizeStart.layerWidth - deltaX);
            break;
          case "e-resize":
            newWidth = Math.max(50, resizeStart.layerWidth + deltaX);
            break;
        }

        // Constrain to composition bounds
        newWidth = Math.min(newWidth, compositionWidth - newX);
        newHeight = Math.min(newHeight, compositionHeight - newY);

        onLayerUpdate?.(layer.id, {
          x: newX,
          y: newY,
          width: newWidth,
          height: newHeight,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(null);
    };

    if (isDragging || isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [
    isDragging,
    isResizing,
    dragStart,
    resizeStart,
    layer.id,
    layer.width,
    layer.height,
    compositionWidth,
    compositionHeight,
    onLayerUpdate,
  ]);

  const handleClick = (e: React.MouseEvent) => {
    if (isPreviewMode && !isDragging) {
      e.stopPropagation();
      onSelect();
    }
  };

  const renderContent = () => {
    switch (layer.type) {
      case "video":
        if (!layer.mediaFile) return null;
        return (
          <RemotionVideo
            src={layer.mediaFile.url}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
            }}
          />
        );
      case "image":
        if (!layer.mediaFile) return null;
        return (
          <Img
            src={layer.mediaFile.url}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
            }}
          />
        );
      case "text": {
        // Apply text case transformation
        let txt = layer.text || "Sample Text";
        switch (layer.textCase) {
          case "uppercase":
            txt = txt.toUpperCase();
            break;
          case "lowercase":
            txt = txt.toLowerCase();
            break;
          case "sentence":
            txt = txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase();
            break;
          default:
            break;
        }

        const autoSize = Math.min(
          (layer.width ?? compositionWidth) / 6,
          (layer.height ?? compositionHeight) / 3
        );

        return (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              color: layer.color ?? "white",
              fontSize: layer.fontSize ?? autoSize,
              textAlign: "center",
              fontWeight: "bold",
              fontFamily: layer.fontFamily ?? "Inter, sans-serif",
              transform: `scale(${layer.scale ?? 1}) rotate(${layer.rotation ?? 0}deg)`,
              transformOrigin: "center center",
              wordBreak: "break-word",
              whiteSpace: "pre-wrap",
            }}
          >
            {txt}
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div style={layerStyle} onClick={handleClick} onMouseDown={handleMouseDown}>
      {renderContent()}
      {isSelected && isPreviewMode && <div style={selectionStyle} />}
      {isSelected && isPreviewMode && (
        <>
          {/* Corner resize handles */}
          <div
            style={{
              position: "absolute",
              top: -6,
              left: -6,
              width: 12,
              height: 12,
              backgroundColor: "#3B82F6",
              border: "2px solid white",
              borderRadius: "50%",
              cursor: "nw-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "nw-resize")}
          />
          <div
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              width: 12,
              height: 12,
              backgroundColor: "#3B82F6",
              border: "2px solid white",
              borderRadius: "50%",
              cursor: "ne-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "ne-resize")}
          />
          <div
            style={{
              position: "absolute",
              bottom: -6,
              left: -6,
              width: 12,
              height: 12,
              backgroundColor: "#3B82F6",
              border: "2px solid white",
              borderRadius: "50%",
              cursor: "sw-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "sw-resize")}
          />
          <div
            style={{
              position: "absolute",
              bottom: -6,
              right: -6,
              width: 12,
              height: 12,
              backgroundColor: "#3B82F6",
              border: "2px solid white",
              borderRadius: "50%",
              cursor: "se-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "se-resize")}
          />
          {/* Side resize handles */}
          <div
            style={{
              position: "absolute",
              top: -4,
              left: "50%",
              transform: "translateX(-50%)",
              width: 8,
              height: 8,
              backgroundColor: "#3B82F6",
              cursor: "n-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "n-resize")}
          />
          <div
            style={{
              position: "absolute",
              bottom: -4,
              left: "50%",
              transform: "translateX(-50%)",
              width: 8,
              height: 8,
              backgroundColor: "#3B82F6",
              cursor: "s-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "s-resize")}
          />
          <div
            style={{
              position: "absolute",
              left: -4,
              top: "50%",
              transform: "translateY(-50%)",
              width: 8,
              height: 8,
              backgroundColor: "#3B82F6",
              cursor: "w-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "w-resize")}
          />
          <div
            style={{
              position: "absolute",
              right: -4,
              top: "50%",
              transform: "translateY(-50%)",
              width: 8,
              height: 8,
              backgroundColor: "#3B82F6",
              cursor: "e-resize",
              zIndex: 1001,
            }}
            onMouseDown={(e) => handleResizeMouseDown(e, "e-resize")}
          />
        </>
      )}
    </div>
  );
};

/**
 * Renders the passed layers using Remotion primitives. The parent <Player /> should
 * supply durationInFrames that matches the outer timeline length and pass the layers
 * through `inputProps`.
 */
export const TimelineComposition: React.FC<TimelineCompositionProps> = ({
  layers,
  fps,
  width = 1280,
  height = 720,
  isPreviewMode = false,
  selectedLayerId = null,
  onLayerSelect,
  onLayerUpdate,
}) => {
  const frame = useCurrentFrame();
  const currentTime = frame / fps;

  // Filter layers that should be visible at current time
  const visibleLayers = layers
    .filter((l) => !l.hidden)
    .filter((l) => {
      const layerStart = l.startTime;
      const layerEnd = l.startTime + l.duration;
      return currentTime >= layerStart && currentTime < layerEnd;
    });

  const handleBackgroundClick = () => {
    if (isPreviewMode && onLayerSelect) {
      onLayerSelect(""); // Deselect all
    }
  };

  if (isPreviewMode) {
    // In preview mode, render layers directly with selection handles
    return (
      <AbsoluteFill
        style={{ backgroundColor: "black", width, height }}
        onClick={handleBackgroundClick}
      >
        {visibleLayers
          .sort((a, b) => a.trackIndex - b.trackIndex)
          .map((layer) => (
            <EditableLayer
              key={layer.id}
              layer={layer}
              isSelected={layer.id === selectedLayerId}
              onSelect={() => onLayerSelect?.(layer.id)}
              isPreviewMode={true}
              compositionWidth={width}
              compositionHeight={height}
              onLayerUpdate={(layerId, updates) => {
                onLayerUpdate?.(layerId, updates);
              }}
            />
          ))}
      </AbsoluteFill>
    );
  }

  // Regular playback mode - use Remotion sequences
  return (
    <AbsoluteFill style={{ backgroundColor: "black", width, height }}>
      {layers
        .sort((a, b) => a.trackIndex - b.trackIndex)
        .filter((l) => !l.hidden)
        .map((layer) => {
          const from = Math.round(layer.startTime * fps);
          const durationInFrames = Math.round(layer.duration * fps);

          switch (layer.type) {
            case "video":
              if (!layer.mediaFile) return null;
              return (
                <Sequence
                  key={layer.id}
                  from={from}
                  durationInFrames={durationInFrames}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: layer.x ?? 0,
                      top: layer.y ?? 0,
                      width: layer.width ?? width,
                      height: layer.height ?? height,
                      transform: `scale(${layer.scale ?? 1}) rotate(${layer.rotation ?? 0}deg)`,
                      transformOrigin: "center center",
                    }}
                  >
                    {/* Render video muted so we don't get duplicate audio */}
                    <RemotionVideo
                      src={layer.mediaFile.url}
                      muted
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </div>
                  {/* Separate audio track so sound plays reliably */}
                  <Audio
                    src={layer.mediaFile.url}
                    volume={layer.muted ? 0 : 1}
                  />
                </Sequence>
              );
            case "image":
              if (!layer.mediaFile) return null;
              return (
                <Sequence
                  key={layer.id}
                  from={from}
                  durationInFrames={durationInFrames}
                >
                  <Img
                    src={layer.mediaFile.url}
                    style={{
                      position: "absolute",
                      left: layer.x ?? 0,
                      top: layer.y ?? 0,
                      width: layer.width ?? width,
                      height: layer.height ?? height,
                      objectFit: "contain",
                      transform: `scale(${layer.scale ?? 1}) rotate(${layer.rotation ?? 0}deg)`,
                      transformOrigin: "center center",
                    }}
                  />
                </Sequence>
              );
            case "audio":
              if (!layer.mediaFile) return null;
              return (
                <Sequence
                  key={layer.id}
                  from={from}
                  durationInFrames={durationInFrames}
                >
                  <Audio
                    src={layer.mediaFile.url}
                    volume={layer.muted ? 0 : 1}
                  />
                </Sequence>
              );
            case "text":
              return (
                <Sequence
                  key={layer.id}
                  from={from}
                  durationInFrames={durationInFrames}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: layer.x ?? 0,
                      top: layer.y ?? 0,
                      width: layer.width ?? width,
                      height: layer.height ?? height,
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      color: "white",
                      fontSize: Math.min(
                        (layer.width ?? 400) / 6,
                        (layer.height ?? 200) / 3
                      ),
                      textAlign: "center",
                      fontWeight: "bold",
                      transform: `scale(${layer.scale ?? 1}) rotate(${layer.rotation ?? 0}deg)`,
                      transformOrigin: "center center",
                    }}
                  >
                    {layer.text || "Sample Text"}
                  </div>
                </Sequence>
              );
            default:
              return null;
          }
        })}
    </AbsoluteFill>
  );
};
