import type { KitItem, Product } from "@/types/catalog";

export function whatsappUrl(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, "");
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}

export function formatPhone(phone: string): string {
  const d = phone.replace(/\D/g, "").replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return phone;
}

export function formatPrice(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "2027-03-14" -> "14/03/2027" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/** Preço cobrado: o promocional quando existe e é menor que o cheio. */
export function effectivePrice(product: Pick<Product, "price" | "sale_price">): number {
  const sale = product.sale_price;
  return typeof sale === "number" && sale > 0 && sale < product.price ? sale : product.price;
}

function itemLines(items: KitItem[]): string[] {
  return items.map((item) => `• ${item.quantity}x ${item.name}`);
}

type KitForMessage = Pick<Product, "name" | "sku_code" | "price" | "sale_price" | "kit_items">;

export function buildKitMessage(kit: KitForMessage, date: string): string {
  return [
    "Olá, Lu Art Fest! Gostaria de verificar a disponibilidade de um kit Pegue e Monte:",
    "",
    `*Kit:* ${kit.name}`,
    `*Código:* ${kit.sku_code}`,
    `*Data do evento:* ${date ? formatDate(date) : "a definir"}`,
    `*Valor:* ${formatPrice(effectivePrice(kit))}`,
    "",
    "*Itens inclusos:*",
    ...itemLines(kit.kit_items),
  ].join("\n");
}

export interface CartLine {
  kit: KitForMessage;
  date: string;
}

export function buildCartMessage(lines: CartLine[]): string {
  const out = [
    "Olá, Lu Art Fest! Gostaria de verificar a disponibilidade destes kits Pegue e Monte:",
  ];
  lines.forEach((line, index) => {
    out.push(
      "",
      `*${index + 1}. ${line.kit.name}* (${line.kit.sku_code})`,
      `Data do evento: ${line.date ? formatDate(line.date) : "a definir"}`,
      `Valor: ${formatPrice(effectivePrice(line.kit))}`,
      ...itemLines(line.kit.kit_items),
    );
  });
  const total = lines.reduce((sum, line) => sum + effectivePrice(line.kit), 0);
  out.push("", `*Total estimado:* ${formatPrice(total)}`);
  return out.join("\n");
}

export interface BudgetRequest {
  eventType: string;
  services: string[];
  name: string;
  date: string;
  city: string;
  guests: string;
}

export function buildBudgetMessage(b: BudgetRequest): string {
  return [
    "Olá, Lu Art Fest! Gostaria de solicitar um orçamento:",
    "",
    `*Tipo de evento:* ${b.eventType}`,
    "*Serviços desejados:*",
    ...b.services.map((s) => `• ${s}`),
    "",
    `*Nome:* ${b.name}`,
    `*Data prevista:* ${b.date ? formatDate(b.date) : "a definir"}`,
    `*Cidade/Local:* ${b.city}`,
    `*Convidados (estimativa):* ${b.guests}`,
  ].join("\n");
}

export function buildGalleryMessage(title: string, category: string): string {
  return `Olá, Lu Art Fest! Vi a foto "${title}" (${category}) na galeria do site e quero um projeto nesse estilo. Podemos conversar?`;
}
