export interface PieceColorMeta {
  id: string;
  label: string;
  hex: string;
  ringClass?: string;
  light?: boolean;
}

export const PIECE_COLORS: readonly PieceColorMeta[] = [
  { id: "branco", label: "Branco", hex: "#FFFFFF", ringClass: "ring-1 ring-inset ring-black/20", light: true },
  { id: "bege", label: "Bege / Off-white", hex: "#E8DCC8", ringClass: "ring-1 ring-inset ring-black/15", light: true },
  { id: "madeira", label: "Madeira", hex: "#B88B5A" },
  { id: "dourado", label: "Dourado", hex: "#D4AF37", light: true },
  { id: "prata", label: "Prata", hex: "#C0C0C0", light: true },
  { id: "preto", label: "Preto", hex: "#1F1F1F" },
  { id: "rosa", label: "Rosa", hex: "#F48FB1", light: true },
  { id: "marsala", label: "Marsala", hex: "#6D213C" },
  { id: "vermelho", label: "Vermelho", hex: "#D32F2F" },
  { id: "laranja", label: "Laranja", hex: "#F97316" },
  { id: "amarelo", label: "Amarelo", hex: "#FACC15", light: true },
  { id: "verde", label: "Verde", hex: "#2E7D32" },
  { id: "azul", label: "Azul", hex: "#2563EB" },
  { id: "roxo", label: "Roxo / Lilás", hex: "#8B5CF6" },
] as const;

const COLOR_MAP = new Map<string, PieceColorMeta>(PIECE_COLORS.map((c) => [c.id, c]));

export function getPieceColorMeta(id: string): PieceColorMeta | undefined {
  return COLOR_MAP.get(id);
}

const COLOR_PATTERNS: readonly { id: string; pattern: RegExp }[] = [
  { id: "branco", pattern: /\b(branc[oa]s?|white|neve|perola)\b/ },
  { id: "bege", pattern: /\b(bege|off[\s-]?white|creme|areia|palha|champagne|marfim|nude|cru)\b/ },
  { id: "madeira", pattern: /\b(madeira|amadeirad[oa]|ripad[oa]|pinus|mdf|rustic[oa]|carvalho|freijo)\b/ },
  { id: "dourado", pattern: /\b(dourad[oa]s?|ouro|gold)\b/ },
  { id: "prata", pattern: /\b(prata|pratead[oa]s?|cromad[oa]|inox|silver|espelhad[oa])\b/ },
  { id: "preto", pattern: /\b(pret[oa]s?|black|grafite|chumbo)\b/ },
  { id: "rosa", pattern: /\b(rosa|ros[eé]|pink|blush|salmao|coral|fucsia)\b/ },
  { id: "marsala", pattern: /\b(marsala|vinho|bordo|terracota)\b/ },
  { id: "vermelho", pattern: /\b(vermelh[oa]s?|rubi|escarlate)\b/ },
  { id: "laranja", pattern: /\b(laranja|tangerina|pessego|abobora)\b/ },
  { id: "amarelo", pattern: /\b(amarel[oa]s?|mostarda|canario)\b/ },
  { id: "verde", pattern: /\b(verde|menta|tiffany|oliva|musgo|esmeralda|folhagem)\b/ },
  { id: "azul", pattern: /\b(azul|marinho|celeste|turquesa|royal|bebe)\b/ },
  { id: "roxo", pattern: /\b(rox[oa]s?|lilas|lavanda|violeta|purpura)\b/ },
];

const NEUTRAL_PATTERN = /\b(ripad[oa]|escad[ai]|ampulheta|cubo|madeira|amadeirad[oa]|neutr[oa]|transparente|acrilic[oa]|espelhad[oa]|aramad[oa]|cavalete)\b/;

/**
 * Sugere cores e neutralidade a partir do nome da peça (usado como sugestão leve no /admin).
 */
export function inferColorsFromName(name: string): { colors: string[]; isNeutral: boolean } {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const colors: string[] = [];
  for (const entry of COLOR_PATTERNS) {
    if (entry.pattern.test(normalized)) {
      colors.push(entry.id);
    }
  }

  const isNeutral = NEUTRAL_PATTERN.test(normalized);
  return { colors, isNeutral };
}
