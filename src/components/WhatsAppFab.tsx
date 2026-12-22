import { useEffect, useState } from "react";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { whatsappUrl } from "@/lib/whatsapp";

export function WhatsAppFab({ phone }: { phone: string }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [overInteractiveSection, setOverInteractiveSection] = useState(false);

  // Detecta abertura de modais, dialogs e sacola (Radix aplica data-scroll-locked no body)
  useEffect(() => {
    const syncScrollLock = () => {
      setModalOpen(document.body.hasAttribute("data-scroll-locked"));
    };
    syncScrollLock();
    const observer = new MutationObserver(syncScrollLock);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    return () => observer.disconnect();
  }, []);

  // Detecta viewport mobile (< 768px)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // No mobile, oculta suavemente enquanto #monte-seu-kit ou #orcamento estiverem visíveis
  useEffect(() => {
    if (!isMobile || typeof IntersectionObserver === "undefined") {
      setOverInteractiveSection(false);
      return;
    }

    const targets = [
      document.getElementById("monte-seu-kit"),
      document.getElementById("orcamento"),
    ].filter((el): el is HTMLElement => Boolean(el));

    if (targets.length === 0) return;

    const visibleIds = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visibleIds.add(entry.target.id);
          else visibleIds.delete(entry.target.id);
        }
        setOverInteractiveSection(visibleIds.size > 0);
      },
      { threshold: 0.05 },
    );

    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [isMobile]);

  const hidden = modalOpen || (isMobile && overInteractiveSection);

  return (
    <a
      href={whatsappUrl(phone, "Olá, Lu Art Fest! Vim pelo site e gostaria de mais informações.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Lu Art Fest no WhatsApp"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : 0}
      className={`fixed bottom-4 right-4 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-whatsapp text-primary-foreground shadow-soft transition-all duration-300 hover:scale-105 md:bottom-5 md:right-5 md:h-13 md:w-13 ${
        hidden ? "pointer-events-none translate-y-3 opacity-0" : "opacity-100"
      }`}
    >
      <WhatsAppIcon className="size-5 md:size-6" />
    </a>
  );
}
