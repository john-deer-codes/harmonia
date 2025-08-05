"use client";
import { Repeat2, Settings, SendIcon, Plus, RefreshCw } from "lucide-react";
import { format, isAfter, isBefore } from "date-fns";
import { useState, useRef, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Helper function to generate random number between min and max (inclusive)
const randomBetween = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

// Auto-RT Configuration Modal
interface AutoRTModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: () => void;
  scheduledTime?: Date; // The scheduled time for the original post
  currentDraft?: any; // Current draft to save changes immediately
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Save function for immediate persistence
  onDraftUpdate?: (updatedDraft: any) => void; // Callback to update parent's draft state
}

const AutoRTModal: React.FC<AutoRTModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  scheduledTime,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  // State for retweet configurations (will be set by useEffect)
  const [retweets, setRetweets] = useState<any[]>([]);
  const [defaultRetweets, setDefaultRetweets] = useState<any[]>([]);
  const [showAddRetweetMenu, setShowAddRetweetMenu] = useState(false);
  const [hoveredRetweet, setHoveredRetweet] = useState<number | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Consolidated initialization logic - handles both saved settings and defaults
  useEffect(() => {
    if (!isOpen) {
      setIsInitialized(false);
      return;
    }

    if (isInitialized) return; // Prevent re-initialization

    console.log(
      "AutoRT: Initializing modal with draft:",
      currentDraft?.metadata?.autoRTSettings
    );

    // Check if we have saved settings first
    const savedSettings = currentDraft?.metadata?.autoRTSettings;
    if (
      savedSettings?.retweets &&
      Array.isArray(savedSettings.retweets) &&
      savedSettings.retweets.length > 0
    ) {
      console.log("AutoRT: Restoring saved retweets:", savedSettings.retweets);
      setRetweets(savedSettings.retweets);
      setDefaultRetweets(savedSettings.retweets);
      setIsInitialized(true);
      return;
    }

    // Generate defaults only if no saved settings exist
    console.log("AutoRT: No saved settings found, generating defaults");
    const baseTime = scheduledTime || new Date();

    // First retweet: random between 8-12 hours
    const firstHours = randomBetween(8, 12);
    const firstRetweetTime = new Date(
      baseTime.getTime() + firstHours * 60 * 60 * 1000
    );

    // Second retweet: 1 day + random between 1-8 hours
    const secondHours = randomBetween(1, 8);
    const secondRetweetTime = new Date(
      baseTime.getTime() + (24 + secondHours) * 60 * 60 * 1000
    );

    // Third retweet: 7 days + random time
    const thirdHours = randomBetween(0, 23);
    const thirdMinutes = randomBetween(0, 59);
    const thirdRetweetTime = new Date(
      baseTime.getTime() + 7 * 24 * 60 * 60 * 1000
    );
    thirdRetweetTime.setHours(thirdHours, thirdMinutes, 0, 0);

    const newDefaults = [
      {
        id: 1,
        type: "hours",
        value: firstHours,
        label: `RT after ${firstHours} hours`,
        preview:
          format(firstRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 2,
        type: "days-hours",
        days: 1,
        hours: secondHours,
        label: `RT 1 days, and ${secondHours} hours after original posting time`,
        preview:
          format(secondRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 3,
        type: "days-time",
        days: 7,
        time: format(thirdRetweetTime, "HH:mm"),
        label: `RT after 7 days, at ${format(thirdRetweetTime, "HH:mm")}`,
        preview:
          format(thirdRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
    ];

    setRetweets(newDefaults);
    setDefaultRetweets(newDefaults);
    setIsInitialized(true);
  }, [isOpen, currentDraft, scheduledTime, isInitialized]);

  // Check if current retweets are different from defaults
  const hasChangesFromDefaults = () => {
    if (retweets.length !== defaultRetweets.length) {
      return true;
    }

    return retweets.some((retweet, index) => {
      const defaultRetweet = defaultRetweets[index];
      if (!defaultRetweet) return true;

      // Compare relevant fields based on type
      if (retweet.type !== defaultRetweet.type) return true;

      if (retweet.type === "hours") {
        return retweet.value !== defaultRetweet.value;
      }

      if (retweet.type === "days-hours") {
        return (
          retweet.days !== defaultRetweet.days ||
          retweet.hours !== defaultRetweet.hours
        );
      }

      if (retweet.type === "days-time") {
        return (
          retweet.days !== defaultRetweet.days ||
          retweet.time !== defaultRetweet.time
        );
      }

      return false;
    });
  };

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showAddRetweetMenu &&
        dropdownRef.current &&
        addButtonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !addButtonRef.current.contains(event.target as Node)
      ) {
        setShowAddRetweetMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAddRetweetMenu]);

  // Auto-scroll when dropdown opens
  useEffect(() => {
    if (showAddRetweetMenu && dropdownRef.current) {
      setTimeout(() => {
        dropdownRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }, 100);
    }
  }, [showAddRetweetMenu]);

  const handleCancel = () => {
    onClose();
  };

  const handleEnable = async () => {
    // Save auto-RT settings when enabling
    if (currentDraft && saveContent) {
      const autoRTSettings = {
        enabled: true,
        retweets: retweets,
      };

      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          autoRTSettings: autoRTSettings,
        },
      };

      await saveContent(updatedDraft, false);

      // Notify parent of the updated draft state
      if (onDraftUpdate) {
        onDraftUpdate(updatedDraft);
      }
    }

    onEnable();
    onClose();
  };

  const handleResetDefaults = () => {
    const baseTime = scheduledTime || new Date();

    // First retweet: random between 8-12 hours
    const firstHours = randomBetween(8, 12);
    const firstRetweetTime = new Date(
      baseTime.getTime() + firstHours * 60 * 60 * 1000
    );

    // Second retweet: 1 day + random between 1-8 hours
    const secondHours = randomBetween(1, 8);
    const secondRetweetTime = new Date(
      baseTime.getTime() + (24 + secondHours) * 60 * 60 * 1000
    );

    // Third retweet: 7 days + random time
    const thirdHours = randomBetween(0, 23);
    const thirdMinutes = randomBetween(0, 59);
    const thirdRetweetTime = new Date(
      baseTime.getTime() + 7 * 24 * 60 * 60 * 1000
    );
    thirdRetweetTime.setHours(thirdHours, thirdMinutes, 0, 0);

    const newDefaults = [
      {
        id: 1,
        type: "hours",
        value: firstHours,
        label: `RT after ${firstHours} hours`,
        preview:
          format(firstRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 2,
        type: "days-hours",
        days: 1,
        hours: secondHours,
        label: `RT 1 days, and ${secondHours} hours after original posting time`,
        preview:
          format(secondRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 3,
        type: "days-time",
        days: 7,
        time: format(thirdRetweetTime, "HH:mm"),
        label: `RT after 7 days, at ${format(thirdRetweetTime, "HH:mm")}`,
        preview:
          format(thirdRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
    ];

    setRetweets(newDefaults);
    setDefaultRetweets(newDefaults);
  };

  const generateId = () => Math.max(...retweets.map((r) => r.id), 0) + 1;

  const handleAddRetweetOption = (option: string) => {
    const newId = generateId();
    const baseTime = scheduledTime || new Date();
    let newRetweet;

    switch (option) {
      case "hours":
        const hoursValue = 12;
        const hoursRetweetTime = new Date(
          baseTime.getTime() + hoursValue * 60 * 60 * 1000
        );
        newRetweet = {
          id: newId,
          type: "hours",
          value: hoursValue,
          label: `RT after ${hoursValue} hours`,
          preview:
            format(hoursRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      case "days-posting-time":
        const days = 2;
        const hours = 0;
        const daysRetweetTime = new Date(
          baseTime.getTime() + (days * 24 + hours) * 60 * 60 * 1000
        );
        newRetweet = {
          id: newId,
          type: "days-hours",
          days: days,
          hours: hours,
          label: `RT ${days} days, and ${hours} hours after original posting time`,
          preview:
            format(daysRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      case "days-specific-time":
        const specificDays = 3;
        const specificTime = "14:00";
        const specificRetweetTime = new Date(
          baseTime.getTime() + specificDays * 24 * 60 * 60 * 1000
        );
        specificRetweetTime.setHours(14, 0, 0, 0);
        newRetweet = {
          id: newId,
          type: "days-time",
          days: specificDays,
          time: specificTime,
          label: `RT after ${specificDays} days, at ${specificTime}`,
          preview:
            format(specificRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      default:
        return;
    }

    setRetweets([...retweets, newRetweet]);
    setShowAddRetweetMenu(false);
  };

  const handleDeleteRetweet = (id: number) => {
    setRetweets(retweets.filter((rt) => rt.id !== id));
  };

  const handleRetweetChange = (id: number, field: string, value: any) => {
    const baseTime = scheduledTime || new Date();

    setRetweets(
      retweets.map((rt) => {
        if (rt.id === id) {
          const updated = { ...rt, [field]: value };

          // Update label and preview based on type
          if (updated.type === "hours" && updated.value !== undefined) {
            const retweetTime = new Date(
              baseTime.getTime() + updated.value * 60 * 60 * 1000
            );
            updated.label = `RT after ${updated.value} hours`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          } else if (
            updated.type === "days-hours" &&
            updated.days !== undefined &&
            updated.hours !== undefined
          ) {
            const retweetTime = new Date(
              baseTime.getTime() +
                (updated.days * 24 + updated.hours) * 60 * 60 * 1000
            );
            updated.label = `RT ${updated.days} days, and ${updated.hours} hours after original posting time`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          } else if (
            updated.type === "days-time" &&
            updated.days !== undefined &&
            updated.time !== undefined
          ) {
            const retweetTime = new Date(
              baseTime.getTime() + updated.days * 24 * 60 * 60 * 1000
            );
            const [hours, minutes] = updated.time.split(":").map(Number);
            retweetTime.setHours(hours, minutes, 0, 0);
            updated.label = `RT after ${updated.days} days, at ${updated.time}`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          }

          return updated;
        }
        return rt;
      })
    );
  };

  const renderRetweetItem = (retweet: any) => {
    return (
      <div
        key={retweet.id}
        className="flex items-center gap-4 group"
        onMouseEnter={() => setHoveredRetweet(retweet.id)}
        onMouseLeave={() => setHoveredRetweet(null)}
      >
        <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-900 border-2 border-blue-400 flex items-center justify-center">
          <Repeat2 className="w-4 h-4 text-blue-400" />
        </div>
        <div className="flex-1">
          {retweet.type === "hours" && (
            <div className="flex items-center gap-2">
              <p className="text-foreground font-medium">RT after</p>
              <input
                type="number"
                value={retweet.value}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "value",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-16 px-2 py-1 bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
                max="24"
              />
              <p className="text-foreground font-medium">hours</p>
            </div>
          )}

          {retweet.type === "days-hours" && (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-foreground font-medium">RT</p>
              <input
                type="number"
                value={retweet.days}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "days",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
              />
              <p className="text-foreground font-medium">days, and</p>
              <input
                type="number"
                value={retweet.hours}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "hours",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                max="23"
              />
              <p className="text-foreground font-medium">hours</p>
              <p className="text-foreground font-medium">
                after original posting time
              </p>
            </div>
          )}

          {retweet.type === "days-time" && (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-foreground font-medium">RT after</p>
              <input
                type="number"
                value={retweet.days}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "days",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
              />
              <p className="text-foreground font-medium">days, at</p>
              <input
                type="time"
                value={retweet.time}
                onChange={(e) =>
                  handleRetweetChange(retweet.id, "time", e.target.value)
                }
                className="px-2 py-1 bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <p className="text-muted-foreground text-sm mt-1">{retweet.preview}</p>
        </div>

        {/* Delete button on hover */}
        {hoveredRetweet === retweet.id && (
          <button
            onClick={() => handleDeleteRetweet(retweet.id)}
            className="w-6 h-6 rounded-full bg-red-500/20 hover:bg-red-500/30 flex items-center justify-center transition-colors"
          >
            <svg
              className="w-4 h-4 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-neutral-200 dark:border-neutral-800 gradient-background p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-foreground p-4">
            Auto-Retweet
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <p className="text-muted-foreground leading-relaxed">
                Auto-RTs automatically retweet your post after publish so it
                reaches more of your followers. They are automatically removed
                after 12 hours.{" "}
                <a
                  href="#"
                  className="text-blue-400 hover:text-blue-300 underline"
                >
                  Learn more.
                </a>
              </p>

              <button className="inline-flex items-center text-sm text-muted-foreground hover:text-blue-400 transition-colors">
                <Settings className="w-4 h-4 mr-2" />
                Edit default settings
              </button>
            </div>

            {/* Timeline */}
            <div className="relative">
              {/* Vertical connecting line */}
              <div className="absolute left-4 top-10 bottom-4 w-0.5 bg-gradient-to-b from-green-400 via-blue-400 to-neutral-600 opacity-60 z-0"></div>

              <div className="space-y-6">
                {/* Post gets published */}
                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-900 border-2 border-green-400 flex items-center justify-center">
                    <SendIcon className="w-4 h-4 text-green-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-foreground font-medium">
                      Post gets published
                    </p>
                  </div>
                </div>

                {/* Dynamic Retweet Items */}
                {retweets.map((retweet, index) => (
                  <div key={retweet.id} className="relative z-10">
                    {renderRetweetItem(retweet)}
                  </div>
                ))}

                {/* Add a retweet */}
                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-900 border-2 border-dashed border-neutral-400 dark:border-neutral-600 flex items-center justify-center">
                    <Plus className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <button
                      ref={addButtonRef}
                      onClick={() => setShowAddRetweetMenu(!showAddRetweetMenu)}
                      className="text-muted-foreground hover:text-foreground transition-colors font-medium"
                    >
                      Add a retweet
                    </button>
                  </div>

                  {/* Add Retweet Dropdown Menu */}
                  {showAddRetweetMenu && (
                    <div
                      ref={dropdownRef}
                      className="absolute top-full left-12 mt-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg shadow-xl z-50 min-w-[280px]"
                    >
                      <div className="py-2">
                        <button
                          onClick={() => handleAddRetweetOption("hours")}
                          className="w-full px-4 py-3 text-left text-foreground hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after hours
                        </button>
                        <button
                          onClick={() =>
                            handleAddRetweetOption("days-posting-time")
                          }
                          className="w-full px-4 py-3 text-left text-foreground hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after days, at posting time
                        </button>
                        <button
                          onClick={() =>
                            handleAddRetweetOption("days-specific-time")
                          }
                          className="w-full px-4 py-3 text-left text-foreground hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after days, at a specific time
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 py-3 border-t border-neutral-300 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
          >
            Reset to defaults
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg"
            >
              {currentDraft?.metadata?.autoRTSettings?.enabled ||
              hasChangesFromDefaults()
                ? "Save changes"
                : "Enable auto-retweet"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AutoRTModal;
