import { useMemo, useState } from "react";
import { Mic2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBudget } from "@/hooks/use-budget";
import type { GalleryPhoto, StoreSettings } from "@/types/catalog";

export function SoundSection({ gallery, settings }: { gallery: GalleryPhoto[]; settings: StoreSettings }) {
  const { preselect } = useBudget();
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  const { somUrl, pistaUrl } = useMemo(() => {
    const manualSom = settings.service_images?.["som_ambiente"]?.trim() || null;
    const manualBoate =
      settings.service_images?.["boate"]?.trim() ||
      settings.service_images?.["som_boate"]?.trim() ||
      null;
    const soundPhotos = gallery
      .filter((p) => p.category === "Som & Boate" && p.image_url)
      .map((p) => p.image_url);

    const som =
      manualSom ??
      soundPhotos.find((u) => u !== manualBoate) ??
      null;

    const pista =
      manualBoate ??
      soundPhotos.find((u) => u !== som) ??
      null;

    return {
      somUrl: som,
      pistaUrl: pista,
    };
  }, [gallery, settings]);

  const showSom = Boolean(somUrl) && !failed[`som:${somUrl}`];
  const showPista = Boolean(pistaUrl) && !failed[`pista:${pistaUrl}`];

  return (
    <section id="som-e-boate" className="bg-night py-20 text-night-foreground md:py-28">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow text-blush">Som Ambiente & Boate</p>
          <h2 className="mt-4 text-4xl leading-tight text-night-foreground sm:text-5xl">
            Do sim sussurrado no microfone à pista cheia
          </h2>
          <p className="mt-4 text-night-foreground/70">
            Áudio e iluminação com a mesma equipe da decoração — tudo conversa, nada destoa.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <article className="overflow-hidden rounded-sm bg-night-muted">
            {showSom && somUrl ? (
              <img
                src={somUrl}
                alt="Sonorização ambiente para cerimônias e recepções Lu Art Fest"
                loading="lazy"
                onError={() => setFailed((prev) => ({ ...prev, [`som:${somUrl}`]: true }))}
                className="aspect-[16/10] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 border-b border-night-foreground/10 bg-night/40 text-blush/70">
                <Mic2 className="size-8" aria-hidden="true" />
                <span className="font-display text-lg text-night-foreground/70">Som Ambiente</span>
              </div>
            )}
            <div className="p-6 sm:p-8">
              <Mic2 className="size-5 text-blush" />
              <h3 className="mt-4 text-3xl text-night-foreground">Som Ambiente</h3>
              <p className="mt-2 text-sm leading-relaxed text-night-foreground/70">
                Sonorização limpa e elegante para cerimônias, jantares e recepções, com microfones para o cerimonial.
              </p>
            </div>
          </article>
          <article className="overflow-hidden rounded-sm bg-night-muted">
            {showPista && pistaUrl ? (
              <img
                src={pistaUrl}
                alt="Pista de dança e iluminação cênica para boate Lu Art Fest"
                loading="lazy"
                onError={() => setFailed((prev) => ({ ...prev, [`pista:${pistaUrl}`]: true }))}
                className="aspect-[16/10] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 border-b border-night-foreground/10 bg-night/40 text-blush/70">
                <Sparkles className="size-8" aria-hidden="true" />
                <span className="font-display text-lg text-night-foreground/70">Boate & Iluminação</span>
              </div>
            )}
            <div className="p-6 sm:p-8">
              <Sparkles className="size-5 text-blush" />
              <h3 className="mt-4 text-3xl text-night-foreground">Boate & Iluminação</h3>
              <p className="mt-2 text-sm leading-relaxed text-night-foreground/70">
                Estrutura de pista, iluminação cênica com efeitos e som potente para animar casamentos, 15 anos e festas.
              </p>
            </div>
          </article>
        </div>

        <Button
          variant="blush"
          size="xl"
          className="mt-10 w-full whitespace-normal sm:w-auto"
          onClick={() => preselect({ services: ["Som Ambiente", "Boate & Iluminação"] })}
        >
          Incluir Som ou Boate no meu Orçamento
        </Button>
      </div>
    </section>
  );
}
