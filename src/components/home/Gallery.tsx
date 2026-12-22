import { useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { FilterTabs } from "@/components/home/FilterTabs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { GALLERY_CATEGORIES } from "@/config/store.config";
import { buildCategoryInquiryMessage, buildGalleryMessage, formatDate, whatsappUrl } from "@/lib/whatsapp";
import type { GalleryPhoto } from "@/types/catalog";

const route = getRouteApi("/");

export function Gallery({ photos, phone }: { photos: GalleryPhoto[]; phone: string }) {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);

  const active = GALLERY_CATEGORIES.find((c) => c === search.galeria) ?? "Todos";
  const visible = active === "Todos" ? photos : photos.filter((p) => p.category === active);
  const open = photos.find((p) => p.id === openId) ?? null;

  return (
    <section id="galeria" className="py-20 md:py-28">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow">Galeria</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Eventos realizados</h2>
          <p className="mt-4 text-muted-foreground">
            <span className="hidden md:inline">Clique</span>
            <span className="md:hidden">Toque</span> em uma foto para ampliar e pedir um projeto no mesmo estilo.
          </p>
        </div>

        <FilterTabs
          label="Filtrar galeria por tipo de evento"
          className="mt-10"
          options={["Todos", ...GALLERY_CATEGORIES]}
          active={active}
          onChange={(value) =>
            void navigate({
              to: ".",
              search: (prev) => {
                const { galeria: _omit, ...rest } = prev;
                return value === "Todos" ? rest : { ...rest, galeria: value };
              },
              replace: true,
              resetScroll: false,
            })
          }
        />

        {visible.length > 0 ? (
          <div className="mt-10 flex flex-wrap justify-center gap-4 lg:gap-6">
            {visible.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setOpenId(photo.id)}
                aria-label={`Ampliar foto: ${photo.title}`}
                className="group relative block aspect-4/5 w-full max-w-[380px] cursor-pointer overflow-hidden rounded-sm bg-muted sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]"
              >
                <img
                  src={photo.image_url}
                  alt={photo.title}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-night/75 to-transparent px-4 pb-3 pt-10 text-left opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <span className="block text-[0.65rem] uppercase tracking-[0.2em] text-blush">{photo.category}</span>
                  <span className="block font-display text-xl text-night-foreground">{photo.title}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center gap-4 rounded-md border border-dashed border-border px-6 py-12 text-center">
            <p className="max-w-md text-muted-foreground">
              Ainda não publicamos fotos nesta categoria por aqui, mas temos projetos reais para mostrar no WhatsApp.
            </p>
            <Button asChild variant="whatsapp" size="lg" className="min-h-[44px] whitespace-normal">
              <a
                href={whatsappUrl(phone, buildCategoryInquiryMessage("galeria", active))}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon />{" "}
                {active === "Todos"
                  ? "Consultar projetos realizados no WhatsApp"
                  : `Consultar projetos de ${active} no WhatsApp`}
              </a>
            </Button>
          </div>
        )}
      </div>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpenId(null)}>
          <DialogContent className="max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-3xl gap-0 overflow-y-auto border-0 bg-night p-0 text-night-foreground sm:rounded-md [&>button]:text-night-foreground">
            <img src={open.image_url} alt={open.title} className="max-h-[68dvh] w-full object-contain" />
            <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
              <div className="min-w-0">
                <DialogDescription className="text-[0.68rem] uppercase tracking-[0.22em] text-blush">
                  {open.category}
                  {open.event_date ? ` · ${formatDate(open.event_date)}` : ""}
                </DialogDescription>
                <DialogTitle className="mt-1 font-display text-2xl font-medium text-night-foreground">{open.title}</DialogTitle>
              </div>
              <Button asChild variant="blush" size="xl" className="whitespace-normal">
                <a href={whatsappUrl(phone, buildGalleryMessage(open.title, open.category))} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon /> Quero um projeto nesse estilo
                </a>
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
