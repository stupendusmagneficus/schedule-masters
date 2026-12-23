import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  Animated,
  Easing,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";

import type { TransitionDirection } from "../features/navigation/tabTransition";
import { useReducedMotion } from "./useReducedMotion";

// Design tokens motion.standard and motion.easing (docs/design/DESIGN.md).
const durationMs = 220;
const easing = Easing.bezier(0.2, 0.8, 0.2, 1);
const shift = 24;

type ScreenTransitionProps = {
  readonly children: ReactNode;
  readonly direction: TransitionDirection;
  readonly style?: StyleProp<ViewStyle>;
  /** False keeps the screen mounted but hidden; it enters again when shown. */
  readonly visible?: boolean;
};

/**
 * Fades a screen in with a short shift from the side it comes from. Runs on
 * the native thread, so a heavy screen still enters smoothly while it loads,
 * and taps on the navigation are never blocked.
 */
export function ScreenTransition({
  children,
  direction,
  style,
  visible = true,
}: ScreenTransitionProps) {
  const reduceMotion = useReducedMotion();
  const animates = direction !== 0 && !reduceMotion;
  // A hidden or new screen rests at 0, so its first frame is never a flash of
  // the finished screen.
  const progress = useRef(
    new Animated.Value(visible && !animates ? 1 : 0),
  ).current;

  useLayoutEffect(() => {
    if (!visible) {
      progress.setValue(0);
      return;
    }
    if (!animates) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      duration: durationMs,
      easing,
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [animates, progress, visible]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [direction * shift, 0],
              }),
            },
          ],
        },
        !visible && styles.hidden,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ hidden: { display: "none" } });
