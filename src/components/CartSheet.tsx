import { ShoppingBag, Trash2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/hooks/use-cart";
import { buildCartMessage, effectivePrice, formatPrice, whatsappUrl } from "@/lib/whatsapp";
import type { Product } from "@/types/catalog";

export function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function CartSheet({ products, phone }: { products: Product[]; phone: string }) {
  const { entries, isOpen, setOpen, remove, setDate, clear } = useCart();
  const lines = entries.flatMap((entry) => {
    const kit = products.find((p) => p.id === entry.productId);
    return kit ? [{ kit, date: entry.date }] : [];
  });
  const total = lines.reduce((sum, line) => sum + effectivePrice(line.kit), 0);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-6 py-5 text-left">
          <SheetTitle className="font-display text-2xl text-primary">Sacola de reserva</SheetTitle>
          <SheetDescription>
            Reúna os kits que quer consultar e envie tudo de uma vez pelo WhatsApp.
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
            <ShoppingBag className="size-9 text-blush" />
            <p className="font-display text-xl text-primary">Sua sacola está vazia</p>
            <p className="text-sm text-muted-foreground">
              Abra um kit no catálogo e toque em “Adicionar à sacola”.
            </p>
            <Button variant="outline" className="mt-2" onClick={() => setOpen(false)}>
              Ver kits Pegue e Monte
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
              {lines.map(({ kit, date }) => (
                <li key={kit.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-4 py-5">
                  <img
                    src={kit.images[0] ?? kit.image_url ?? ""}
                    alt=""
                    loading="lazy"
                    className="aspect-4/5 w-full rounded-sm object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{kit.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {kit.sku_code} · {formatPrice(effectivePrice(kit))}
                    </p>
                    <label className="mt-2 block text-xs text-muted-foreground">
                      Data do evento
                      <Input
                        type="date"
                        min={todayIso()}
                        value={date}
                        onChange={(e) => setDate(kit.id, e.target.value)}
                        className="mt-1 h-9 bg-surface"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(kit.id)}
                    aria-label={`Remover ${kit.name} da sacola`}
                    className="inline-flex size-8 cursor-pointer items-center justify-center self-start rounded-full text-mauve hover:bg-accent hover:text-primary"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-border bg-surface px-6 py-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Total estimado</span>
                <span className="font-display text-2xl text-primary">{formatPrice(total)}</span>
              </div>
              <Button asChild variant="whatsapp" size="xl" className="w-full">
                <a href={whatsappUrl(phone, buildCartMessage(lines))} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon /> Consultar disponibilidade no WhatsApp
                </a>
              </Button>
              <button
                type="button"
                onClick={clear}
                className="w-full cursor-pointer text-center text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                Esvaziar sacola
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
