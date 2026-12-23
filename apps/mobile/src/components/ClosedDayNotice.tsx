import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatDate } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";
import type { useClosedDay } from "../features/availability/useClosedDay";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DateTimePickerField } from "./DateTimePickerField";

type ClosedDayNoticeProps = {
  readonly closedDay: Pick<
    ReturnType<typeof useClosedDay>,
    "changeHours" | "hours"
  >;
  readonly date: string;
  readonly locale: SupportedLocale;
  readonly t: (key: MessageKey) => string;
};

/**
 * Shown instead of free times on a day off, with the hours it would get.
 * The form's main button opens the day, so it is never below the fold.
 */
export function ClosedDayNotice({
  closedDay: { changeHours, hours },
  date,
  locale,
  t,
}: ClosedDayNoticeProps) {
  return (
    <View style={styles.notice} testID="closed-day-notice">
      <View style={styles.copy}>
        <Text style={styles.title}>{t("mobile.closedDayTitle")}</Text>
        <Text style={styles.description}>
          {t("mobile.closedDayDescription").replace(
            "{date}",
            formatDate(new Date(`${date}T12:00:00.000Z`), locale, {
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            }),
          )}
        </Text>
      </View>
      <View style={styles.hours}>
        <View style={styles.hoursField}>
          <DateTimePickerField
            label={t("mobile.calendarDayStart")}
            locale={locale}
            mode="time"
            onChange={(startLocalTime) => changeHours({ startLocalTime })}
            placeholder={t("mobile.personalBlockTimePlaceholder")}
            t={t}
            value={hours.startLocalTime}
          />
        </View>
        <View style={styles.hoursField}>
          <DateTimePickerField
            label={t("mobile.calendarDayEnd")}
            locale={locale}
            mode="time"
            onChange={(endLocalTime) => changeHours({ endLocalTime })}
            placeholder={t("mobile.personalBlockTimePlaceholder")}
            t={t}
            value={hours.endLocalTime}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { gap: 4 },
  description: { ...typography.caption, color: colors.secondaryText },
  hours: { flexDirection: "row", gap: 12 },
  hoursField: { flex: 1 },
  notice: {
    borderColor: colors.border,
    borderRadius: radii.surface,
    borderWidth: 1,
    gap: 16,
    padding: 16,
  },
  title: { ...typography.section, color: colors.primaryText },
});
