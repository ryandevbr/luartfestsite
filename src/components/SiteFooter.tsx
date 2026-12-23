import { Link } from "@tanstack/react-router";
import { InstagramIcon, WhatsAppIcon } from "@/components/BrandIcons";
import { NAV_LINKS } from "@/components/SiteHeader";
import { formatPhone, whatsappUrl } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types/catalog";

export function SiteFooter({ settings }: { settings: StoreSettings }) {
  return (
    <footer className="border-t border-border bg-background pb-20 sm:pb-12">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <img src="/logo.png" alt="Lu Art Fest — Festas e Decoração" width={900} height={513} loading="lazy" className="h-24 w-auto" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">{settings.service_info}</p>
        </div>

        <div>
          <p className="eyebrow">Contato</p>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <a
                href={whatsappUrl(settings.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 text-foreground hover:text-primary"
              >
                <WhatsAppIcon className="size-4 text-mauve" /> {formatPhone(settings.whatsapp)}
              </a>
            </li>
            <li>
              <a
                href={`https://instagram.com/${settings.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 text-foreground hover:text-primary"
              >
                <InstagramIcon className="size-4 text-mauve" /> @{settings.instagram}
              </a>
            </li>
            <li className="text-muted-foreground">
              <strong className="font-medium text-foreground">Horários:</strong>{" "}
              {settings.service_hours?.trim() || "Segunda a sexta, 9h às 18h · Sábado, 9h às 13h"}
            </li>
            <li className="text-muted-foreground">
              <strong className="font-medium text-foreground">Atendimento:</strong>{" "}
              Timóteo/MG · {settings.service_area?.trim() || "Timóteo, Coronel Fabriciano, Ipatinga e Vale do Aço – MG"}
            </li>
          </ul>
        </div>

        <div>
          <p className="eyebrow">Navegue</p>
          <ul className="mt-4 space-y-3 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  to={link.to}
                  {...("hash" in link ? { hash: link.hash } : {})}
                  className="text-foreground hover:text-primary"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70">
        <div className="container-page flex items-center justify-center py-5 text-center text-xs text-muted-foreground sm:justify-between">
          <p>© {new Date().getFullYear()} Lu Art Fest — Festas e Decoração</p>
        </div>
      </div>
    </footer>
  );
}
