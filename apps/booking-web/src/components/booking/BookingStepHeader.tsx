import { type BookingStep, bookingSteps } from "../../utils/bookingFlow";

type BookingStepHeaderProps = {
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly progressLabel: string;
  readonly step: BookingStep;
  readonly title: string;
};

/** Title row of the time and details steps: back, title, "Step 2 of 3". */
export function BookingStepHeader({
  backLabel,
  onBack,
  progressLabel,
  step,
  title,
}: BookingStepHeaderProps) {
  return (
    <div className="step-header">
      <div className="step-header-row">
        <button
          aria-label={backLabel}
          className="step-back-button"
          onClick={onBack}
          type="button"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <h2>{title}</h2>
        <span className="step-progress-label">{progressLabel}</span>
      </div>
      <StepProgress step={step} />
    </div>
  );
}

export function StepProgress({ step }: { readonly step: BookingStep }) {
  const current = bookingSteps.indexOf(step);
  return (
    <div aria-hidden="true" className="step-progress">
      {bookingSteps.map((item, index) => (
        <span className={index <= current ? "done" : undefined} key={item} />
      ))}
    </div>
  );
}
