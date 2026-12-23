import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useRef, useState } from "react";

import { moveCalendarAppointment } from "./customerlessAppointment";
import type { MasterAppointment } from "./manualBooking";
import {
  moveCancelsPayment,
  RescheduleConflictError,
} from "./rescheduleAppointment";

export type CalendarMove = {
  readonly appointment: MasterAppointment;
  /**
   * "saving" while the server answers a plain move, "conflict" while the
   * master decides, "forcing" while a confirmed overlap is saved.
   */
  readonly phase: "conflict" | "forcing" | "saving";
  /** What the master confirms: a taken time or a cancelled payment. */
  readonly reason: "busy" | "payment";
  readonly startsAt: string;
};

type UseCalendarMoveOptions = {
  readonly client: SupabaseClient<Database> | null;
  /** Reloads the calendar; the moved card stays at its new place meanwhile. */
  readonly onMoved: () => Promise<void>;
  readonly onFailed: () => void;
  readonly workspaceId: string;
};

/**
 * A booking dropped in the week view moves right away. When the new time is
 * taken or outside the schedule, the move waits for the master to confirm it
 * or cancel it (owner feedback 18.12, as in Altegio). A paid visit moved to
 * the future asks first, because its payment is cancelled.
 */
export function useCalendarMove({
  client,
  onFailed,
  onMoved,
  workspaceId,
}: UseCalendarMoveOptions) {
  const [move, setMove] = useState<CalendarMove | null>(null);
  const busy = useRef(false);

  const run = useCallback(
    async (
      appointment: MasterAppointment,
      startsAt: string,
      confirmed: {
        readonly allowOverlap: boolean;
        readonly cancelPayment: boolean;
      },
    ) => {
      if (!client || busy.current) return;
      const { allowOverlap, cancelPayment } = confirmed;
      if (!cancelPayment && moveCancelsPayment(appointment, startsAt)) {
        setMove({
          appointment,
          phase: "conflict",
          reason: "payment",
          startsAt,
        });
        return;
      }
      busy.current = true;
      setMove({
        appointment,
        phase: allowOverlap || cancelPayment ? "forcing" : "saving",
        reason: allowOverlap ? "busy" : "payment",
        startsAt,
      });
      try {
        await moveCalendarAppointment(
          client,
          workspaceId,
          appointment,
          startsAt,
          { allowOverlap, cancelPayment },
        );
        await onMoved();
        setMove(null);
      } catch (error) {
        if (!allowOverlap && error instanceof RescheduleConflictError) {
          setMove({ appointment, phase: "conflict", reason: "busy", startsAt });
        } else {
          setMove(null);
          onFailed();
        }
      } finally {
        busy.current = false;
      }
    },
    [client, onFailed, onMoved, workspaceId],
  );

  const start = useCallback(
    (appointment: MasterAppointment, startsAt: string) => {
      if (move) return;
      void run(appointment, startsAt, {
        allowOverlap: false,
        cancelPayment: false,
      });
    },
    [move, run],
  );

  const confirm = useCallback(() => {
    if (move?.phase !== "conflict") return;
    // The payment is asked about first, so a taken time is the last question.
    void run(move.appointment, move.startsAt, {
      allowOverlap: move.reason === "busy",
      cancelPayment: moveCancelsPayment(move.appointment, move.startsAt),
    });
  }, [move, run]);

  const cancel = useCallback(() => {
    if (!busy.current) setMove(null);
  }, []);

  return { cancel, confirm, move, start };
}
