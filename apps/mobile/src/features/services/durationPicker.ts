const pickerStepMinutes = 5;
const defaultMinutes = 60;
const maxMinutes = 23 * 60 + 55;

/**
 * The iOS countdown wheel reads hours and minutes from a Date. Turns a
 * minutes draft into that Date, rounded to the wheel's 5-minute step.
 */
export function durationToPickerDate(value: string): Date {
  const parsed = /^\d+$/.test(value) ? Number(value) : 0;
  const minutes = parsed > 0 ? parsed : defaultMinutes;
  const rounded = Math.min(
    maxMinutes,
    Math.max(
      pickerStepMinutes,
      Math.round(minutes / pickerStepMinutes) * pickerStepMinutes,
    ),
  );
  return new Date(2000, 0, 1, Math.floor(rounded / 60), rounded % 60, 0, 0);
}

/** Whole minutes chosen on the wheel; never zero, so a service always lasts. */
export function durationFromPickerDate(value: Date): number {
  const minutes = value.getHours() * 60 + value.getMinutes();
  return Math.max(pickerStepMinutes, minutes);
}
