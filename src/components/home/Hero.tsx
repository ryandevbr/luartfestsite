import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import type { StoreSettings } from "@/types/catalog";

const OFFERINGS = ["Casamentos", "15 Anos", "Chás & Intimistas", "Cerimonial", "Som & Boate", "Pegue e Monte"];

export function Hero({ settings }: { settings: StoreSettings }) {
  const heroSrc = settings.hero_image_url?.trim() || "/hero.webp";
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [heroSrc]);

  return (
    <section id="inicio" className="relative overflow-hidden pt-[4.5rem]">
      <div className="container-page grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <p className="eyebrow">{settings.hero_eyebrow}</p>
          <h1 className="mt-5 text-[2.6rem] leading-[1.05] text-balance sm:text-6xl lg:text-[4.1rem]">
            {settings.hero_title}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {settings.hero_subtitle}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="xl">
              <Link to="/" hash="pegue-e-monte">
                Ver Kits Pegue e Monte
              </Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link to="/" hash="orcamento">
                Orçar Evento Completo
              </Link>
            </Button>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-6 text-xs tracking-wide text-mauve">
            {OFFERINGS.map((item) => (
              <li key={item} className="uppercase">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div aria-hidden="true" className="absolute -left-5 -top-5 h-full w-full rounded-t-full border border-mauve/50" />
          {!imgFailed && heroSrc ? (
            <img
              src={heroSrc}
              alt="Decoração de eventos Lu Art Fest"
              width={1152}
              height={1440}
              fetchPriority="high"
              onError={() => setImgFailed(true)}
              className="relative aspect-4/5 w-full rounded-t-full object-cover shadow-soft"
            />
          ) : (
            <div className="relative flex aspect-4/5 w-full items-center justify-center rounded-t-full border border-border/60 bg-accent/50 p-10 shadow-soft">
              <img
                src="/logo.png"
                alt="Lu Art Fest — Festas e Decoração"
                width={900}
                height={513}
                className="w-48 max-w-[65%] opacity-60"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
