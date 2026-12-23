import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const MINI_STEPS = [
  { num: "1", label: "Painéis" },
  { num: "2", label: "Mesas" },
  { num: "3", label: "Bandejas" },
  { num: "4", label: "Orçamento" },
] as const;

export function CustomKitBanner() {
  return (
    <section id="monte-seu-kit" className="scroll-mt-24 border-t border-border bg-background py-16 md:py-24">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-md border border-border bg-surface px-6 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-blush/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 size-64 rounded-full bg-accent/60 blur-3xl"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_auto]">
            <div className="max-w-2xl">
              <p className="eyebrow inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5" aria-hidden="true" /> Montador Interativo
              </p>
              <h2 className="mt-3 text-4xl leading-tight sm:text-5xl">
                Monte seu Pegue e Monte do seu jeito
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Escolha o tema, painéis, mesas, bandejas e veja a montagem e o valor na hora.
              </p>

              <ol className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
                {MINI_STEPS.map((step, idx) => (
                  <li key={step.num} className="flex items-center gap-2 sm:gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground">
                      <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[0.68rem] font-semibold text-primary-foreground">
                        {step.num}
                      </span>
                      {step.label}
                    </span>
                    {idx < MINI_STEPS.length - 1 && (
                      <ArrowRight className="size-3.5 text-mauve" aria-hidden="true" />
                    )}
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              <Button asChild size="xl" className="min-h-[48px] w-full sm:w-auto">
                <Link to="/montar-kit">
                  Montar Kit Personalizado <ArrowRight className="size-4" />
                </Link>
              </Button>
              <span className="text-xs text-muted-foreground">
                Simulação gratuita com foto pronta para o WhatsApp
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
