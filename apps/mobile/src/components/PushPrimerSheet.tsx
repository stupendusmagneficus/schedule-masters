import type { MessageKey } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { BottomSheet } from "./BottomSheet";

type PushPrimerSheetProps = {
  readonly onEnable: () => void;
  readonly onLater: () => void;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
};

/** Explains notifications before the one-time iOS permission prompt. */
export function PushPrimerSheet({
  onEnable,
  onLater,
  t,
  visible,
}: PushPrimerSheetProps) {
  return (
    <BottomSheet
      closeLabel={t("mobile.pushPrimerLater")}
      onClose={onLater}
      title={t("mobile.pushPrimerTitle")}
      visible={visible}
    >
      <View style={styles.content}>
        <Text style={styles.body}>{t("mobile.pushPrimerBody")}</Text>
        <ActionButton
          label={t("mobile.pushPrimerEnable")}
          onPress={onEnable}
          variant="primary"
        />
        <ActionButton
          label={t("mobile.pushPrimerLater")}
          onPress={onLater}
          variant="quiet"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { ...typography.body, color: colors.secondaryText },
  content: { gap: 12, paddingBottom: 24, paddingHorizontal: 20 },
});
