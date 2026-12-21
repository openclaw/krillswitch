export function Switch({
  checked,
  disabled,
  onChange,
  ariaLabel,
  onLabel = "On",
  offLabel = "Off",
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  onLabel?: string;
  offLabel?: string;
}) {
  return (
    <label className={`oc-switch-label flag-toggle ${checked ? "is-on" : ""}`}>
      <input
        className="oc-switch"
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span className="flag-toggle-copy">{checked ? onLabel : offLabel}</span>
    </label>
  );
}
