export type ContactField = "name" | "email" | "phone";

type ContactInputProps = {
  readonly autoComplete: string;
  readonly error?: string;
  readonly field: ContactField;
  readonly hint?: string;
  readonly inputMode?: "email" | "tel";
  readonly inputRef: (element: HTMLInputElement | null) => void;
  readonly label: string;
  readonly onChange: (value: string) => void;
  /** Shown instead of the required marker, for example "optional". */
  readonly optionalLabel?: string;
  readonly type?: "email" | "tel";
  readonly value: string;
};

/** A required contact field whose error is shown and announced in place. */
export function ContactInput({
  autoComplete,
  error,
  field,
  hint,
  inputMode,
  inputRef,
  label,
  onChange,
  optionalLabel,
  type,
  value,
}: ContactInputProps) {
  const errorId = `booking-${field}-error`;
  const hintId = `booking-${field}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;
  return (
    <label className={error ? "contact-field invalid" : "contact-field"}>
      <span>
        {label}
        {optionalLabel ? (
          <span className="optional-label"> ({optionalLabel})</span>
        ) : (
          <span className="required-marker" aria-hidden="true">
            *
          </span>
        )}
      </span>
      <input
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        aria-required={optionalLabel ? undefined : true}
        autoCapitalize={field === "name" ? "words" : "off"}
        autoComplete={autoComplete}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        ref={inputRef}
        required={!optionalLabel}
        type={type}
        value={value}
      />
      {error ? (
        <span className="field-error" id={errorId} role="alert">
          {error}
        </span>
      ) : null}
      {hint ? (
        <span className="muted-copy" id={hintId}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}
