import type { ReactNode } from "react";

type BookingActionBarProps = {
  readonly actionLabel: string;
  readonly busy?: boolean;
  readonly disabled?: boolean;
  readonly details?: ReactNode;
  readonly detailsLabel?: string;
  readonly detailsOpen?: boolean;
  readonly onAction: () => void;
  readonly onToggleDetails?: () => void;
  readonly subtitle?: string;
  readonly title: string;
};

/**
 * Bottom bar that stays on screen: what is chosen so far and the one action
 * that moves the booking forward. Optional details (the selected services)
 * open above it.
 */
export function BookingActionBar({
  actionLabel,
  busy = false,
  details,
  detailsLabel,
  detailsOpen = false,
  disabled = false,
  onAction,
  onToggleDetails,
  subtitle,
  title,
}: BookingActionBarProps) {
  const summary = (
    <>
      <strong>{title}</strong>
      {subtitle ? <small>{subtitle}</small> : null}
    </>
  );
  return (
    <div className="booking-action-bar">
      {details && detailsOpen ? (
        <div className="booking-action-details">{details}</div>
      ) : null}
      <div className="booking-action-row">
        {onToggleDetails ? (
          <button
            aria-expanded={detailsOpen}
            aria-label={detailsLabel}
            className="booking-action-summary toggle"
            onClick={onToggleDetails}
            type="button"
          >
            {summary}
            <span aria-hidden="true" className="booking-action-chevron" />
          </button>
        ) : (
          <div className="booking-action-summary">{summary}</div>
        )}
        <button
          className="primary-button booking-action-button"
          disabled={disabled || busy}
          onClick={onAction}
          type="button"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
