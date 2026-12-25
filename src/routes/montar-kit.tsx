import { useCallback, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CustomKitBuilder } from "@/components/home/CustomKitBuilder";
import { piecesQuery, settingsQuery, themesQuery } from "@/lib/queries";
import { formatPrice } from "@/lib/whatsapp";

const TITLE = "Monte seu Pegue e Monte — Lu Art Fest";
const DESCRIPTION =
  "Escolha o tema, painéis, mesas, cilindros e bandejas, visualize sua montagem em tempo real e envie o orçamento para o WhatsApp.";

export const Route = createFileRoute("/montar-kit")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(piecesQuery),
      context.queryClient.ensureQueryData(themesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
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
    ],
  }),
  component: MontarKitPage,
});

function MontarKitPage() {
  const { data: pieces } = useSuspenseQuery(piecesQuery);
  const { data: themes } = useSuspenseQuery(themesQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [summary, setSummary] = useState({ total: 0, itemCount: 0 });

  const handleSummaryChange = useCallback((next: { total: number; itemCount: number }) => {
    setSummary((prev) =>
      prev.total === next.total && prev.itemCount === next.itemCount ? prev : next,
    );
  }, []);

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-background">
      <header className="sticky top-0 z-40 w-full max-w-full border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="container-page flex h-16 w-full min-w-0 items-center justify-between gap-2 sm:gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-xs font-medium text-foreground transition-colors hover:text-primary sm:gap-1.5 sm:text-sm"
          >
            <ArrowLeft className="size-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Voltar para a loja</span>
            <span className="xs:hidden sm:hidden">Voltar</span>
          </Link>

          <h1 className="min-w-0 truncate font-display text-base font-medium text-primary sm:text-2xl">
            Monte seu Pegue e Monte
          </h1>

          <div className="shrink-0 rounded-full border border-border bg-accent/60 px-2.5 py-1 text-right sm:px-3">
            <span className="hidden text-[0.65rem] uppercase tracking-wider text-muted-foreground sm:inline">
              Total:{" "}
            </span>
            <span className="text-xs font-semibold tabular-nums text-primary sm:text-sm">
              {formatPrice(summary.total)}
            </span>
          </div>
        </div>
      </header>

      <main className="w-full min-w-0 max-w-full">
        <CustomKitBuilder
          pieces={pieces}
          themes={themes}
          settings={settings}
          phone={settings.whatsapp}
          onSummaryChange={handleSummaryChange}
        />
      </main>
    </div>
  );
}
