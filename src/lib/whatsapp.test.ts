import { describe, expect, it } from "vitest";
import {
  buildBudgetMessage,
  buildCartMessage,
  buildCustomKitMessage,
  buildKitMessage,
  effectivePrice,
  whatsappUrl,
} from "./whatsapp";

const kit = {
  name: "Kit Safari Baby",
  sku_code: "K-102",
  price: 199.9,
  sale_price: 169.9,
  kit_items: [
    { name: "Trio de cilindros", quantity: 1 },
    { name: "Bandeja redonda com pé", quantity: 2 },
  ],
};

describe("mensagens de WhatsApp", () => {
  it("abre a conversa no número da Lu Art Fest", () => {
    expect(whatsappUrl("(31) 99751-5006".replace(/^/, "55"))).toBe("https://wa.me/5531997515006");
    expect(whatsappUrl("5531997515006", "Olá & tudo")).toBe(
      "https://wa.me/5531997515006?text=Ol%C3%A1%20%26%20tudo",
    );
  });

  it("cobra o preço promocional quando ele existe", () => {
    expect(effectivePrice({ price: 199.9, sale_price: 169.9 })).toBe(169.9);
    expect(effectivePrice({ price: 199.9, sale_price: null })).toBe(199.9);
    expect(effectivePrice({ price: 199.9, sale_price: 250 })).toBe(199.9);
  });

  it("a mensagem do kit traz nome, código, data escolhida e itens", () => {
    const msg = buildKitMessage(kit, "2027-03-14");
    expect(msg).toContain("*Kit:* Kit Safari Baby");
    expect(msg).toContain("*Código:* K-102");
    expect(msg).toContain("*Data do evento:* 14/03/2027");
    expect(msg).toContain("• 1x Trio de cilindros");
    expect(msg).toContain("• 2x Bandeja redonda com pé");
  });

  it("a sacola lista cada kit com sua data e soma o total", () => {
    const other = { ...kit, name: "Kit Noivado Minimal", sku_code: "K-401", price: 100, sale_price: null };
    const msg = buildCartMessage([
      { kit, date: "2027-03-14" },
      { kit: other, date: "" },
    ]);
    expect(msg).toContain("*1. Kit Safari Baby* — Cód. K-102");
    expect(msg).toContain("*2. Kit Noivado Minimal* — Cód. K-401");
    expect(msg).toContain("Data do evento: a definir");
    expect(msg).toMatch(/Total estimado:\* R\$\s269,90/);
  });

  it("o orçamento reúne evento, serviços e detalhes", () => {
    const msg = buildBudgetMessage({
      eventType: "Casamento",
      services: ["Decoração Completa", "Boate & Iluminação"],
      theme: "Clássico Marsala",
      notes: "Cerimônia ao ar livre",
      name: "Marina",
      date: "2027-09-18",
      city: "Timóteo",
      guests: "150",
    });
    expect(msg).toContain("*Tipo de evento:* Casamento");
    expect(msg).toContain("*Tema desejado:* Clássico Marsala");
    expect(msg).toContain("• Decoração Completa");
    expect(msg).toContain("• Boate & Iluminação");
    expect(msg).toContain("*Nome:* Marina");
    expect(msg).toContain("*Data prevista:* 18/09/2027");
    expect(msg).toContain("*Cidade/Local:* Timóteo");
    expect(msg).toContain("*Convidados (estimativa):* 150");
    expect(msg).toContain("*Observações:* Cerimônia ao ar livre");
  });

  it("o montador personalizado lista tema, peças, total e link da imagem", () => {
    const msg = buildCustomKitMessage({
      themeName: "Jardim Encantado",
      themePrice: 20,
      date: "2027-05-10",
      items: [
        { name: "Painel Romano", quantity: 1, unitPrice: 80 },
        { name: "Cilindro M", quantity: 2, unitPrice: 35 },
      ],
      snapshotUrl: "https://example.supabase.co/storage/v1/object/public/media/montagens/foto.png",
    });
    expect(msg).toContain("*Tema:* Jardim Encantado");
    expect(msg).toContain("*Data do evento:* 10/05/2027");
    expect(msg).toContain("• 1x Painel Romano —");
    expect(msg).toContain("• 2x Cilindro M —");
    expect(msg).toMatch(/Total estimado:\* R\$\s170,00/);
    expect(msg).toContain("*Foto da montagem:* https://example.supabase.co/storage/v1/object/public/media/montagens/foto.png");
  });
});
