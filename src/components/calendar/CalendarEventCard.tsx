import { CalendarEvent } from "@/types/calendar";
import { Calendar as CalendarIcon, Send } from "lucide-react";
import { Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "../ui/card";
import React from "react";
import DraftPicker from "../ui/DraftPicker";
import { Plus } from "lucide-react";
import {
  IconBrandLinkedin,
  IconBrandX,
  IconBrandTiktok,
} from "@tabler/icons-react";

// Update DRAFT_PASTEL_COLORS to use the hover color as the default
export const DRAFT_PASTEL_COLORS = [
  "bg-[#6EE7B7]/70 border-[#6EE7B7]/80", // green
  "bg-[#FCD34D]/70 border-[#FCD34D]/80", // yellow
  "bg-[#F87171]/70 border-[#F87171]/80", // red
  "bg-[#60A5FA]/70 border-[#60A5FA]/80", // blue
  "bg-[#A78BFA]/70 border-[#A78BFA]/80", // purple
  "bg-[#F472B6]/70 border-[#F472B6]/80", // pink
  "bg-[#F9A8D4]/70 border-[#F9A8D4]/80", // rose
];

function getDraftColorClass(eventId: string) {
  let hash = 0;
  for (let i = 0; i < eventId.length; i++) {
    hash = eventId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % DRAFT_PASTEL_COLORS.length;
  return DRAFT_PASTEL_COLORS[idx];
}

// Update EVENT_TYPE_STYLES to use the hover color as the default
export const EVENT_TYPE_STYLES: Record<string, string> = {
  default: "bg-[#1D9BF0]/70 border-[#1D9BF0]/80",
  community: "bg-[#00BA7C]/30 border-[#00BA7C]/40",
  educational: "bg-blue-200/70 border-blue-200/80", // swapped from purple
  meme: "bg-[#F91880]/30 border-[#F91880]/40",
  challenge: "bg-[#FFD400]/30 border-[#FFD400]/40",
  tweet: "bg-[#1D9BF0]/70 border-[#1D9BF0]/80",
  thread: "bg-[#1D9BF0]/70 border-[#1D9BF0]/80",
  published: "bg-neutral-700/30 border-border/40 opacity-75",
};

export { getDraftColorClass };

// Provider icon mapping
const PROVIDER_ICONS: Record<string, React.ReactNode> = {
  twitter: <IconBrandX width={16} height={16} title="Twitter/X" />,
  x: <IconBrandX width={16} height={16} title="Twitter/X" />,
  linkedIn: <IconBrandLinkedin width={16} height={16} title="LinkedIn" />,
  tiktok: <IconBrandTiktok width={16} height={16} title="TikTok" />,
  // Add more as needed
};

export default function CalendarEventCard({
  event,
  onClick,
  onDragStart,
  onDragEnd,
  index,
  totalEvents,
  onAddToSlot,
  style,
  lightMode = false, // <-- add this prop
}: {
  event: CalendarEvent;
  onClick: (event: CalendarEvent) => void;
  onDragStart: (event: CalendarEvent, e: React.DragEvent) => void;
  onDragEnd: () => void;
  index: number;
  totalEvents: number;
  onAddToSlot?: (content: any, slotEvent: CalendarEvent) => void;
  style?: React.CSSProperties;
  lightMode?: boolean;
}) {
  const isPublished = event.status === "published";
  const isSlotOrCampaign = !!event.slotId || !!event.campaignId;
  const [showPicker, setShowPicker] = React.useState(false);

  // Light mode color maps
  const LIGHT_EVENT_TYPE_STYLES: Record<string, string> = {
    default: "bg-blue-50 border-blue-200 text-gray-700",
    community: "bg-green-50 border-green-200 text-gray-700",
    educational: "bg-purple-50 border-purple-200 text-gray-700",
    meme: "bg-pink-50 border-pink-200 text-gray-700",
    challenge: "bg-yellow-50 border-yellow-200 text-gray-700",
    tweet: "bg-blue-50 border-blue-200 text-gray-700",
    thread: "bg-blue-50 border-blue-200 text-gray-700",
    published: "bg-gray-200 border-gray-300 text-gray-500 opacity-75",
    content: "bg-blue-50 border-blue-200 text-gray-700",
  };
  const LIGHT_DRAFT_PASTEL_COLORS = [
    "bg-green-50 border-green-200 text-gray-700", // green
    "bg-yellow-50 border-yellow-200 text-gray-700", // yellow
    "bg-red-50 border-red-200 text-gray-700", // red
    "bg-blue-50 border-blue-200 text-gray-700", // blue
    "bg-purple-50 border-purple-200 text-gray-700", // purple
    "bg-pink-50 border-pink-200 text-gray-700", // pink
    "bg-rose-50 border-rose-200 text-gray-700", // rose
  ];
  function getLightDraftColorClass(eventId: string) {
    let hash = 0;
    for (let i = 0; i < eventId.length; i++) {
      hash = eventId.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idx = Math.abs(hash) % LIGHT_DRAFT_PASTEL_COLORS.length;
    return LIGHT_DRAFT_PASTEL_COLORS[idx];
  }

  if (event.isEmptySlot) {
    return (
      <div
        className={
          lightMode
            ? "absolute inset-x-0 inset-y-0 flex items-center justify-center bg-gray-100 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-200 transition-all"
            : "absolute inset-x-0 inset-y-0 flex items-center justify-center bg-card/40 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-accent/60 transition-all"
        }
        onClick={() => setShowPicker(true)}
      >
        <Plus
          className={
            lightMode
              ? "w-8 h-8 text-muted-foreground hover:text-gray-700 transition-colors"
              : "w-8 h-8 text-muted-foreground hover:text-foreground transition-colors"
          }
        />
        {showPicker && (
          <DraftPicker
            isOpen={showPicker}
            onClose={() => setShowPicker(false)}
            onSelect={(content) => {
              setShowPicker(false);
              if (onAddToSlot) onAddToSlot(content, event);
            }}
            title="Pick a draft to schedule"
          />
        )}
      </div>
    );
  }
  return (
    <Card
      key={event.id}
      draggable={!isPublished && !isSlotOrCampaign}
      onDragStart={
        !isPublished && !isSlotOrCampaign
          ? (e) => onDragStart(event, e)
          : undefined
      }
      onDragEnd={onDragEnd}
      onClick={(e) => {
        e.stopPropagation();
        onClick(event);
      }}
      className={cn(
        "absolute inset-x-0 cursor-pointer p-2 transition-all duration-150",
        "hover:z-50 hover:scale-[1.03] shadow-lg hover:shadow-2xl",
        lightMode
          ? "rounded-xl border overflow-hidden text-gray-700"
          : "text-gray-100 rounded-xl border overflow-hidden",
        event.isEmptySlot
          ? lightMode
            ? "border-dashed border-gray-300 bg-gray-100"
            : "border-dashed border-border bg-card/40"
          : event.status &&
              (lightMode
                ? LIGHT_EVENT_TYPE_STYLES[event.status]
                : EVENT_TYPE_STYLES[event.status])
            ? lightMode
              ? LIGHT_EVENT_TYPE_STYLES[event.status]
              : EVENT_TYPE_STYLES[event.status]
            : lightMode
              ? getLightDraftColorClass(event.id)
              : getDraftColorClass(event.id),
        "group",
        totalEvents > 1 && index > 0
          ? lightMode
            ? "bg-gray-100 !bg-opacity-100 shadow-2xl shadow-gray-400/40"
            : "bg-card !bg-opacity-100 shadow-2xl shadow-black/40"
          : "",
        isSlotOrCampaign ? "cursor-not-allowed opacity-70" : ""
      )}
      style={{
        height: "120px",
        ...(style?.transform ? { transform: style.transform } : {}),
        ...(style?.zIndex ? { zIndex: style.zIndex } : {}),
      }}
    >
      {/* Top row: time, controls, platform icon, scheduled icon */}
      <div className="flex items-center justify-between mb-1">
        <span
          className={
            lightMode
              ? "text-[11px] font-bold text-foreground bg-muted/80 rounded px-1.5 py-0.5 shadow-sm"
              : "text-[11px] font-bold text-gray-900 bg-white/80 rounded px-1.5 py-0.5 shadow-sm"
          }
        >
          {event.start
            ? new Date(event.start).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "--:--"}
        </span>
        <div className="flex items-center gap-1">
          {isSlotOrCampaign && (
            <span title="Slot or Campaign Content">
              <Megaphone
                className={
                  lightMode
                    ? "w-4 h-4 text-amber-500"
                    : "w-4 h-4 text-amber-400"
                }
              />
            </span>
          )}
          {event.scheduledFor &&
            (event.iconType === "send" ? (
              <Send
                className={
                  lightMode ? "w-4 h-4 text-blue-500" : "w-4 h-4 text-[#1D9BF0]"
                }
              />
            ) : (
              <CalendarIcon
                className={
                  lightMode ? "w-4 h-4 text-gray-700" : "w-4 h-4 text-gray-700"
                }
              />
            ))}
          {/* Provider icons */}
          {event.providers && event.providers.length > 0 && (
            <span className="flex items-center gap-1">
              {event.providers.map((provider) =>
                PROVIDER_ICONS[provider] ? (
                  <span key={provider}>{PROVIDER_ICONS[provider]}</span>
                ) : (
                  <span
                    key={provider}
                    className="text-xs font-semibold px-1 rounded bg-gray-200 text-gray-700"
                  >
                    {provider}
                  </span>
                )
              )}
            </span>
          )}
          <button
            className={
              lightMode
                ? "text-muted-foreground hover:text-gray-700 p-0.5 rounded hover:bg-gray-200/60 text-[11px]"
                : "text-muted-foreground hover:text-foreground p-0.5 rounded hover:bg-accent/60 text-[11px]"
            }
          >
            <span aria-label="More">⋯</span>
          </button>
        </div>
      </div>
      {/* Title and snippet */}
      <div
        className={
          lightMode
            ? "text-xs font-semibold text-gray-900 mb-1 line-clamp-2"
            : "text-xs font-semibold text-gray-100 mb-1 line-clamp-2"
        }
      >
        {event.title}
      </div>
      {/* Tags at bottom left */}
      {event.tags && event.tags.length > 0 && (
        <div className="absolute bottom-2 left-2 flex gap-1 flex-wrap">
          {event.tags.slice(0, 3).map((tag: string) => (
            <span
              key={tag}
              className={
                lightMode
                  ? "rounded-full px-2 py-0.5 text-[11px] font-medium bg-muted text-foreground"
                  : "rounded-full px-2 py-0.5 text-[11px] font-medium bg-gray-200 text-gray-800"
              }
              title="Tag (may be from slot)"
            >
              {tag}
            </span>
          ))}
          {event.tags.length > 3 && (
            <span
              className={
                lightMode
                  ? "text-[11px] text-gray-500"
                  : "text-[11px] text-muted-foreground"
              }
            >
              +{event.tags.length - 3}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
