import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/hooks/use-cart";

export const NAV_LINKS = [
  { label: "Início", hash: "inicio" },
  { label: "Pegue e Monte", hash: "pegue-e-monte" },
  { label: "Monte seu Kit", hash: "monte-seu-kit" },
  { label: "Serviços", hash: "servicos" },
  { label: "Galeria", hash: "galeria" },
  { label: "Orçamento", hash: "orcamento" },
] as const;

export function SiteHeader() {
  const { entries, setOpen } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const count = entries.length;

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
        <Link to="/" hash="inicio" className="shrink-0" aria-label="Lu Art Fest — início">
          <img src="/logo.png" alt="Lu Art Fest — Festas e Decoração" width={900} height={513} className="h-14 w-auto" />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-8 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.hash}
              to="/"
              hash={link.hash}
              className="text-[0.8rem] font-medium tracking-wide text-foreground/80 transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Link
            to="/admin"
            aria-label="Área administrativa"
            title="Área administrativa"
            className="inline-flex size-10 items-center justify-center rounded-full text-mauve transition-colors hover:bg-accent hover:text-primary"
          >
            <Lock className="size-4" />
          </Link>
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
                key={link.hash}
                to="/"
                hash={link.hash}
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
