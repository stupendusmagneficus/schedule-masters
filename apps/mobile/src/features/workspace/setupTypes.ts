import type { MessageKey } from "@schedule-app/i18n";
import {
  type BookingIntervalMinutes,
  defaultBookingIntervalMinutes,
} from "./bookingInterval";

export type SetupStep = 1 | 2 | 3 | 4;

export type OnboardingDraft = {
  readonly name: string;
  readonly slug: string;
  readonly serviceName: string;
  readonly price: string;
  readonly duration: string;
  readonly bookingIntervalMinutes: BookingIntervalMinutes;
  readonly workingDays: ReadonlyArray<number>;
  readonly startTime: string;
  readonly endTime: string;
};

export type SetupTranslator = (key: MessageKey) => string;

export const onboardingDraftStorageKey = (userId: string) =>
  `schedule-masters:onboarding-draft:${userId}`;

export function createDefaultOnboardingDraft(): OnboardingDraft {
  return {
    name: "",
    slug: "",
    serviceName: "",
    price: "",
    duration: "60",
    bookingIntervalMinutes: defaultBookingIntervalMinutes,
    workingDays: [1, 2, 3, 4, 5],
    startTime: "09:00",
    endTime: "18:00",
  };
}
