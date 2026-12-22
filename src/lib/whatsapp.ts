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
      `*${index + 1}. ${line.kit.name}* — Cód. ${line.kit.sku_code}`,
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
  theme?: string;
  notes?: string;
  name: string;
  date: string;
  city: string;
  guests: string;
}

export function buildBudgetMessage(b: BudgetRequest): string {
  const lines = [
    "Olá, Lu Art Fest! Gostaria de solicitar um orçamento:",
    "",
    `*Tipo de evento:* ${b.eventType}`,
    "*Serviços desejados:*",
    ...b.services.map((s) => `• ${s}`),
  ];
  if (b.theme?.trim()) {
    lines.push(`*Tema desejado:* ${b.theme.trim()}`);
  }
  lines.push(
    "",
    `*Nome:* ${b.name}`,
    `*Data prevista:* ${b.date ? formatDate(b.date) : "a definir"}`,
    `*Cidade/Local:* ${b.city}`,
    `*Convidados (estimativa):* ${b.guests}`,
  );
  if (b.notes?.trim()) {
    lines.push(`*Observações:* ${b.notes.trim()}`);
  }
  return lines.join("\n");
}

export function buildCategoryInquiryMessage(kind: "kits" | "galeria", category: string): string {
  if (kind === "kits") {
    return category === "Todos"
      ? "Olá, Lu Art Fest! Gostaria de consultar a disponibilidade de kits Pegue e Monte."
      : `Olá, Lu Art Fest! Gostaria de consultar disponibilidade de kits Pegue e Monte na categoria "${category}".`;
  }
  return category === "Todos"
    ? "Olá, Lu Art Fest! Gostaria de conhecer mais projetos realizados para o meu evento."
    : `Olá, Lu Art Fest! Gostaria de ver projetos e consultar orçamento para "${category}".`;
}

export function buildGalleryMessage(title: string, category: string): string {
  return `Olá, Lu Art Fest! Vi a foto "${title}" (${category}) na galeria do site e quero um projeto nesse estilo. Podemos conversar?`;
}

export interface CustomKitLine {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface CustomKitRequest {
  themeName: string;
  themePrice: number;
  date: string;
  items: CustomKitLine[];
  snapshotUrl?: string | null;
}

export function buildCustomKitMessage(req: CustomKitRequest): string {
  const piecesTotal = req.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = piecesTotal + (req.themePrice > 0 ? req.themePrice : 0);

  const lines = [
    "Olá, Lu Art Fest! Montei um Pegue e Monte personalizado no site e gostaria de verificar a disponibilidade:",
    "",
    `*Tema:* ${req.themeName}${req.themePrice > 0 ? ` (+${formatPrice(req.themePrice)})` : ""}`,
    `*Data do evento:* ${req.date ? formatDate(req.date) : "a definir"}`,
    "",
    "*Peças escolhidas:*",
    ...req.items.map(
      (item) => `• ${item.quantity}x ${item.name} — ${formatPrice(item.unitPrice * item.quantity)}`,
    ),
    "",
    `*Total estimado:* ${formatPrice(total)}`,
  ];

  if (req.snapshotUrl) {
    lines.push("", `*Foto da montagem:* ${req.snapshotUrl}`);
  }

  return lines.join("\n");
}
