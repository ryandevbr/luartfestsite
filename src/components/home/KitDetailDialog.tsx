import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, Package, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { todayIso } from "@/components/CartSheet";
import { KitPrice } from "@/components/home/KitCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCart } from "@/hooks/use-cart";
import { buildKitMessage, whatsappUrl } from "@/lib/whatsapp";
import type { KitItem, Product, RentalPiece } from "@/types/catalog";

const AUTOPLAY_MS = 3500;
const SWIPE_THRESHOLD_PX = 40;

/** Usa os dados atuais da peça no acervo; se ela foi removida, vale a cópia guardada no kit. */
export function resolveItem(item: KitItem, pieces: RentalPiece[]): KitItem {
  const piece = item.piece_id ? pieces.find((p) => p.id === item.piece_id) : undefined;
  if (!piece) return item;
  return {
    ...item,
    name: piece.name,
    image_url: piece.image_url ?? null,
    notes: piece.notes ?? null,
  };
}

function ItemCard({ item }: { item: KitItem }) {
  const hasMeasures = Boolean(item.notes?.trim());
  const actionLabel = hasMeasures ? "Ver foto e medidas" : "Ver fotos e detalhes";

  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-background/60 p-2.5">
      <div className="flex size-12 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface">
        {item.image_url ? (
          <img src={item.image_url} alt="" loading="lazy" className="size-full object-contain" />
        ) : (
          <Package className="size-5 text-mauve" />
        )}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{item.name}</p>
        <p className="text-xs text-muted-foreground">Quantidade: {item.quantity}</p>
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            title={actionLabel}
            aria-label={`${actionLabel} de ${item.name}`}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-mauve hover:bg-accent hover:text-primary"
          >
            <CircleHelp className="size-5" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-3">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="aspect-square w-full rounded-sm border border-border bg-surface object-contain" />
          ) : (
            <div className="flex aspect-[2/1] w-full items-center justify-center rounded-sm bg-muted">
              <Package className="size-8 text-mauve" />
            </div>
          )}
          <p className="mt-3 text-sm font-semibold text-foreground">{item.name}</p>
          {hasMeasures ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-foreground">Medidas e detalhes:</strong> {item.notes}
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Detalhes e medidas sob consulta pelo WhatsApp.
            </p>
          )}
        </PopoverContent>
      </Popover>
    </li>
  );
}

interface Props {
  kit: Product | null;
  pieces: RentalPiece[];
  phone: string;
  onClose: () => void;
}

export function KitDetailDialog({ kit, pieces, phone, onClose }: Props) {
  const cart = useCart();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [date, setDate] = useState("");
  const [noDate, setNoDate] = useState(false);
  const [dateError, setDateError] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const images = useMemo(() => {
    if (!kit) return [];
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
  }, [kit]);

  const kitId = kit?.id;
  useEffect(() => {
    setActive(0);
    setPaused(false);
    setNoDate(false);
    setDateError(false);
    setDate(kitId ? (cart.entries.find((e) => e.productId === kitId)?.date ?? "") : "");
    // só ao trocar de kit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kitId]);

  // Autoplay a cada 3.5s; pausa no hover/touch e reinicia o contador a cada troca manual
  useEffect(() => {
    if (!kitId || images.length < 2 || paused) return;
    const timer = window.setTimeout(() => {
      setActive((prev) => (prev + 1) % images.length);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [kitId, images.length, paused, active]);

  if (!kit) return null;

  const safeActive = active < images.length ? active : 0;
  const items = kit.kit_items.map((item) => resolveItem(item, pieces));
  const inCart = cart.has(kit.id);

  const goPrev = () => setActive((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setActive((prev) => (prev + 1) % images.length);

  const checkAvailability = () => {
    if (!date && !noDate) {
      setDateError(true);
      return;
    }
    window.open(
      whatsappUrl(phone, buildKitMessage({ ...kit, kit_items: items }, noDate ? "" : date)),
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-4xl gap-0 overflow-y-auto p-0 sm:rounded-md">
        <div className="grid md:grid-cols-2">
          <div className="bg-background p-4 sm:p-6">
            <div
              className="relative aspect-4/5 w-full select-none overflow-hidden rounded-sm bg-muted"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onTouchStart={(e) => {
                setPaused(true);
                touchStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartX.current;
                const endX = e.changedTouches[0]?.clientX;
                touchStartX.current = null;
                if (images.length > 1 && startX !== null && endX !== undefined) {
                  const delta = endX - startX;
                  if (Math.abs(delta) >= SWIPE_THRESHOLD_PX) {
                    if (delta < 0) goNext();
                    else goPrev();
                  }
                }
                setPaused(false);
              }}
              onTouchCancel={() => {
                touchStartX.current = null;
                setPaused(false);
              }}
            >
              {images.map((src, i) => (
                <img
                  key={src}
                  src={src}
                  alt={`${kit.name} — foto ${i + 1}`}
                  draggable={false}
                  className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${
                    i === safeActive ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                />
              ))}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Foto anterior"
                    className="absolute left-2.5 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/85 text-primary shadow-sm backdrop-blur-xs transition-colors hover:bg-surface"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Próxima foto"
                    className="absolute right-2.5 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/85 text-primary shadow-sm backdrop-blur-xs transition-colors hover:bg-surface"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                  <span
                    aria-live="polite"
                    className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-foreground/70 px-2.5 py-0.5 text-[0.7rem] font-medium tabular-nums text-surface backdrop-blur-xs"
                  >
                    {safeActive + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={`Mostrar foto ${i + 1}`}
                    aria-current={i === safeActive}
                    className={`size-16 shrink-0 cursor-pointer overflow-hidden rounded-sm border-2 transition-all ${
                      i === safeActive ? "border-primary opacity-100" : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img src={src} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col p-5 sm:p-7">
            <p className="text-[0.72rem] font-medium tracking-[0.16em] text-mauve">
              Cód. {kit.sku_code} · {kit.category}
            </p>
            <DialogTitle className="mt-1.5 pr-6 font-display text-3xl font-medium leading-tight text-primary">
              {kit.name}
            </DialogTitle>
            <KitPrice kit={kit} className="mt-2" />
            <DialogDescription className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {kit.description || "Kit de locação Pegue e Monte."}
            </DialogDescription>

            <h3 className="mt-6 font-sans text-sm font-semibold text-foreground">Itens inclusos no Kit:</h3>
            {items.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {items.map((item, i) => (
                  <ItemCard key={`${item.piece_id ?? item.name}-${i}`} item={item} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Consulte os itens deste kit pelo WhatsApp.</p>
            )}

            <div className="mt-6 border-t border-border pt-5">
              <label htmlFor="kit-date" className="text-sm font-semibold text-foreground">
                Data do evento <span className="text-destructive">*</span>
              </label>
              <Input
                id="kit-date"
                type="date"
                min={todayIso()}
                disabled={noDate}
                value={noDate ? "" : date}
                aria-invalid={dateError}
                aria-describedby={dateError ? "kit-date-error" : undefined}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDateError(false);
                }}
                className="mt-2 h-11 bg-surface disabled:opacity-50"
              />
              <label className="mt-2.5 flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={noDate}
                  onChange={(e) => {
                    setNoDate(e.target.checked);
                    if (e.target.checked) setDateError(false);
                  }}
                  className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                />
                Ainda não tenho data definida
              </label>
              {dateError && (
                <p id="kit-date-error" role="alert" className="mt-1 text-xs text-destructive">
                  Informe a data do evento ou marque “Ainda não tenho data definida”.
                </p>
              )}
              <Button variant="whatsapp" size="xl" className="mt-4 w-full whitespace-normal" onClick={checkAvailability}>
                <WhatsAppIcon /> Verificar disponibilidade no WhatsApp
              </Button>
              <Button
                variant="soft"
                className="mt-2 h-11 w-full"
                onClick={() => {
                  cart.add(kit.id, date);
                  toast.success(inCart ? "Sacola atualizada" : `${kit.name} está na sacola`, {
                    action: { label: "Ver sacola", onClick: () => { onClose(); cart.setOpen(true); } },
                  });
                }}
              >
                <ShoppingBag /> {inCart ? "Atualizar data na sacola" : "Adicionar à sacola de reserva"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
