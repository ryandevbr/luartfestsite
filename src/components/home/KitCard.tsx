import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { effectivePrice, formatPrice } from "@/lib/whatsapp";
import type { Product } from "@/types/catalog";

const HOVER_CYCLE_MS = 1800;

export function KitPrice({ kit, className = "" }: { kit: Product; className?: string }) {
  const price = effectivePrice(kit);
  const onSale = price < kit.price;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${className}`}>
      {onSale && <span className="text-sm text-muted-foreground line-through">{formatPrice(kit.price)}</span>}
      <span className="font-display text-2xl font-semibold text-primary">{formatPrice(price)}</span>
      <span className="text-xs text-muted-foreground">por evento</span>
    </p>
  );
}

export function KitCard({ kit, onOpen }: { kit: Product; onOpen: () => void }) {
  const images = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const url of [...(kit.images ?? []), kit.image_url]) {
      const trimmed = url?.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        list.push(trimmed);
      }
    }
    return list;
  }, [kit.images, kit.image_url]);

  const [hovered, setHovered] = useState(false);
  const [desktopSlide, setDesktopSlide] = useState(0);
  const [mobileSlide, setMobileSlide] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  const onSale = effectivePrice(kit) < kit.price;

  useEffect(() => {
    if (!hovered || images.length < 2) {
      setDesktopSlide(0);
      return;
    }
    const timer = window.setInterval(() => {
      setDesktopSlide((prev) => (prev + 1) % images.length);
    }, HOVER_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [hovered, images.length]);

  return (
    <article className="group flex flex-col">
      <div
        className="relative overflow-hidden rounded-sm bg-muted"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Celular: desliza entre as fotos, com indicadores */}
        <div
          ref={stripRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setMobileSlide(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
          }}
          className="flex aspect-4/5 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] md:hidden"
        >
          {images.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`${kit.name} — foto ${i + 1}`}
              loading="lazy"
              className="h-full w-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Ver foto ${i + 1} de ${kit.name}`}
                onClick={() => {
                  const el = stripRef.current;
                  el?.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
                }}
                className={`size-2 cursor-pointer rounded-full border border-surface transition-colors ${
                  i === mobileSlide ? "bg-surface" : "bg-surface/40"
                }`}
              />
            ))}
          </div>
        )}

        {/* Computador: alterna suavemente entre todas as fotos no hover */}
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Abrir detalhes de ${kit.name}`}
          className="relative hidden aspect-4/5 w-full cursor-pointer md:block"
        >
          {images.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={i === 0 ? kit.name : ""}
              loading="lazy"
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                desktopSlide === i ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
        </button>

        {images.length > 1 && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-3 hidden justify-center gap-1.5 md:flex">
              {images.map((src, i) => (
                <span
                  key={src}
                  className={`size-1.5 rounded-full transition-all ${
                    i === desktopSlide ? "scale-110 bg-surface" : "bg-surface/50"
                  }`}
                />
              ))}
            </div>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-foreground/65 px-2.5 py-0.5 text-[0.65rem] font-medium text-surface backdrop-blur-xs">
              {images.length} fotos
            </span>
          </>
        )}

        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-surface/90 px-3 py-1 text-[0.68rem] font-medium tracking-wide text-primary">
          {kit.category}
        </span>
        {onSale && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-primary px-3 py-1 text-[0.68rem] font-semibold tracking-wide text-primary-foreground">
            Promoção
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <p className="text-[0.72rem] font-medium tracking-[0.14em] text-mauve">Cód. {kit.sku_code}</p>
        <h3 className="mt-1 line-clamp-2 text-2xl leading-tight">{kit.name}</h3>
        <KitPrice kit={kit} className="mt-2" />
        <Button
          variant="outline"
          aria-label={`Ver detalhes de ${kit.name}`}
          className="mt-auto min-h-[44px] w-full pt-0"
          style={{ marginTop: "1rem" }}
          onClick={onOpen}
        >
          Ver detalhes e disponibilidade
        </Button>
      </div>
    </article>
  );
}
