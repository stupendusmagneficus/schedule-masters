import { useCallback, useState } from "react";

import {
  type CustomerlessDraft,
  type CustomerlessValidationError,
  validateCustomerlessDraft,
} from "./customerlessAppointment";
import { RescheduleConflictError } from "./rescheduleAppointment";

type UseCustomerlessFormOptions = {
  readonly initialDraft: CustomerlessDraft;
  /** Saves the draft; throws RescheduleConflictError when the time is taken. */
  readonly onSave: (
    draft: CustomerlessDraft,
    options: { readonly allowOverlap: boolean },
  ) => Promise<void>;
};

/** State of the "booking without a client" form, for a new or saved booking. */
export function useCustomerlessForm({
  initialDraft,
  onSave,
}: UseCustomerlessFormOptions) {
  const [draft, setDraft] = useState(initialDraft);
  const [validationError, setValidationError] =
    useState<CustomerlessValidationError | null>(null);
  const [hasFailed, setFailed] = useState(false);
  // The time is taken; the master decides whether to save anyway.
  const [hasConflict, setConflict] = useState(false);
  const [isSaving, setSaving] = useState(false);

  const reset = useCallback((next: CustomerlessDraft) => {
    setDraft(next);
    setValidationError(null);
    setFailed(false);
    setConflict(false);
  }, []);

  function update(patch: Partial<CustomerlessDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setValidationError(null);
    setFailed(false);
    setConflict(false);
  }

  /** Runs a save or a delete with the shared busy and error state. */
  async function run(action: () => Promise<void>) {
    setSaving(true);
    setFailed(false);
    try {
      await action();
    } catch (error) {
      if (error instanceof RescheduleConflictError) setConflict(true);
      else setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  async function submit(allowOverlap = false) {
    const error = validateCustomerlessDraft(draft);
    setValidationError(error);
    if (error) return;
    await run(() => onSave(draft, { allowOverlap }));
  }

  return {
    dismissConflict: () => setConflict(false),
    draft,
    hasConflict,
    hasFailed,
    isSaving,
    reset,
    run,
    submit,
    update,
    validationError,
  };
}

export type CustomerlessForm = ReturnType<typeof useCustomerlessForm>;
