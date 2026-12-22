import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CartSheet } from "@/components/CartSheet";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { BudgetBuilder } from "@/components/home/BudgetBuilder";
import { Catalog } from "@/components/home/Catalog";
import { ConditionsSection } from "@/components/home/ConditionsSection";
import { CustomKitBuilder } from "@/components/home/CustomKitBuilder";
import { Gallery } from "@/components/home/Gallery";
import { Hero } from "@/components/home/Hero";
import { Services } from "@/components/home/Services";
import { SoundSection } from "@/components/home/SoundSection";
import { Testimonials } from "@/components/home/Testimonials";
import { BudgetProvider } from "@/hooks/use-budget";
import { galleryQuery, piecesQuery, productsQuery, settingsQuery, themesQuery } from "@/lib/queries";

const TITLE = "Lu Art Fest | Festas, Decoração, Cerimonial, Som & Pegue e Monte";
const DESCRIPTION =
  "Decoração de casamentos, 15 anos e chás, cerimonial, som ambiente, boate e locação de kits Pegue e Monte. Consulte a disponibilidade pelo WhatsApp.";

// Filtros do catálogo e da galeria ficam no endereço da página.
function validateSearch(search: Record<string, unknown>): { kits?: string; galeria?: string } {
  const out: { kits?: string; galeria?: string } = {};
  const kits = search["kits"];
  const galeria = search["galeria"];
  if (typeof kits === "string" && kits) out.kits = kits;
  if (typeof galeria === "string" && galeria) out.galeria = galeria;
  return out;
}

export const Route = createFileRoute("/")({
  validateSearch,
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(productsQuery),
      context.queryClient.ensureQueryData(piecesQuery),
      context.queryClient.ensureQueryData(galleryQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(themesQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/favicon.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/favicon.png" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const { data: pieces } = useSuspenseQuery(piecesQuery);
  const { data: gallery } = useSuspenseQuery(galleryQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: themes } = useSuspenseQuery(themesQuery);

  return (
    <BudgetProvider>
      <SiteHeader />
      <main>
        <Hero settings={settings} />
        <Catalog products={products} pieces={pieces} phone={settings.whatsapp} />
        <CustomKitBuilder pieces={pieces} themes={themes} settings={settings} phone={settings.whatsapp} />
        <Services gallery={gallery} settings={settings} />
        <SoundSection gallery={gallery} settings={settings} />
        <Gallery photos={gallery} phone={settings.whatsapp} />
        <Testimonials instagram={settings.instagram} />
        <ConditionsSection settings={settings} />
        <BudgetBuilder phone={settings.whatsapp} />
      </main>
      <SiteFooter settings={settings} />
      <WhatsAppFab phone={settings.whatsapp} />
      <CartSheet products={products} phone={settings.whatsapp} />
    </BudgetProvider>
  );
}
