import { useEffect, useRef, useState } from "react";

interface Props<T extends string> {
  label: string;
  options: readonly T[];
  active: T;
  onChange: (value: T) => void;
  className?: string;
  /** Classe Tailwind `from-*` para combinar o fade lateral com o fundo da seção. */
  fadeFromClass?: string;
}

export function FilterTabs<T extends string>({
  label,
  options,
  active,
  onChange,
  className = "",
  fadeFromClass = "from-background",
}: Props<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreRight, setHasMoreRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const update = () => {
      setHasMoreRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
    };

    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);

    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      ro?.disconnect();
    };
  }, [options.length]);

  return (
    <div className={`relative -mx-5 sm:mx-0 ${className}`}>
      <div
        ref={scrollRef}
        role="group"
        aria-label={label}
        className="flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:flex-wrap sm:px-0"
      >
        {options.map((option) => {
          const selected = option === active;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option)}
              className={`min-h-[44px] shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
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

      {hasMoreRight && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-linear-to-l ${fadeFromClass} to-transparent sm:hidden`}
        />
      )}
    </div>
  );
}
