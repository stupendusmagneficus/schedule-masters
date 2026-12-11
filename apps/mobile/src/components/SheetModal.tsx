import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors } from "../theme/tokens";
import { useModalDismissed } from "./useModalDismissed";

// DESIGN.md motion rule: 220ms for panels.
const panelDurationMs = 220;

type SheetModalProps = {
  readonly backdropAccessibilityLabel?: string;
  readonly children: ReactNode;
  /** Height constraints of the sliding frame; defaults to max 85% of screen. */
  readonly frameStyle?: StyleProp<ViewStyle>;
  readonly onClose: () => void;
  /** Runs once the native modal is fully gone; open the next modal here. */
  readonly onDismissed?: () => void;
  readonly sheetStyle: StyleProp<ViewStyle>;
  readonly statusBarTranslucent?: boolean;
  readonly visible: boolean;
};

/**
 * Bottom sheet shell: the dimmed backdrop fades in place while only the sheet
 * slides up. A native `animationType="slide"` Modal would slide the backdrop
 * up from the bottom together with the sheet.
 */
export function SheetModal({
  backdropAccessibilityLabel,
  children,
  frameStyle,
  onClose,
  onDismissed,
  sheetStyle,
  statusBarTranslucent = false,
  visible,
}: SheetModalProps) {
  const { height: windowHeight } = useWindowDimensions();
  const [isMounted, setMounted] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReducedMotion();
  const handleDismiss = useModalDismissed(isMounted, onDismissed);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const animation = Animated.timing(progress, {
      duration: reduceMotion ? 0 : panelDurationMs,
      easing: Easing.in(Easing.cubic),
      toValue: 0,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) setMounted(false);
    });
    return () => animation.stop();
  }, [progress, reduceMotion, visible]);

  useEffect(() => {
    if (!isMounted || !visible) return;
    const animation = Animated.timing(progress, {
      duration: reduceMotion ? 0 : panelDurationMs,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isMounted, progress, reduceMotion, visible]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [sheetHeight || windowHeight, 0],
  });

  return (
    <Modal
      accessibilityViewIsModal
      animationType="none"
      onDismiss={handleDismiss}
      onRequestClose={onClose}
      statusBarTranslucent={statusBarTranslucent}
      transparent
      visible={isMounted}
    >
      <View style={styles.root}>
        <Animated.View
          pointerEvents={visible ? "auto" : "none"}
          style={[styles.backdrop, { opacity: progress }]}
        >
          <Pressable
            accessibilityElementsHidden={!backdropAccessibilityLabel}
            accessibilityLabel={backdropAccessibilityLabel}
            accessibilityRole={
              backdropAccessibilityLabel ? "button" : undefined
            }
            accessible={Boolean(backdropAccessibilityLabel)}
            importantForAccessibility={
              backdropAccessibilityLabel ? "auto" : "no-hide-descendants"
            }
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          onLayout={(event: LayoutChangeEvent) =>
            setSheetHeight(event.nativeEvent.layout.height)
          }
          style={[
            styles.sheetFrame,
            frameStyle,
            { transform: [{ translateY }] },
          ]}
        >
          <SafeAreaView edges={["bottom"]} style={sheetStyle}>
            {children}
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduceMotion;
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
  },
  root: { flex: 1, justifyContent: "flex-end" },
  sheetFrame: { maxHeight: "85%", width: "100%" },
});
