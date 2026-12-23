import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/hooks/use-cart";

export const NAV_LINKS = [
  { label: "Início", to: "/" as const, hash: "inicio" },
  { label: "Pegue e Monte", to: "/" as const, hash: "pegue-e-monte" },
  { label: "Monte seu Kit", to: "/montar-kit" as const },
  { label: "Serviços", to: "/" as const, hash: "servicos" },
  { label: "Galeria", to: "/" as const, hash: "galeria" },
  { label: "Orçamento", to: "/" as const, hash: "orcamento" },
] as const;

export function SiteHeader() {
  const { entries, setOpen } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const count = entries.length;

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
        <Link to="/" hash="inicio" className="shrink-0" aria-label="Lu Art Fest — início">
          <img src="/logo.png" alt="Lu Art Fest — Festas e Decoração" width={900} height={513} className="h-14 w-auto" />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-8 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              {...("hash" in link ? { hash: link.hash } : {})}
              className="text-[0.8rem] font-medium tracking-wide text-foreground/80 transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Sacola de reserva (${count} ${count === 1 ? "kit" : "kits"})`}
            className="relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-accent"
          >
            <ShoppingBag className="size-5" />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[0.65rem] font-semibold text-primary-foreground">
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-accent lg:hidden"
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="Principal (celular)" className="border-t border-border/70 bg-background lg:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                {...("hash" in link ? { hash: link.hash } : {})}
                onClick={() => setMenuOpen(false)}
                className="border-b border-border/50 py-3.5 text-sm font-medium text-foreground last:border-0"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
