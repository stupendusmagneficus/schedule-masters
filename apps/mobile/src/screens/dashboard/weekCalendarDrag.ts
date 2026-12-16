import { WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT } from "./weekCalendarTouchTarget";

/** Dragged bookings snap to quarter hours. */
export const WEEK_DRAG_STEP_MINUTES = 15;

export type WeekDragTargetInput = {
  readonly columnWidth: number;
  readonly dayCount: number;
  /** Finger offset from where the drag started, in points. */
  readonly dx: number;
  readonly dy: number;
  readonly durationMinutes: number;
  readonly fromDayIndex: number;
  readonly gridEndMinute: number;
  readonly gridStartMinute: number;
  readonly startMinute: number;
};

/** The day column and local start minute under a dragged booking. */
export function getWeekDragTarget({
  columnWidth,
  dayCount,
  dx,
  dy,
  durationMinutes,
  fromDayIndex,
  gridEndMinute,
  gridStartMinute,
  startMinute,
}: WeekDragTargetInput): { dayIndex: number; minute: number } {
  const dayIndex = Math.min(
    Math.max(fromDayIndex + Math.round(dx / Math.max(columnWidth, 1)), 0),
    Math.max(dayCount - 1, 0),
  );
  const rawShift = (dy / WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT) * 30;
  const shift =
    Math.round(rawShift / WEEK_DRAG_STEP_MINUTES) * WEEK_DRAG_STEP_MINUTES;
  const latestStart = Math.max(
    gridEndMinute - durationMinutes,
    gridStartMinute,
  );
  const minute = Math.min(
    Math.max(startMinute + shift, gridStartMinute),
    latestStart,
  );
  return { dayIndex, minute };
}
