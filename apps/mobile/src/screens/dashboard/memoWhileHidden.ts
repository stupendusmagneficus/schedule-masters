import { type ComponentType, memo } from "react";

type VisibleProps = { readonly visible: boolean };

function shallowEqual(left: object, right: object) {
  const leftKeys = Object.keys(left);
  if (leftKeys.length !== Object.keys(right).length) return false;
  return leftKeys.every(
    (key) =>
      Object.hasOwn(right, key) &&
      Object.is(
        (left as Record<string, unknown>)[key],
        (right as Record<string, unknown>)[key],
      ),
  );
}

/**
 * Props comparison for a tab that stays mounted while hidden: a hidden tab
 * skips every re-render and catches up in one render when it is shown again.
 */
export function areTabPropsEqual<Props extends VisibleProps>(
  previous: Props,
  next: Props,
): boolean {
  if (!previous.visible && !next.visible) return true;
  return shallowEqual(previous, next);
}

export function memoWhileHidden<Props extends VisibleProps>(
  component: ComponentType<Props>,
) {
  return memo(component, areTabPropsEqual);
}
