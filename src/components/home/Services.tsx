import { useMemo, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import type { BudgetService, EventType } from "@/config/store.config";
import { useBudget } from "@/hooks/use-budget";
import type { GalleryPhoto, StoreSettings } from "@/types/catalog";

type ServiceKey = "casamentos" | "quinze_anos" | "chas" | "festas_geral" | "cerimonial";

interface Service {
  key: ServiceKey;
  title: string;
  text: string;
  alt: string;
  eventType?: EventType;
  services: BudgetService[];
}

const SERVICES: Service[] = [
  {
    key: "casamentos",
    title: "Casamentos",
    text: "Decoração completa de cerimônia e recepção, do altar à mesa dos noivos.",
    alt: "Decoração de casamento Lu Art Fest",
    eventType: "Casamento",
    services: ["Decoração Completa"],
  },
  {
    key: "quinze_anos",
    title: "Festas de 15 Anos",
    text: "Projetos personalizados e cenários instagramáveis para a debutante.",
    alt: "Decoração de festa de 15 anos Lu Art Fest",
    eventType: "15 Anos",
    services: ["Decoração Completa"],
  },
  {
    key: "chas",
    title: "Festas Infantis",
    text: "Chá de bebê, revelação, panela, noivados e mini weddings.",
    alt: "Decoração de chá e evento intimista Lu Art Fest",
    eventType: "Chá / Intimista",
    services: ["Decoração Completa"],
  },
  {
    key: "festas_geral",
    title: "Festas em Geral",
    text: "Aniversários adultos, infantis e eventos corporativos.",
    alt: "Decoração de festas em geral Lu Art Fest",
    eventType: "Aniversário / Festa Geral",
    services: ["Decoração Completa"],
  },
  {
    key: "cerimonial",
    title: "Assessoria & Cerimonial",
    text: "Cronograma, cortejo, fornecedores e condução completa do grande dia.",
    alt: "Assessoria e cerimonial de eventos Lu Art Fest",
    services: ["Cerimonial"],
  },
];

function pickGalleryPhoto(
  gallery: GalleryPhoto[],
  categories: string[],
  usedUrls: Set<string>,
  allowAnyRemaining = false,
): string | null {
  for (const category of categories) {
    const unused = gallery.find((p) => p.category === category && p.image_url && !usedUrls.has(p.image_url));
    if (unused) {
      usedUrls.add(unused.image_url);
      return unused.image_url;
    }
  }
  if (allowAnyRemaining) {
    const remaining = gallery.find((p) => p.image_url && !usedUrls.has(p.image_url));
    if (remaining) {
      usedUrls.add(remaining.image_url);
      return remaining.image_url;
    }
  }
  // Se só houver fotos já usadas na categoria, reutiliza como último recurso antes do placeholder
  for (const category of categories) {
    const anyMatch = gallery.find((p) => p.category === category && p.image_url);
    if (anyMatch) return anyMatch.image_url;
  }
  return null;
}

function resolveServiceImages(settings: StoreSettings, gallery: GalleryPhoto[]): Record<ServiceKey, string | null> {
  const manual = settings.service_images ?? {};
  const usedUrls = new Set<string>();

  for (const s of SERVICES) {
    const url = manual[s.key]?.trim();
    if (url) usedUrls.add(url);
  }

  const pick = (key: ServiceKey, categories: string[], allowAnyRemaining = false): string | null => {
    const manualUrl = manual[key]?.trim();
    if (manualUrl) return manualUrl;
    return pickGalleryPhoto(gallery, categories, usedUrls, allowAnyRemaining);
  };

  return {
    casamentos: pick("casamentos", ["Casamentos"]),
    quinze_anos: pick("quinze_anos", ["15 Anos"]),
    chas: pick("chas", ["Chás & Intimistas"]),
    festas_geral: pick("festas_geral", ["Pegue e Monte"], true),
    cerimonial: pick("cerimonial", ["Casamentos", "15 Anos"]),
  };
}

export function Services({ gallery, settings }: { gallery: GalleryPhoto[]; settings: StoreSettings }) {
  const { preselect } = useBudget();
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const resolved = useMemo(() => resolveServiceImages(settings, gallery), [settings, gallery]);

  return (
    <section id="servicos" className="py-20 md:py-28">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow">Nossos serviços</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Eventos completos, sob medida</h2>
          <p className="mt-4 text-muted-foreground">
            Da primeira ideia ao último convidado: decoração e cerimonial pensados para o seu evento.
          </p>
        </div>

        <div className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-6">
          {SERVICES.map((service, i) => {
            const imgUrl = resolved[service.key];
            const showImage = Boolean(imgUrl) && !failed[`${service.key}:${imgUrl}`];
            const aspect = i < 3 ? "aspect-4/5" : "aspect-[16/10]";

            return (
              <article key={service.key} className={i < 3 ? "lg:col-span-2" : "lg:col-span-3"}>
                {showImage && imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={service.alt}
                    loading="lazy"
                    onError={() => setFailed((prev) => ({ ...prev, [`${service.key}:${imgUrl}`]: true }))}
                    className={`w-full rounded-sm object-cover ${aspect}`}
                  />
                ) : (
                  <div
                    className={`flex w-full flex-col items-center justify-center gap-3 rounded-sm border border-border/60 bg-accent/50 p-6 text-mauve ${aspect}`}
                  >
                    <Sparkles className="size-7 opacity-60" aria-hidden="true" />
                    <span className="font-display text-lg text-primary/70">{service.title}</span>
                  </div>
                )}
                <h3 className="mt-5 text-3xl">{service.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{service.text}</p>
                <button
                  type="button"
                  onClick={() =>
                    preselect(
                      service.eventType
                        ? { eventType: service.eventType, services: service.services }
                        : { services: service.services },
                    )
                  }
                  className="mt-4 inline-flex cursor-pointer items-center gap-2 border-b border-primary/40 pb-1 text-sm font-medium text-primary transition-colors hover:border-primary"
                >
                  Orçar {service.title} <ArrowRight className="size-4" />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
