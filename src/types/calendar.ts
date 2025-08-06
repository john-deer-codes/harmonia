// /types/calendar.ts

import { DraftStatus } from "@prisma/client";

export type CalendarViewType = "week" | "month";

export interface CalendarViewProps {
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onEventDrop: (event: CalendarEvent, start: Date) => void;
  onSlotClick: (start: Date) => void;
  onEventCreate: (event: Partial<CalendarEvent>) => void;
  onEventUpdate: (event: CalendarEvent) => void;
  onEventDelete?: (event: CalendarEvent) => void;
  viewType: CalendarViewType;
  timezone: string;
}

export interface DragState {
  isDragging: boolean;
  draggedEvent: CalendarEvent | null;
  dragSource: {
    date: Date;
    position: { x: number; y: number };
  } | null;
  dropTarget: {
    date: Date;
    position: { x: number; y: number };
  } | null;
}

export interface DraggedEventMetadata {
  sourceDate: Date;
  eventId: string;
  eventType: string;
}

export type ContentType = "tweet" | "thread";

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  type?: ContentType;
  tags?: string[];
  isEmptySlot?: boolean;
  isDeletable?: boolean;
  status?: DraftStatus;
  providers?: string[]; // List of providers present in the content
  scheduledFor?: Date;
  iconType?: string; // e.g., 'send' for published posts
  slotId?: string;
  campaignId?: string;
  teamSlotId?: string;
  scheduledAt?: Date;
  // Event source identification
  eventSource?: 'app' | 'google_calendar' | 'user_calendar';
  googleEventId?: string; // Original Google Calendar event ID if from Google
  isUserCalendarEvent?: boolean; // Quick flag to identify user's personal events
}

export interface DragPosition {
  x: number;
  y: number;
}

export interface DragTarget {
  day: number;
  hour: number;
}
