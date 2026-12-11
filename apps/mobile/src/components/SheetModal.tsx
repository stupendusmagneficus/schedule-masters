import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type GestureResponderHandlers,
  type LayoutChangeEvent,
  Modal,
  PanResponder,
  type PanResponderGestureState,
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

// DESIGN.md motion rule: 220ms for panels. Exits are a little shorter and
// accelerate without the slow start of a cubic ease-in, which read as lag.
const panelDurationMs = 220;
const closeDurationMs = 200;
const openEasing = Easing.bezier(0.2, 0.9, 0.3, 1);
const closeEasing = Easing.bezier(0.3, 0, 0.8, 0.2);
const closeWatchdogMs = closeDurationMs + 300;
// Swipe down: close past a quarter of the sheet (at most 120 pt) or on a
// quick flick; otherwise the sheet springs back.
const dismissDistance = 120;
const dismissVelocity = 1;

function once(callback: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    callback();
  };
}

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
const SheetCloseContext = createContext<(() => void) | null>(null);

/**
 * Close action for buttons inside a sheet (for example the header ×). It
 * slides the sheet away first and tells the parent afterwards, so a heavy
 * parent re-render cannot delay or stutter the exit animation.
 */
export function useSheetRequestClose(fallback: () => void): () => void {
  return useContext(SheetCloseContext) ?? fallback;
}

const SheetDragContext = createContext<GestureResponderHandlers | null>(null);

/**
 * Area that drags the sheet down (the grab handle and the header). Taps on
 * buttons inside it still work: the gesture starts only on a vertical move.
 */
export function SheetDragArea({
  children,
  style,
}: {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}) {
  const panHandlers = useContext(SheetDragContext);
  return (
    <View {...(panHandlers ?? {})} style={style}>
      {children}
    </View>
  );
}

function isDownwardDrag(gesture: PanResponderGestureState) {
  return gesture.dy > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx);
}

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
  const drag = useRef(new Animated.Value(0)).current;
  const sheetHeightRef = useRef(0);
  sheetHeightRef.current = sheetHeight;
  const reduceMotion = useReducedMotion();
  const handleDismiss = useModalDismissed(isMounted, onDismissed);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // True once the sheet has already slid away on its own (requestClose).
  const hiddenBeforeClose = useRef(false);
  const [isClosing, setClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (hiddenBeforeClose.current) return;
    hiddenBeforeClose.current = true;
    setClosing(true);
    const close = once(() => onCloseRef.current());
    Animated.timing(progress, {
      duration: reduceMotion ? 0 : closeDurationMs,
      easing: closeEasing,
      toValue: 0,
      useNativeDriver: true,
    }).start(close);
    // Never leave an invisible sheet on screen if the animation callback is
    // lost (an interrupted or throttled animation): it would block all taps.
    setTimeout(close, closeWatchdogMs);
  }, [progress, reduceMotion]);

  const panHandlers = useMemo(() => {
    const springBack = () =>
      Animated.spring(drag, {
        bounciness: 0,
        toValue: 0,
        useNativeDriver: true,
      }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => isDownwardDrag(gesture),
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        isDownwardDrag(gesture),
      onPanResponderMove: (_event, gesture) =>
        drag.setValue(Math.max(0, gesture.dy)),
      onPanResponderRelease: (_event, gesture) => {
        const threshold = Math.min(
          dismissDistance,
          Math.max(sheetHeightRef.current / 4, 1),
        );
        if (gesture.dy > threshold || gesture.vy > dismissVelocity) {
          requestClose();
        } else {
          springBack();
        }
      },
      onPanResponderTerminate: springBack,
      onPanResponderTerminationRequest: () => false,
    }).panHandlers;
  }, [drag, requestClose]);

  useEffect(() => {
    if (visible) {
      drag.setValue(0);
      hiddenBeforeClose.current = false;
      setClosing(false);
      setMounted(true);
      return;
    }
    if (hiddenBeforeClose.current) {
      setMounted(false);
      setSheetHeight(0);
      return;
    }
    const unmount = once(() => {
      setMounted(false);
      setSheetHeight(0);
    });
    const animation = Animated.timing(progress, {
      duration: reduceMotion ? 0 : closeDurationMs,
      easing: closeEasing,
      toValue: 0,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) unmount();
    });
    // Same guard as in requestClose: the sheet must leave even when the
    // animation's end callback never arrives.
    const watchdog = setTimeout(unmount, closeWatchdogMs);
    return () => {
      animation.stop();
      clearTimeout(watchdog);
    };
  }, [drag, progress, reduceMotion, visible]);

  // Start sliding in only after the sheet is measured: changing the slide
  // distance mid-animation made the sheet jump.
  const isMeasured = sheetHeight > 0;
  useEffect(() => {
    if (!isMounted || !visible || !isMeasured) return;
    const animation = Animated.timing(progress, {
      duration: reduceMotion ? 0 : panelDurationMs,
      easing: openEasing,
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isMeasured, isMounted, progress, reduceMotion, visible]);

  const translateY = Animated.add(
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [isMeasured ? sheetHeight : windowHeight, 0],
    }),
    drag,
  );
  // The backdrop lightens as the sheet is dragged down.
  const backdropOpacity = Animated.multiply(
    progress,
    drag.interpolate({
      extrapolate: "clamp",
      inputRange: [0, Math.max(sheetHeight, 1)],
      outputRange: [1, 0],
    }),
  );
  const interactive = visible && !isClosing;

  return (
    <Modal
      accessibilityViewIsModal
      animationType="none"
      onDismiss={handleDismiss}
      onRequestClose={requestClose}
      statusBarTranslucent={statusBarTranslucent}
      transparent
      visible={isMounted}
    >
      <SheetCloseContext.Provider value={requestClose}>
        <SheetDragContext.Provider value={panHandlers}>
          <View
            pointerEvents={interactive ? "box-none" : "none"}
            style={styles.root}
          >
            <Animated.View
              style={[styles.backdrop, { opacity: backdropOpacity }]}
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
                onPress={requestClose}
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
        </SheetDragContext.Provider>
      </SheetCloseContext.Provider>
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
