import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  type MobileTab,
  mobileTabs,
} from "../features/navigation/tabTransition";
import { colors, radii, shadows } from "../theme/tokens";

type NavigationLabels = Record<MobileTab, string>;

type BottomNavigationProps = {
  readonly activeTab: MobileTab | null;
  /** Items that need the master's action, shown as a red count on the tab. */
  readonly badges?: Partial<Record<MobileTab, number>>;
  readonly labels: NavigationLabels;
  readonly onTabChange: (tab: MobileTab) => void;
};

const navigationIcons: Record<
  MobileTab,
  ComponentProps<typeof MaterialCommunityIcons>["name"]
> = {
  calendar: "calendar-month-outline",
  customers: "account-multiple-outline",
  finances: "cash-multiple",
  profile: "account-circle-outline",
  today: "home-outline",
};

const navigationPadding = 4;

export function BottomNavigation({
  activeTab,
  badges,
  labels,
  onTabChange,
}: BottomNavigationProps) {
  const indicatorX = useRef(new Animated.Value(0)).current;
  const activeIndex = mobileTabs.findIndex((tab) => tab === activeTab);
  const [itemWidth, setItemWidth] = useState(0);

  useEffect(() => {
    if (itemWidth === 0) {
      return;
    }

    Animated.spring(indicatorX, {
      damping: 18,
      mass: 0.7,
      stiffness: 220,
      toValue: Math.max(activeIndex, 0) * itemWidth,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, indicatorX, itemWidth]);

  function handleLayout(event: LayoutChangeEvent) {
    const nextItemWidth =
      (event.nativeEvent.layout.width - navigationPadding * 2) /
      mobileTabs.length;

    setItemWidth(nextItemWidth);
    indicatorX.setValue(Math.max(activeIndex, 0) * nextItemWidth);
  }

  return (
    <View
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={styles.container}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.activeIndicator,
          {
            transform: [{ translateX: indicatorX }],
            width: itemWidth,
            opacity: activeIndex === -1 ? 0 : 1,
          },
        ]}
      />
      {mobileTabs.map((tab) => {
        const isActive = tab === activeTab;
        const color = isActive ? colors.accent : colors.secondaryText;
        const badge = badges?.[tab] ?? 0;
        return (
          <Pressable
            accessibilityLabel={
              badge > 0 ? `${labels[tab]}, ${badge}` : labels[tab]
            }
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            aria-selected={isActive}
            key={tab}
            onPress={() => onTabChange(tab)}
            style={styles.item}
          >
            <View>
              <MaterialCommunityIcons
                color={color}
                name={navigationIcons[tab]}
                size={21}
              />
              {badge > 0 ? (
                <View accessibilityElementsHidden style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {badge > 9 ? "9+" : badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text numberOfLines={2} style={[styles.label, { color }]}>
              {labels[tab]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    backgroundColor: colors.danger,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    height: 18,
    justifyContent: "center",
    minWidth: 18,
    paddingHorizontal: 4,
    position: "absolute",
    right: -10,
    top: -6,
  },
  badgeText: {
    color: colors.actionText,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 13,
  },
  container: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    padding: navigationPadding,
    ...shadows.surface,
  },
  activeIndicator: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    bottom: 4,
    left: 4,
    position: "absolute",
    top: 4,
  },
  item: {
    alignItems: "center",
    flex: 1,
    gap: 2,
    justifyContent: "center",
    minHeight: 56,
    zIndex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15,
  },
});
