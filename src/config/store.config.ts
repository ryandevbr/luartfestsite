// Dados fixos da loja. WhatsApp, Instagram e textos podem ser sobrescritos em /admin > Configurações.
export const storeConfig = {
  slug: "lu-art-fest",
  name: "Lu Art Fest",
  tagline: "Festas e Decoração",
  fullName: "Lu Art Fest — Festas e Decoração",
  whatsapp: "5531997515006",
  instagram: "festluart",
  colors: {
    background: "#FAF5F6",
    surface: "#FFFFFF",
    primary: "#5A323A",
    primaryHover: "#45232A",
    blush: "#E5CFD2",
    mauve: "#9E7F85",
    text: "#3A2D30",
    textMuted: "#7A656A",
    night: "#161113",
  },
  texts: {
    heroEyebrow: "Festas e Decoração",
    heroTitle: "Do kit que você mesma monta ao evento completo, com a mesma delicadeza.",
    heroSubtitle:
      "Decoração de casamentos, 15 anos, chás e festas em geral, cerimonial, som ambiente, boate e locação Pegue e Monte — tudo em um só lugar.",
    serviceInfo: "Atendimento pelo WhatsApp. Retirada e devolução dos kits em Timóteo/MG com horário combinado.",
    serviceHours: "Segunda a sexta, 9h às 18h · Sábado, 9h às 13h",
    serviceArea: "Timóteo, Coronel Fabriciano, Ipatinga e Vale do Aço – MG",
  },
} as const;

export const KIT_CATEGORIES = [
  "Infantil",
  "Adulto",
  "Chá Revelação / Bebê",
  "Casamento / Noivado",
  "15 Anos",
] as const;

export const PIECE_CATEGORIES = [
  "Painéis",
  "Mesas & Cilindros",
  "Bandejas & Doceiras",
  "Vasos & Arranjos",
  "Tapetes",
  "Letreiros",
  "Outros",
] as const;

export const GALLERY_CATEGORIES = [
  "Casamentos",
  "15 Anos",
  "Chás & Intimistas",
  "Som & Boate",
  "Pegue e Monte",
] as const;

export const EVENT_TYPES = [
  "Casamento",
  "15 Anos",
  "Festa Infantil",
  "Chá / Intimista",
  "Aniversário / Festa Geral",
  "Outro",
] as const;

export const BUDGET_SERVICES = [
  "Decoração Completa",
  "Pegue e Monte",
  "Cerimonial",
  "Som Ambiente",
  "Boate & Iluminação",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type BudgetService = (typeof BUDGET_SERVICES)[number];
