interface Props<T extends string> {
  label: string;
  options: readonly T[];
  active: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterTabs<T extends string>({ label, options, active, onChange, className = "" }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={`-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 ${className}`}>
      {options.map((option) => {
        const selected = option === active;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option)}
            className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors ${
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-transparent text-foreground hover:border-primary hover:text-primary"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
