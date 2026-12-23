import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

// The setting is read asynchronously. Screens that mount later start from the
// last known value, so their first animation already respects it.
let lastKnown = false;

export function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(lastKnown);
  useEffect(() => {
    let active = true;
    const update = (enabled: boolean) => {
      lastKnown = enabled;
      if (active) setReduceMotion(enabled);
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(update);
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      update,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduceMotion;
}
