import type { CSSProperties } from "react";
import type { PegueMonteTheme, RentalPiece } from "@/types/catalog";

export interface PieceColorMeta {
  id: string;
  label: string;
  hex: string;
  swatchBackground?: string;
  ringClass?: string;
  light?: boolean;
}

export const PIECE_COLORS: readonly PieceColorMeta[] = [
  { id: "branco", label: "Branco", hex: "#FFFFFF", ringClass: "border border-neutral-400/70", light: true },
  { id: "bege", label: "Bege / Off-white", hex: "#E8DCC8", ringClass: "border border-neutral-400/70", light: true },
  { id: "madeira", label: "Madeira", hex: "#9C6B3B" },
  {
    id: "dourado",
    label: "Dourado",
    hex: "#C89B2B",
    swatchBackground: "linear-gradient(135deg, #F3D97A 0%, #C89B2B 60%, #9E7415 100%)",
    light: true,
  },
  {
    id: "prata",
    label: "Prata",
    hex: "#B8BDC7",
    swatchBackground: "linear-gradient(135deg, #E5E7EB 0%, #9CA3AF 100%)",
    light: true,
  },
  { id: "preto", label: "Preto", hex: "#1F1F1F" },
  { id: "rosa", label: "Rosa", hex: "#F48FB1", light: true },
  { id: "marsala", label: "Marsala", hex: "#6D213C" },
  { id: "vermelho", label: "Vermelho", hex: "#D32F2F" },
  { id: "laranja", label: "Laranja", hex: "#F97316" },
  { id: "amarelo", label: "Amarelo", hex: "#FACC15", light: true },
  { id: "verde", label: "Verde", hex: "#2E7D32" },
  { id: "verde_limao", label: "Verde-limão", hex: "#84CC16", light: true },
  { id: "azul", label: "Azul", hex: "#2563EB" },
  { id: "roxo", label: "Roxo", hex: "#7C3AED" },
  { id: "lilas", label: "Lilás", hex: "#C4B5FD", light: true },
] as const;

const COLOR_MAP = new Map<string, PieceColorMeta>(PIECE_COLORS.map((c) => [c.id, c]));

export function getPieceColorMeta(id: string): PieceColorMeta | undefined {
  return COLOR_MAP.get(id);
}

export function getColorSwatchStyle(color: PieceColorMeta): CSSProperties {
  return color.swatchBackground
    ? { background: color.swatchBackground }
    : { backgroundColor: color.hex };
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const NEUTRAL_NAME_PATTERN =
  /\b(cilindro|ripad[oa]|escad[ai]|escadinha|ampulheta|cubo|madeira|amadeirad[oa]|mdf|acrilic[oa]|transparente|neutr[oa]|espelhad[oa]|aramad[oa]|cavalete)/;

const STRONG_COLOR_IDS = new Set([
  "preto",
  "rosa",
  "marsala",
  "vermelho",
  "laranja",
  "amarelo",
  "verde",
  "verde_limao",
  "azul",
  "roxo",
  "lilas",
]);

/**
 * Sugere cores e neutralidade a partir do nome da peça (usado como sugestão leve no /admin).
 * Reconhece separadamente verde-limão/limão/lime -> verde_limao e lilás/lavanda -> lilas.
 */
export function inferColorsFromName(name: string): { colors: string[]; isNeutral: boolean } {
  let text = normalizeText(name);
  const colors: string[] = [];

  const addIf = (id: string, pattern: RegExp, stripAfter = false) => {
    if (pattern.test(text)) {
      if (!colors.includes(id)) colors.push(id);
      if (stripAfter) text = text.replace(new RegExp(pattern.source, "g"), " ");
    }
  };

  // Detecta subtons específicos primeiro e remove do texto para não duplicar na cor-pai
  addIf("verde_limao", /\b(verde[\s-]?limao|limao|lime)\b/, true);
  addIf("lilas", /\b(lilas|lavanda)\b/, true);

  addIf("branco", /\b(branc[oa]s?|white|neve|perola)\b/);
  addIf("bege", /\b(bege|off[\s-]?white|creme|areia|palha|champagne|marfim|nude|cru)\b/);
  addIf("madeira", /\b(madeira|amadeirad[oa]|ripad[oa]|pinus|mdf|rustic[oa]|carvalho|freijo)\b/);
  addIf("dourado", /\b(dourad[oa]s?|ouro|gold)\b/);
  addIf("prata", /\b(prata|pratead[oa]s?|cromad[oa]|inox|silver|espelhad[oa])\b/);
  addIf("preto", /\b(pret[oa]s?|black|grafite|chumbo)\b/);
  addIf("rosa", /\b(rosa|ros[eé]|pink|blush|salmao|coral|fucsia)\b/);
  addIf("marsala", /\b(marsala|vinho|bordo|terracota)\b/);
  addIf("vermelho", /\b(vermelh[oa]s?|rubi|escarlate)\b/);
  addIf("laranja", /\b(laranja|tangerina|pessego|abobora)\b/);
  addIf("amarelo", /\b(amarel[oa]s?|mostarda|canario)\b/);
  addIf("verde", /\b(verde|menta|tiffany|oliva|musgo|esmeralda|folhagem)\b/);
  addIf("azul", /\b(azul|marinho|celeste|turquesa|royal)\b/);
  addIf("roxo", /\b(rox[oa]s?|violeta|purpura)\b/);

  const isNeutral = NEUTRAL_NAME_PATTERN.test(normalizeText(name));
  return { colors, isNeutral };
}

const GENERIC_NEUTRAL_SHAPES = new Set(["cilindro_g", "cilindro_m", "cilindro_p", "tapete"]);

/**
 * Determina se a peça atua como item neutro ("Combina com tudo") no montador.
 * - `piece.is_neutral === true` -> sempre neutro.
 * - Se o admin atribuiu cores explícitas e deixou `is_neutral === false` -> respeita (não força neutro).
 * - Se `colors` está vazio e a peça é um cilindro/mobiliário base genérico sem cor forte no nome -> fallback neutro.
 */
export function isPieceEffectivelyNeutral(piece: Pick<RentalPiece, "is_neutral" | "colors" | "piece_shape" | "name">): boolean {
  if (piece.is_neutral) return true;
  if (piece.colors && piece.colors.length > 0) return false;

  if (GENERIC_NEUTRAL_SHAPES.has(piece.piece_shape)) return true;

  const normalized = normalizeText(piece.name);
  if (NEUTRAL_NAME_PATTERN.test(normalized)) {
    const inferred = inferColorsFromName(piece.name).colors;
    const hasStrongColorInName = inferred.some((c) => STRONG_COLOR_IDS.has(c));
    if (!hasStrongColorInName) return true;
  }

  return false;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned[0]! + cleaned[0]!, 16);
    const g = Number.parseInt(cleaned[1]! + cleaned[1]!, 16);
    const b = Number.parseInt(cleaned[2]! + cleaned[2]!, 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

const COLOR_RGB_ENTRIES = PIECE_COLORS.map((c) => ({
  id: c.id,
  rgb: parseHexRgb(c.hex) ?? ([0, 0, 0] as [number, number, number]),
}));

export function mapHexToNearestPieceColor(hex: string): string | null {
  const rgb = parseHexRgb(hex);
  if (!rgb) return null;

  let bestId: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const entry of COLOR_RGB_ENTRIES) {
    // Distância RGB ponderada perceptualmente (redmean)
    const rMean = (rgb[0] + entry.rgb[0]) / 2;
    const dr = rgb[0] - entry.rgb[0];
    const dg = rgb[1] - entry.rgb[1];
    const db = rgb[2] - entry.rgb[2];
    const dist = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = entry.id;
    }
  }

  return bestId;
}

/**
 * Mapeia um tema para os slugs de cor de PIECE_COLORS usando os hex de `palette_colors`
 * e palavras de cor presentes em `theme.name`.
 */
export function getThemeColorIds(theme: Pick<PegueMonteTheme, "name" | "palette_colors">): string[] {
  const set = new Set<string>();
  for (const hex of theme.palette_colors ?? []) {
    const nearest = mapHexToNearestPieceColor(hex);
    if (nearest) set.add(nearest);
  }
  for (const inferred of inferColorsFromName(theme.name).colors) {
    set.add(inferred);
  }
  return Array.from(set);
}
