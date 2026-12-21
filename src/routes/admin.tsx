import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, LogOut } from "lucide-react";
import { AdminGallery } from "@/components/admin/AdminGallery";
import { AdminKits } from "@/components/admin/AdminKits";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { AdminPieces } from "@/components/admin/AdminPieces";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { AdminThemes } from "@/components/admin/AdminThemes";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const TABS = ["kits", "acervo", "temas", "galeria", "configuracoes"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): { aba?: Tab } => {
    const aba = TABS.find((t) => t === search["aba"]);
    return aba ? { aba } : {};
  },
  head: () => ({
    meta: [
      { title: "Painel — Lu Art Fest" },
      { name: "description", content: "Área administrativa da Lu Art Fest." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Painel — Lu Art Fest" },
      { property: "og:description", content: "Área administrativa da Lu Art Fest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const auth = useAuth();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  if (auth.status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-muted-foreground">Carregando…</p>
      </main>
    );
  }
  if (auth.status === "signed-out") return <AdminLogin />;

  const signOut = () => void supabase.auth.signOut();

  if (!auth.isAdmin) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-sm rounded-md border border-border bg-surface p-7 text-center">
          <h1 className="text-3xl">Acesso não liberado</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            A conta <strong className="text-foreground">{auth.session.user.email}</strong> não tem permissão para
            administrar o site. Entre com a conta da administração.
          </p>
          <Button className="mt-6 w-full" onClick={signOut}>
            Sair e trocar de conta
          </Button>
          <Link to="/" className="mt-4 inline-block text-sm text-primary underline-offset-4 hover:underline">
            Voltar ao site
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border bg-surface">
        <div className="container-page grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo.png" alt="Lu Art Fest" width={900} height={513} className="h-11 w-auto shrink-0" />
            <span className="truncate text-sm text-muted-foreground">Painel · {auth.session.user.email}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link to="/">
                <ExternalLink /> <span className="hidden sm:inline">Ver site</span>
              </Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut /> <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="container-page py-8">
        <h1 className="sr-only">Painel administrativo</h1>
        <Tabs
          value={search.aba ?? "kits"}
          onValueChange={(value) => {
            const aba = TABS.find((t) => t === value) ?? "kits";
            void navigate({ to: ".", search: aba === "kits" ? {} : { aba }, replace: true });
          }}
        >
          <TabsList className="h-auto w-full justify-start overflow-x-auto bg-accent p-1">
            <TabsTrigger value="kits" className="px-4 py-2">Kits Pegue e Monte</TabsTrigger>
            <TabsTrigger value="acervo" className="px-4 py-2">Acervo de Peças</TabsTrigger>
            <TabsTrigger value="temas" className="px-4 py-2">Temas Pegue e Monte</TabsTrigger>
            <TabsTrigger value="galeria" className="px-4 py-2">Galeria de Eventos</TabsTrigger>
            <TabsTrigger value="configuracoes" className="px-4 py-2">Configurações</TabsTrigger>
          </TabsList>
          <TabsContent value="kits" className="mt-8"><AdminKits /></TabsContent>
          <TabsContent value="acervo" className="mt-8"><AdminPieces /></TabsContent>
          <TabsContent value="temas" className="mt-8"><AdminThemes /></TabsContent>
          <TabsContent value="galeria" className="mt-8"><AdminGallery /></TabsContent>
          <TabsContent value="configuracoes" className="mt-8"><AdminSettings /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
