import { WhatsAppIcon } from "@/components/BrandIcons";
import { whatsappUrl } from "@/lib/whatsapp";

export function WhatsAppFab({ phone }: { phone: string }) {
  return (
    <a
      href={whatsappUrl(phone, "Olá, Lu Art Fest! Vim pelo site e gostaria de mais informações.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Lu Art Fest no WhatsApp"
      className="fixed bottom-5 right-5 z-30 inline-flex size-13 items-center justify-center rounded-full bg-whatsapp text-primary-foreground shadow-soft transition-transform hover:scale-105"
    >
      <WhatsAppIcon className="size-6" />
    </a>
  );
}
