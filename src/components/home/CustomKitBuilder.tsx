import { useEffect, useMemo, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  Loader2,
  Minus,
  Package,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { todayIso } from "@/components/CartSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getColorSwatchStyle,
  getPieceColorMeta,
  getThemeColorIds,
  isPieceEffectivelyNeutral,
  PIECE_COLORS,
} from "@/lib/pieceColors";
import { buildCustomKitMessage, formatPrice, whatsappUrl } from "@/lib/whatsapp";
import { uploadMontageSnapshot } from "@/services/supabaseService";
import type { PegueMonteTheme, PieceShape, RentalPiece, StoreSettings } from "@/types/catalog";

const COLORS_ONLY_ID = "__colors_only__";
const DEFAULT_PALETTE = ["#E5CFD2", "#9E7F85", "#5A323A"];
const STORAGE_KEY = "luartfest:montador:v1";

type LayoutPreset = "classic" | "asymmetric" | "compact";
type PieceRole = "rug" | "panel" | "cylinder_g" | "cylinder_m" | "cylinder_p" | "tabletop";
type LayerBand = 100 | 200 | 300 | 400;
export type PieceStepId = "paineis" | "mesas" | "bandejas" | "extras";
type WizardStepId = PieceStepId | "revisar";

interface StageItem {
  uid: string;
  pieceId: string;
  x: number;
  /** Coordenada Y da base inferior da peça (% da altura do palco). */
  y: number;
  scale: number;
  /** Ordem relativa estritamente dentro da faixa fixa (0 a 90). */
  subOrder: number;
  colorIndex: number;
  useThemePrint: boolean;
}

interface StoredBuilderState {
  items: StageItem[];
  selectedThemeId: string;
  selectedColors?: string[];
  eventDate: string;
  noDate?: boolean;
}

function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function clampSubOrder(value: number): number {
  return Math.max(0, Math.min(90, Math.fround(value)));
}

function isPanel(shape: PieceShape): boolean {
  return shape === "painel_romano" || shape === "painel_redondo";
}

function isCylinder(shape: PieceShape): boolean {
  return shape === "cilindro_g" || shape === "cilindro_m" || shape === "cilindro_p";
}

/**
 * Hierarquia rígida de camadas no palco:
 * 100 = Chão (Tapetes)
 * 200 = Fundo (Painéis e Arcos)
 * 300 = Mesas (Cilindros, Cubos, Ampulhetas e Escadinhas)
 * 400 = Sobre a mesa (Boleiras, Doceiras, Bandejas, Vasos e Displays)
 */
function getLayerBand(piece: RentalPiece): LayerBand {
  const order = Number(piece.layer_order);
  const isExplicitNonGeneric = Number.isFinite(order) && order > 0 && order !== 40;

  if (isExplicitNonGeneric) {
    if (order <= 15) return 100;
    if (order <= 25) return 200;
    if (order <= 35) return 300;
    return 400;
  }

  if (piece.piece_shape === "tapete") return 100;
  if (isPanel(piece.piece_shape)) return 200;
  if (isCylinder(piece.piece_shape)) return 300;

  const text = stripAccents(`${piece.category} ${piece.name}`);
  if (/\btapete/.test(text)) return 100;
  if (/\b(painel|paineis|arco|romano|fundo|cortina|muro)/.test(text)) return 200;
  if (/\b(cilindro|mesa|cubo|escada|escadinha|aparador|trio|ampulheta)/.test(text)) return 300;
  return 400;
}

/**
 * Classificação pura e exaustiva: 100% das peças ativas aparecem em exatamente uma etapa.
 */
export function getPieceStep(piece: RentalPiece): PieceStepId {
  const band = getLayerBand(piece);
  if (band === 200) return "paineis";
  if (band === 300) return "mesas";
  if (band === 100) return "extras";

  const text = stripAccents(`${piece.category} ${piece.name}`);
  if (/\b(boleira|doceira|bandeja|vaso|arranjo|display|suporte|porta|prato|travessa|taca)/.test(text)) {
    return "bandejas";
  }
  const cat = stripAccents(piece.category);
  if (cat.includes("bandeja") || cat.includes("doceira") || cat.includes("vaso")) {
    return "bandejas";
  }
  return "extras";
}

function inferPieceRole(piece: RentalPiece): PieceRole {
  const shape = piece.piece_shape;
  if (shape === "tapete") return "rug";
  if (isPanel(shape)) return "panel";
  if (shape === "cilindro_g") return "cylinder_g";
  if (shape === "cilindro_m") return "cylinder_m";
  if (shape === "cilindro_p") return "cylinder_p";

  const text = stripAccents(`${piece.name} ${piece.category}`);
  if (/tapete/.test(text)) return "rug";
  if (/painel|paineis|arco|romano|cortina/.test(text)) return "panel";
  if (/cilindro\s*p\b|cilindro\s+pequeno/.test(text)) return "cylinder_p";
  if (/cilindro\s*m\b|cilindro\s+medio/.test(text)) return "cylinder_m";
  if (/cilindro|cubo|mesa|escad|aparador|ampulheta/.test(text)) return "cylinder_g";
  return "tabletop";
}

function resolvePieceWidthPct(piece: RentalPiece): number {
  const configured = Number(piece.default_width_pct);
  const isGenericLegacy = !Number.isFinite(configured) || configured <= 0 || configured === 12 || configured === 14;

  if (!isGenericLegacy) {
    return Math.min(60, Math.max(5, configured));
  }

  if (piece.piece_shape === "painel_redondo") return 34;
  if (piece.piece_shape === "painel_romano") return 30;
  if (piece.piece_shape === "tapete") return 48;
  if (piece.piece_shape === "cilindro_g") return 16;
  if (piece.piece_shape === "cilindro_m") return 13;
  if (piece.piece_shape === "cilindro_p") return 11;

  const role = inferPieceRole(piece);
  switch (role) {
    case "rug":
      return 48;
    case "panel":
      return 30;
    case "cylinder_g":
      return 16;
    case "cylinder_m":
      return 13;
    case "cylinder_p":
      return 11;
    default:
      return 9;
  }
}

function initialSubOrder(
  piece: RentalPiece,
  existing: StageItem[],
  pieceMap: Map<string, RentalPiece>,
): number {
  const band = getLayerBand(piece);
  const sameBandCount = existing.filter((it) => {
    const p = pieceMap.get(it.pieceId);
    return p ? getLayerBand(p) === band : false;
  }).length;

  if (band === 300) {
    const role = inferPieceRole(piece);
    const base = role === "cylinder_p" ? 55 : role === "cylinder_m" ? 35 : 15;
    return clampSubOrder(base + sameBandCount * 2);
  }

  return clampSubOrder(20 + sameBandCount * 2);
}

function smartInitialPosition(
  piece: RentalPiece,
  existing: StageItem[],
  pieceMap: Map<string, RentalPiece>,
): { x: number; y: number; colorIndex: number } {
  const role = inferPieceRole(piece);

  if (role === "rug") {
    return { x: 50, y: 95, colorIndex: 0 };
  }

  if (role === "panel") {
    const panelsCount = existing.filter((i) => {
      const p = pieceMap.get(i.pieceId);
      return p ? inferPieceRole(p) === "panel" : false;
    }).length;
    const xs = [50, 34, 66, 42, 58];
    return { x: xs[panelsCount % xs.length] ?? 50, y: 82, colorIndex: panelsCount % 3 };
  }

  if (role === "cylinder_g" || role === "cylinder_m" || role === "cylinder_p") {
    const cylCount = existing.filter((i) => {
      const p = pieceMap.get(i.pieceId);
      const r = p ? inferPieceRole(p) : "tabletop";
      return r === "cylinder_g" || r === "cylinder_m" || r === "cylinder_p";
    }).length;
    const xs = [50, 36, 64, 24, 76];
    const y = role === "cylinder_g" ? 86 : role === "cylinder_m" ? 88 : 90;
    return {
      x: xs[cylCount % xs.length] ?? 50,
      y,
      colorIndex: cylCount % 3,
    };
  }

  const decoCount = existing.filter((i) => {
    const p = pieceMap.get(i.pieceId);
    return p ? inferPieceRole(p) === "tabletop" : true;
  }).length;
  const xs = [50, 36, 64, 43, 57, 29, 71];
  const ys = [56, 60, 62, 55, 59];
  return {
    x: xs[decoCount % xs.length] ?? 50,
    y: ys[decoCount % ys.length] ?? 58,
    colorIndex: 0,
  };
}

function applyPresetLayout(
  items: StageItem[],
  preset: LayoutPreset,
  pieceMap: Map<string, RentalPiece>,
): StageItem[] {
  const rugs: StageItem[] = [];
  const panels: StageItem[] = [];
  const cylinders: StageItem[] = [];
  const decos: StageItem[] = [];

  for (const item of items) {
    const p = pieceMap.get(item.pieceId);
    const role = p ? inferPieceRole(p) : "tabletop";
    if (role === "rug") rugs.push(item);
    else if (role === "panel") panels.push(item);
    else if (role === "cylinder_g" || role === "cylinder_m" || role === "cylinder_p") cylinders.push(item);
    else decos.push(item);
  }

  const next = new Map<string, Partial<StageItem>>();

  if (preset === "classic") {
    rugs.forEach((it) => next.set(it.uid, { x: 50, y: 95, scale: 1 }));
    panels.forEach((it, idx) => {
      const offset = panels.length === 1 ? 0 : (idx - (panels.length - 1) / 2) * 20;
      next.set(it.uid, { x: 50 + offset, y: 82, scale: 1 });
    });
    const cylXs = cylinders.length === 1 ? [50] : cylinders.length === 2 ? [40, 60] : [50, 35, 65, 23, 77];
    cylinders.forEach((it, idx) => {
      const p = pieceMap.get(it.pieceId);
      const role = p ? inferPieceRole(p) : "cylinder_m";
      const y = role === "cylinder_g" ? 86 : role === "cylinder_m" ? 88 : 90;
      next.set(it.uid, { x: cylXs[idx % cylXs.length] ?? 50, y, scale: 1 });
    });
    decos.forEach((it, idx) => {
      const spread = decos.length === 1 ? 0 : (idx - (decos.length - 1) / 2) * 10;
      const y = idx === 0 ? 55 : idx % 2 === 1 ? 59 : 61;
      next.set(it.uid, { x: Math.max(18, Math.min(82, 50 + spread)), y, scale: 1 });
    });
  } else if (preset === "asymmetric") {
    rugs.forEach((it) => next.set(it.uid, { x: 52, y: 95, scale: 1 }));
    panels.forEach((it, idx) => {
      next.set(it.uid, { x: 35 + idx * 14, y: 82, scale: 1 });
    });
    const cylXs = [48, 61, 72, 36, 81];
    cylinders.forEach((it, idx) => {
      const p = pieceMap.get(it.pieceId);
      const role = p ? inferPieceRole(p) : "cylinder_m";
      const y = role === "cylinder_g" ? 86 : role === "cylinder_m" ? 88 : 90;
      next.set(it.uid, { x: cylXs[idx % cylXs.length] ?? 55, y, scale: 1 });
    });
    decos.forEach((it, idx) => {
      const y = 55 + (idx % 3) * 3;
      next.set(it.uid, { x: Math.min(82, 46 + idx * 9), y, scale: 1 });
    });
  } else {
    rugs.forEach((it) => next.set(it.uid, { x: 50, y: 94, scale: 0.85 }));
    panels.forEach((it, idx) => {
      const offset = panels.length === 1 ? 0 : (idx - (panels.length - 1) / 2) * 14;
      next.set(it.uid, { x: 50 + offset, y: 82, scale: 0.9 });
    });
    const cylXs = cylinders.length === 1 ? [50] : cylinders.length === 2 ? [43, 57] : [50, 39, 61, 31, 69];
    cylinders.forEach((it, idx) => {
      const p = pieceMap.get(it.pieceId);
      const role = p ? inferPieceRole(p) : "cylinder_m";
      const y = role === "cylinder_g" ? 86 : role === "cylinder_m" ? 88 : 90;
      next.set(it.uid, { x: cylXs[idx % cylXs.length] ?? 50, y, scale: 0.9 });
    });
    decos.forEach((it, idx) => {
      const spread = decos.length === 1 ? 0 : (idx - (decos.length - 1) / 2) * 8;
      const y = idx === 0 ? 57 : 61;
      next.set(it.uid, { x: Math.max(25, Math.min(75, 50 + spread)), y, scale: 0.9 });
    });
  }

  return items.map((item) => ({ ...item, ...(next.get(item.uid) ?? {}) }));
}

function ShapePreviewIcon({ shape }: { shape: PieceShape }) {
  if (shape === "painel_romano") {
    return <span className="inline-block h-7 w-5 rounded-t-full border-2 border-primary/70 bg-blush/60" />;
  }
  if (shape === "painel_redondo") {
    return <span className="inline-block size-7 rounded-full border-2 border-primary/70 bg-blush/60" />;
  }
  if (shape === "cilindro_g") {
    return <span className="inline-block h-7 w-4 rounded-xs border-2 border-primary/70 bg-mauve/40" />;
  }
  if (shape === "cilindro_m") {
    return <span className="inline-block h-6 w-4 rounded-xs border-2 border-primary/70 bg-mauve/40" />;
  }
  if (shape === "cilindro_p") {
    return <span className="inline-block h-4 w-4 rounded-xs border-2 border-primary/70 bg-mauve/40" />;
  }
  if (shape === "tapete") {
    return <span className="inline-block h-3 w-8 rounded-full border-2 border-primary/70 bg-blush/70" />;
  }
  return <Package className="size-5 text-mauve" />;
}

function StagePieceVisual({
  item,
  piece,
  theme,
  palette,
}: {
  item: StageItem;
  piece: RentalPiece;
  theme: PegueMonteTheme | null;
  palette: string[];
}) {
  const color = palette[item.colorIndex % palette.length] ?? DEFAULT_PALETTE[0];
  const shape = piece.piece_shape;

  if (shape === "painel_romano") {
    const showPrint = item.useThemePrint && Boolean(theme?.panel_image_url);
    return (
      <div
        className="relative aspect-3/5 w-full overflow-hidden rounded-t-full ring-1 ring-black/10"
        style={{
          backgroundColor: color,
          backgroundImage: showPrint
            ? undefined
            : "linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%, rgba(0,0,0,0.08) 100%)",
          filter: "drop-shadow(0 10px 14px rgba(0, 0, 0, 0.16))",
        }}
      >
        {showPrint && theme?.panel_image_url && (
          <img
            src={theme.panel_image_url}
            alt={piece.name}
            crossOrigin="anonymous"
            draggable={false}
            className="size-full object-cover"
          />
        )}
      </div>
    );
  }

  if (shape === "painel_redondo") {
    const showPrint = item.useThemePrint && Boolean(theme?.panel_image_url);
    return (
      <div
        className="relative aspect-square w-full overflow-hidden rounded-full ring-1 ring-black/10"
        style={{
          backgroundColor: color,
          backgroundImage: showPrint
            ? undefined
            : "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.25), rgba(0,0,0,0.08))",
          filter: "drop-shadow(0 10px 14px rgba(0, 0, 0, 0.16))",
        }}
      >
        {showPrint && theme?.panel_image_url && (
          <img
            src={theme.panel_image_url}
            alt={piece.name}
            crossOrigin="anonymous"
            draggable={false}
            className="size-full object-cover"
          />
        )}
      </div>
    );
  }

  if (isCylinder(shape)) {
    const aspect =
      shape === "cilindro_g"
        ? "aspect-[1/1.85]"
        : shape === "cilindro_m"
          ? "aspect-[1/1.45]"
          : "aspect-[1/1.1]";
    return (
      <div
        className={`relative ${aspect} w-full overflow-hidden rounded-t-[10px] rounded-b-[6px] ring-1 ring-black/10`}
        style={{
          backgroundColor: color,
          filter: "drop-shadow(0 8px 12px rgba(0, 0, 0, 0.18))",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(0,0,0,0.16) 0%, rgba(255,255,255,0.28) 26%, rgba(255,255,255,0.06) 56%, rgba(0,0,0,0.2) 100%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-2.5 rounded-t-[10px] border-b border-white/25"
          style={{ backgroundColor: "rgba(255,255,255,0.16)" }}
        />
      </div>
    );
  }

  if (shape === "tapete") {
    if (piece.image_url) {
      return (
        <img
          src={piece.image_url}
          alt={piece.name}
          crossOrigin="anonymous"
          draggable={false}
          className="block h-auto w-full bg-transparent object-contain"
          style={{ filter: "drop-shadow(0 6px 10px rgba(0, 0, 0, 0.12))" }}
        />
      );
    }
    return (
      <div
        className="relative aspect-3/1 w-full overflow-hidden rounded-full ring-1 ring-black/10"
        style={{ backgroundColor: color }}
      >
        <div className="pointer-events-none absolute inset-1.5 rounded-full border border-white/35" />
      </div>
    );
  }

  if (piece.image_url) {
    return (
      <img
        src={piece.image_url}
        alt={piece.name}
        crossOrigin="anonymous"
        draggable={false}
        className="block h-auto w-full bg-transparent object-contain"
        style={{ filter: "drop-shadow(0 8px 12px rgba(0, 0, 0, 0.16))" }}
      />
    );
  }

  return (
    <div className="flex aspect-square w-full items-center justify-center rounded-md border border-dashed border-mauve/40 bg-transparent p-2">
      <Package className="size-6 text-mauve" />
    </div>
  );
}

interface Props {
  pieces: RentalPiece[];
  themes: PegueMonteTheme[];
  settings: StoreSettings;
  phone: string;
  onSummaryChange?: (summary: { total: number; itemCount: number }) => void;
}

export function CustomKitBuilder({ pieces, themes, settings, phone, onSummaryChange }: Props) {
  const builderPieces = useMemo(() => pieces.filter((p) => p.builder_enabled), [pieces]);
  const activeThemes = useMemo(() => themes.filter((t) => t.active), [themes]);
  const pieceMap = useMemo(() => new Map(builderPieces.map((p) => [p.id, p])), [builderPieces]);

  // Agrupa 100% das peças ativas em exatamente uma etapa
  const piecesByStep = useMemo(() => {
    const groups: Record<PieceStepId, RentalPiece[]> = {
      paineis: [],
      mesas: [],
      bandejas: [],
      extras: [],
    };
    for (const p of builderPieces) {
      groups[getPieceStep(p)].push(p);
    }
    return groups;
  }, [builderPieces]);

  // Etapas dinâmicas: oculta "Tapetes e Extras" automaticamente se não houver peças nessa etapa
  const steps = useMemo(() => {
    const list: { id: WizardStepId; shortLabel: string; title: string }[] = [
      { id: "paineis", shortLabel: "Painéis", title: "Painéis e Tema" },
      { id: "mesas", shortLabel: "Mesas", title: "Mesas e Cilindros" },
      { id: "bandejas", shortLabel: "Bandejas", title: "Bandejas e Boleiras" },
    ];
    if (piecesByStep.extras.length > 0) {
      list.push({ id: "extras", shortLabel: "Extras", title: "Tapetes e Extras" });
    }
    list.push({ id: "revisar", shortLabel: "Revisar", title: "Revisar e Orçar" });
    return list;
  }, [piecesByStep.extras.length]);

  const stageBg = settings.builder_bg_url?.trim() || "/builder-bg.webp";
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    setBgFailed(false);
  }, [stageBg]);

  const [activeStepId, setActiveStepId] = useState<WizardStepId>("paineis");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedThemeId, setSelectedThemeId] = useState<string>(() => activeThemes[0]?.id ?? COLORS_ONLY_ID);
  const [stageItems, setStageItems] = useState<StageItem[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [noDate, setNoDate] = useState(false);
  const [dateError, setDateError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sending, setSending] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const paletteScrollRef = useRef<HTMLDivElement>(null);
  const stepperScrollRef = useRef<HTMLElement>(null);
  const stepButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [hasMorePaletteRight, setHasMorePaletteRight] = useState(false);
  const [hasMoreStepsRight, setHasMoreStepsRight] = useState(false);
  const dragRef = useRef<{
    uid: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const availableColors = useMemo(() => {
    const present = new Set<string>();
    for (const p of builderPieces) {
      for (const c of p.colors) present.add(c);
    }
    return PIECE_COLORS.filter((c) => present.has(c.id));
  }, [builderPieces]);

  useEffect(() => {
    const el = paletteScrollRef.current;
    if (!el) return;
    const update = () => {
      setHasMorePaletteRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      ro?.disconnect();
    };
  }, [availableColors.length]);

  useEffect(() => {
    const el = stepperScrollRef.current;
    if (!el) return;
    const update = () => {
      setHasMoreStepsRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      ro?.disconnect();
    };
  }, [steps.length]);

  useEffect(() => {
    const btn = stepButtonRefs.current[activeStepId];
    btn?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [activeStepId]);

  // Hidratação de sessionStorage (mantém a montagem se recarregar a página por engano)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredBuilderState>;
        if (Array.isArray(parsed.items)) {
          const validItems = parsed.items.filter(
            (it): it is StageItem => Boolean(it && typeof it.pieceId === "string" && pieceMap.has(it.pieceId)),
          );
          if (validItems.length > 0) setStageItems(validItems);
        }
        if (typeof parsed.selectedThemeId === "string") {
          const validTheme =
            parsed.selectedThemeId === COLORS_ONLY_ID || activeThemes.some((t) => t.id === parsed.selectedThemeId);
          if (validTheme) setSelectedThemeId(parsed.selectedThemeId);
        }
        if (Array.isArray(parsed.selectedColors)) {
          const validColors = parsed.selectedColors.filter(
            (c): c is string => typeof c === "string" && availableColors.some((ac) => ac.id === c),
          );
          if (validColors.length > 0) setSelectedColors(validColors);
        }
        if (typeof parsed.eventDate === "string") setDate(parsed.eventDate);
        if (typeof parsed.noDate === "boolean") setNoDate(parsed.noDate);
      }
    } catch {
      // ignora erro de storage indisponível
    } finally {
      setHydrated(true);
    }
    // executa uma vez na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: StoredBuilderState = {
        items: stageItems,
        selectedThemeId,
        selectedColors,
        eventDate: date,
        noDate,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignora storage indisponível
    }
  }, [hydrated, stageItems, selectedThemeId, selectedColors, date, noDate]);

  const activeTheme = useMemo(
    () => (selectedThemeId === COLORS_ONLY_ID ? null : (activeThemes.find((t) => t.id === selectedThemeId) ?? null)),
    [activeThemes, selectedThemeId],
  );

  const activePalette = activeTheme?.palette_colors.length ? activeTheme.palette_colors : DEFAULT_PALETTE;

  const pieceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of stageItems) {
      counts.set(item.pieceId, (counts.get(item.pieceId) ?? 0) + 1);
    }
    return counts;
  }, [stageItems]);

  const stepCounts = useMemo(() => {
    const counts: Record<PieceStepId, number> = { paineis: 0, mesas: 0, bandejas: 0, extras: 0 };
    for (const item of stageItems) {
      const piece = pieceMap.get(item.pieceId);
      if (piece) counts[getPieceStep(piece)] += 1;
    }
    return counts;
  }, [stageItems, pieceMap]);

  const groupedSummary = useMemo(() => {
    const map = new Map<string, { piece: RentalPiece; quantity: number }>();
    for (const item of stageItems) {
      const piece = pieceMap.get(item.pieceId);
      if (!piece) continue;
      const entry = map.get(piece.id);
      if (entry) entry.quantity += 1;
      else map.set(piece.id, { piece, quantity: 1 });
    }
    return Array.from(map.values());
  }, [stageItems, pieceMap]);

  const piecesTotal = useMemo(
    () => groupedSummary.reduce((sum, entry) => sum + entry.piece.unit_price * entry.quantity, 0),
    [groupedSummary],
  );
  const themePrice = activeTheme && activeTheme.theme_price > 0 ? activeTheme.theme_price : 0;
  const grandTotal = piecesTotal + themePrice;

  useEffect(() => {
    onSummaryChange?.({ total: grandTotal, itemCount: stageItems.length });
  }, [grandTotal, stageItems.length, onSummaryChange]);

  const currentStepIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === activeStepId),
  );
  const currentStep = steps[currentStepIndex] ?? steps[0]!;
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;
  const nextStep = !isLastStep ? steps[currentStepIndex + 1] : null;
  const prevStep = !isFirstStep ? steps[currentStepIndex - 1] : null;

  const toggleColorFilter = (colorId: string) => {
    setSelectedColors((prev) =>
      prev.includes(colorId) ? prev.filter((c) => c !== colorId) : [...prev, colorId],
    );
  };

  const stepFilterResult = useMemo(() => {
    if (activeStepId === "revisar") {
      return { items: [] as RentalPiece[], showingNeutralOnly: false };
    }
    const baseList = piecesByStep[activeStepId] ?? [];
    const q = stripAccents(searchQuery.trim());
    const textFiltered = q
      ? baseList.filter((p) => {
          const colorLabels = p.colors.map((id) => getPieceColorMeta(id)?.label ?? id).join(" ");
          const hay = stripAccents(`${p.name} ${p.category} ${colorLabels} ${p.notes ?? ""}`);
          return hay.includes(q);
        })
      : baseList;

    if (selectedColors.length === 0) {
      return { items: textFiltered, showingNeutralOnly: false };
    }

    const exactMatches: RentalPiece[] = [];
    const neutralMatches: RentalPiece[] = [];

    for (const piece of textFiltered) {
      const hasDirectColor = piece.colors.some((c) => selectedColors.includes(c));
      if (hasDirectColor) exactMatches.push(piece);
      else if (isPieceEffectivelyNeutral(piece)) neutralMatches.push(piece);
    }

    return {
      items: [...exactMatches, ...neutralMatches],
      showingNeutralOnly: exactMatches.length === 0 && neutralMatches.length > 0,
    };
  }, [activeStepId, piecesByStep, searchQuery, selectedColors]);

  const filteredStepPieces = stepFilterResult.items;

  // Temas ordenados pela paleta ativa na Etapa 1
  const { matchingThemes, otherThemes } = useMemo(() => {
    if (selectedColors.length === 0) {
      return { matchingThemes: activeThemes, otherThemes: [] as PegueMonteTheme[] };
    }
    const matching: PegueMonteTheme[] = [];
    const others: PegueMonteTheme[] = [];
    for (const theme of activeThemes) {
      const ids = getThemeColorIds(theme);
      if (ids.some((id) => selectedColors.includes(id))) matching.push(theme);
      else others.push(theme);
    }
    return { matchingThemes: matching, otherThemes: others };
  }, [activeThemes, selectedColors]);

  // Verifica se uma peça posicionada no palco está fora da paleta filtrada
  const isItemOutsidePalette = (item: StageItem, piece: RentalPiece): boolean => {
    if (selectedColors.length === 0) return false;
    if (isPieceEffectivelyNeutral(piece)) return false;
    // Peças dinâmicas sem cor fixa cadastrada assumem a cor da paleta do tema
    const isDynamicShape =
      isCylinder(piece.piece_shape) ||
      (isPanel(piece.piece_shape) && !item.useThemePrint) ||
      (piece.piece_shape === "tapete" && !piece.image_url);
    if (isDynamicShape && piece.colors.length === 0) return false;
    return piece.colors.length > 0 && !piece.colors.some((c) => selectedColors.includes(c));
  };

  const offPaletteStageItems = useMemo(() => {
    if (selectedColors.length === 0) return [] as { item: StageItem; piece: RentalPiece }[];
    const list: { item: StageItem; piece: RentalPiece }[] = [];
    for (const item of stageItems) {
      const piece = pieceMap.get(item.pieceId);
      if (piece && isItemOutsidePalette(item, piece)) {
        list.push({ item, piece });
      }
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageItems, pieceMap, selectedColors]);

  const removeOffPaletteItems = () => {
    if (offPaletteStageItems.length === 0) return;
    const removeUids = new Set(offPaletteStageItems.map((e) => e.item.uid));
    const count = removeUids.size;
    setStageItems((prev) => prev.filter((it) => !removeUids.has(it.uid)));
    if (selectedUid && removeUids.has(selectedUid)) setSelectedUid(null);
    toast.success(
      count === 1
        ? "1 peça fora da paleta foi removida do palco."
        : `${count} peças fora da paleta foram removidas do palco.`,
    );
  };

  const selectedItem = stageItems.find((i) => i.uid === selectedUid) ?? null;
  const selectedPiece = selectedItem ? (pieceMap.get(selectedItem.pieceId) ?? null) : null;

  const addPiece = (piece: RentalPiece) => {
    setStageItems((prev) => {
      const pos = smartInitialPosition(piece, prev, pieceMap);
      const nextUid = `${piece.id}-${crypto.randomUUID().slice(0, 8)}`;
      const item: StageItem = {
        uid: nextUid,
        pieceId: piece.id,
        x: pos.x,
        y: pos.y,
        scale: 1,
        subOrder: initialSubOrder(piece, prev, pieceMap),
        colorIndex: pos.colorIndex,
        useThemePrint: isPanel(piece.piece_shape),
      };
      setSelectedUid(nextUid);
      setConfirmClear(false);
      return [...prev, item];
    });
  };

  const removeOnePiece = (pieceId: string) => {
    setStageItems((prev) => {
      const idx = [...prev].reverse().findIndex((it) => it.pieceId === pieceId);
      if (idx === -1) return prev;
      const realIndex = prev.length - 1 - idx;
      const removed = prev[realIndex];
      if (removed && removed.uid === selectedUid) setSelectedUid(null);
      return prev.filter((_, i) => i !== realIndex);
    });
  };

  const removeAllOfPiece = (pieceId: string) => {
    setStageItems((prev) => {
      const next = prev.filter((it) => it.pieceId !== pieceId);
      if (selectedUid && !next.some((it) => it.uid === selectedUid)) setSelectedUid(null);
      return next;
    });
  };

  const updateSelected = (updater: (item: StageItem) => StageItem) => {
    if (!selectedUid) return;
    setStageItems((prev) => prev.map((it) => (it.uid === selectedUid ? updater(it) : it)));
  };

  const duplicateSelected = () => {
    if (!selectedItem) return;
    const copyUid = `${selectedItem.pieceId}-${crypto.randomUUID().slice(0, 8)}`;
    const copy: StageItem = {
      ...selectedItem,
      uid: copyUid,
      x: Math.min(90, selectedItem.x + 6),
      y: Math.min(95, selectedItem.y + 2),
    };
    setStageItems((prev) => [...prev, copy]);
    setSelectedUid(copyUid);
  };

  const removeSelected = () => {
    if (!selectedUid) return;
    setStageItems((prev) => prev.filter((it) => it.uid !== selectedUid));
    setSelectedUid(null);
  };

  const bringForwardInBand = () => {
    if (!selectedItem || !selectedPiece) return;
    const band = getLayerBand(selectedPiece);
    setStageItems((prev) => {
      const siblingSubs = prev
        .filter((it) => it.uid !== selectedItem.uid && pieceMap.has(it.pieceId) && getLayerBand(pieceMap.get(it.pieceId)!) === band)
        .map((it) => it.subOrder);
      const maxSibling = siblingSubs.length > 0 ? Math.max(...siblingSubs) : selectedItem.subOrder;
      const targetSub = clampSubOrder(Math.max(selectedItem.subOrder + 2, maxSibling + 1));

      if (maxSibling >= 90 && selectedItem.subOrder >= 90) {
        return prev.map((it) => {
          if (it.uid === selectedItem.uid) return { ...it, subOrder: 90 };
          const p = pieceMap.get(it.pieceId);
          if (p && getLayerBand(p) === band) return { ...it, subOrder: clampSubOrder(it.subOrder - 1) };
          return it;
        });
      }
      return prev.map((it) => (it.uid === selectedItem.uid ? { ...it, subOrder: targetSub } : it));
    });
  };

  const sendBackwardInBand = () => {
    if (!selectedItem || !selectedPiece) return;
    const band = getLayerBand(selectedPiece);
    setStageItems((prev) => {
      const siblingSubs = prev
        .filter((it) => it.uid !== selectedItem.uid && pieceMap.has(it.pieceId) && getLayerBand(pieceMap.get(it.pieceId)!) === band)
        .map((it) => it.subOrder);
      const minSibling = siblingSubs.length > 0 ? Math.min(...siblingSubs) : selectedItem.subOrder;
      const targetSub = clampSubOrder(Math.min(selectedItem.subOrder - 2, minSibling - 1));

      if (minSibling <= 0 && selectedItem.subOrder <= 0) {
        return prev.map((it) => {
          if (it.uid === selectedItem.uid) return { ...it, subOrder: 0 };
          const p = pieceMap.get(it.pieceId);
          if (p && getLayerBand(p) === band) return { ...it, subOrder: clampSubOrder(it.subOrder + 1) };
          return it;
        });
      }
      return prev.map((it) => (it.uid === selectedItem.uid ? { ...it, subOrder: targetSub } : it));
    });
  };

  const applyPreset = (preset: LayoutPreset) => {
    if (stageItems.length === 0) return;
    setStageItems((prev) => applyPresetLayout(prev, preset, pieceMap));
  };

  const clearStage = () => {
    setStageItems([]);
    setSelectedUid(null);
    setConfirmClear(false);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignora
    }
  };

  const goToStep = (id: WizardStepId) => {
    setActiveStepId(id);
    setSearchQuery("");
  };

  const handleSendWhatsApp = async () => {
    if (groupedSummary.length === 0) {
      toast.error("Adicione pelo menos uma peça ao palco antes de consultar.");
      return;
    }
    if (!date.trim() && !noDate) {
      setDateError(true);
      return;
    }
    setDateError(false);
    setSending(true);
    let snapshotUrl: string | null = null;
    try {
      setSelectedUid(null);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      if (stageRef.current) {
        try {
          const blob = await toBlob(stageRef.current, {
            pixelRatio: 2,
            cacheBust: true,
          });
          if (blob) {
            snapshotUrl = await uploadMontageSnapshot(blob);
          }
        } catch (err) {
          console.error("[CustomKitBuilder] Não foi possível capturar/enviar a foto da montagem:", err);
        }
      }

      const message = buildCustomKitMessage({
        themeName: activeTheme ? activeTheme.name : "Apenas cores (sem estampa)",
        themePrice,
        date: noDate ? "" : date,
        items: groupedSummary.map(({ piece, quantity }) => ({
          name: piece.name,
          quantity,
          unitPrice: piece.unit_price,
        })),
        snapshotUrl,
      });

      window.open(whatsappUrl(phone, message), "_blank", "noopener,noreferrer");
    } finally {
      setSending(false);
    }
  };

  if (builderPieces.length === 0) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-muted-foreground">Ainda não há peças habilitadas no montador.</p>
      </div>
    );
  }

  return (
    <div id="monte-seu-kit" className="w-full max-w-full pb-24 lg:pb-12">
      <div className="container-page w-full min-w-0 max-w-full pt-4 md:pt-7">
        {/* Barra Global de Paleta de Cores (sticky abaixo do topo no mobile; válida para todas as etapas 1 a 4) */}
        {availableColors.length > 0 && (
          <div
            role="region"
            aria-label="Filtrar peças por paleta de cores"
            className="sticky top-16 z-20 mb-5 w-full min-w-0 max-w-full rounded-md border border-border bg-background/95 px-3.5 py-2.5 shadow-xs backdrop-blur-sm lg:static lg:bg-surface lg:px-4 lg:py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Palette className="size-4 shrink-0 text-mauve" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-mauve">
                  Paleta de cores
                </span>
                {hasMorePaletteRight && selectedColors.length === 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[0.7rem] font-medium text-muted-foreground sm:hidden">
                    Deslize <ChevronRight className="size-3" aria-hidden="true" />
                  </span>
                )}
              </div>
              {selectedColors.length > 0 && (
                <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                  <span className="min-w-0 break-words text-muted-foreground">
                    Filtrando:{" "}
                    <strong className="font-semibold text-foreground">
                      {selectedColors.map((id) => getPieceColorMeta(id)?.label ?? id).join(", ")}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedColors([])}
                    className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center rounded-full border border-border bg-surface px-3 text-xs font-medium text-primary transition-colors hover:border-primary sm:min-h-[36px]"
                  >
                    Limpar
                  </button>
                </div>
              )}
            </div>

            <div className="relative mt-2 w-full min-w-0">
              <div
                ref={paletteScrollRef}
                className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-1 pr-10 [scrollbar-width:none] sm:flex-wrap sm:pr-0"
              >
                <button
                  type="button"
                  aria-pressed={selectedColors.length === 0}
                  onClick={() => setSelectedColors([])}
                  className={`min-h-11 shrink-0 cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    selectedColors.length === 0
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-foreground hover:border-primary/60"
                  }`}
                >
                  Todas
                </button>

                {availableColors.map((color) => {
                  const active = selectedColors.includes(color.id);
                  return (
                    <button
                      key={color.id}
                      type="button"
                      aria-label={`Filtrar por ${color.label}`}
                      aria-pressed={active}
                      onClick={() => toggleColorFilter(color.id)}
                      className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary bg-accent/80 font-semibold text-primary ring-1 ring-primary/30"
                          : "border-border bg-surface text-foreground hover:border-primary/50"
                      }`}
                    >
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full ${
                          color.ringClass ?? "border border-black/15"
                        }`}
                        style={getColorSwatchStyle(color)}
                      >
                        {active && (
                          <Check
                            className={`size-3 ${color.light ? "text-foreground" : "text-white"}`}
                            strokeWidth={3}
                          />
                        )}
                      </span>
                      <span className="whitespace-nowrap">{color.label}</span>
                    </button>
                  );
                })}
              </div>

              {hasMorePaletteRight && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-end bg-linear-to-l from-background via-background/85 to-transparent pr-0.5 sm:hidden"
                >
                  <ChevronRight className="size-4 text-mauve" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Layout Estúdio: 58% Palco à esquerda (sticky desktop) | 42% Painel de Etapas à direita */}
        <div className="grid w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)] lg:items-start">
          {/* COLUNA ESQUERDA — PALCO INTERATIVO */}
          <div className="min-w-0 max-w-full lg:sticky lg:top-20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-mauve">
                Palco de montagem (arraste as peças)
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => applyPreset("classic")}
                  disabled={stageItems.length === 0}
                >
                  Clássico Central
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => applyPreset("asymmetric")}
                  disabled={stageItems.length === 0}
                >
                  Assimétrico
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => applyPreset("compact")}
                  disabled={stageItems.length === 0}
                >
                  Mini Table
                </Button>
                {stageItems.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (!confirmClear) {
                        setConfirmClear(true);
                        return;
                      }
                      clearStage();
                    }}
                  >
                    <Trash2 className="size-3.5" /> {confirmClear ? "Confirmar?" : "Limpar"}
                  </Button>
                )}
              </div>
            </div>

            {/* Palco 4:3 */}
            <div
              ref={stageRef}
              onClick={() => {
                setSelectedUid(null);
                setConfirmClear(false);
              }}
              className="relative isolate z-0 mt-2.5 aspect-4/3 w-full select-none overflow-hidden rounded-md border border-border shadow-soft"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 25%, #FFFFFF 0%, #F7F1F0 58%, #EAE1DE 78%), linear-gradient(180deg, #FBF8F7 0%, #EFE8E6 78%, #DFD4CA 78.2%, #CDBBAE 100%)",
              }}
            >
              {bgFailed || !stageBg ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[78%]"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 20%, rgba(255,255,255,0.9) 0%, rgba(246,240,239,0.95) 60%, rgba(235,226,223,1) 100%)",
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[75.5%] h-[2.5%] border-y border-black/10 bg-[#F9F6F5] shadow-[0_2px_4px_rgba(0,0,0,0.06)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]"
                    style={{
                      background: "linear-gradient(180deg, #D9C9BC 0%, #CEBAA9 55%, #C3AC98 100%)",
                    }}
                  />
                </>
              ) : (
                <img
                  src={stageBg}
                  alt=""
                  crossOrigin="anonymous"
                  draggable={false}
                  onError={() => setBgFailed(true)}
                  className="pointer-events-none absolute inset-0 size-full object-cover"
                />
              )}

              {stageItems.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                  <Sparkles className="size-8 text-mauve/70" />
                  <p className="mt-3 break-words font-display text-2xl text-primary">Seu palco está pronto</p>
                  <p className="mt-1 max-w-full break-words text-xs leading-relaxed text-muted-foreground sm:max-w-sm">
                    <span className="hidden md:inline">Clique</span>
                    <span className="md:hidden">Toque</span> em “+ Adicionar” nas etapas abaixo para montar seu kit.
                    Depois, arraste cada peça livremente ou use os layouts prontos.
                  </p>
                </div>
              )}

              {stageItems.map((item) => {
                const piece = pieceMap.get(item.pieceId);
                if (!piece) return null;
                const isSelected = item.uid === selectedUid;
                const baseWidth = resolvePieceWidthPct(piece);
                const widthPct = Math.min(90, Math.max(4, baseWidth * item.scale));
                const effectiveZIndex = getLayerBand(piece) + clampSubOrder(item.subOrder);

                return (
                  <div
                    key={item.uid}
                    role="button"
                    tabIndex={0}
                    aria-label={`${piece.name} no palco`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedUid(item.uid);
                      setConfirmClear(false);
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedUid(item.uid);
                      setConfirmClear(false);
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragRef.current = {
                        uid: item.uid,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        startX: item.x,
                        startY: item.y,
                      };
                    }}
                    onPointerMove={(e) => {
                      const drag = dragRef.current;
                      const stage = stageRef.current;
                      if (!drag || drag.uid !== item.uid || !stage) return;
                      const rect = stage.getBoundingClientRect();
                      if (!rect.width || !rect.height) return;
                      const dx = ((e.clientX - drag.startClientX) / rect.width) * 100;
                      const dy = ((e.clientY - drag.startClientY) / rect.height) * 100;
                      const nextX = Math.max(5, Math.min(95, drag.startX + dx));
                      const nextY = Math.max(18, Math.min(98, drag.startY + dy));
                      setStageItems((prev) =>
                        prev.map((it) => (it.uid === item.uid ? { ...it, x: nextX, y: nextY } : it)),
                      );
                    }}
                    onPointerUp={() => {
                      if (dragRef.current?.uid === item.uid) dragRef.current = null;
                    }}
                    onPointerCancel={() => {
                      if (dragRef.current?.uid === item.uid) dragRef.current = null;
                    }}
                    style={{
                      left: `${item.x}%`,
                      top: `${item.y}%`,
                      width: `${widthPct}%`,
                      height: "auto",
                      zIndex: effectiveZIndex,
                      transform: "translate(-50%, -100%)",
                    }}
                    className={`absolute touch-none select-none bg-transparent cursor-grab active:cursor-grabbing ${
                      isSelected ? "outline-2 outline-dashed outline-primary outline-offset-2" : ""
                    }`}
                  >
                    <StagePieceVisual item={item} piece={piece} theme={activeTheme} palette={activePalette} />
                  </div>
                );
              })}
            </div>

            {/* Aviso discreto quando há peças no palco fora da paleta filtrada */}
            {offPaletteStageItems.length > 0 && (
              <div
                role="status"
                className="mt-3 w-full min-w-0 overflow-hidden rounded-md border border-amber-300/80 bg-amber-50/90 p-3 text-xs text-foreground"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <p className="min-w-0 break-words leading-relaxed">
                    {offPaletteStageItems.length === 1
                      ? "1 peça no palco está fora da paleta selecionada"
                      : `${offPaletteStageItems.length} peças no palco estão fora da paleta selecionada`}{" "}
                    (
                    {Array.from(new Set(offPaletteStageItems.map((e) => e.piece.name)))
                      .slice(0, 3)
                      .join(", ")}
                    {new Set(offPaletteStageItems.map((e) => e.piece.name)).size > 3 ? "…" : ""}).
                  </p>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedColors([])}
                    className="min-h-11 w-full whitespace-normal bg-surface px-3 py-2 text-xs font-medium sm:w-auto sm:text-sm"
                  >
                    Ver todas as cores
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={removeOffPaletteItems}
                    className="min-h-11 w-full whitespace-normal px-3 py-2 text-xs font-medium sm:w-auto sm:text-sm"
                  >
                    Remover do palco
                  </Button>
                </div>
              </div>
            )}

            {/* Controles da peça selecionada */}
            {selectedItem && selectedPiece && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primary">{selectedPiece.name}</span>
                  {isItemOutsidePalette(selectedItem, selectedPiece) && (
                    <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.65rem] font-medium text-amber-900">
                      Fora da paleta filtrada
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    className="h-8 px-2"
                    title="Trazer para frente (dentro da mesma camada)"
                    onClick={bringForwardInBand}
                  >
                    <ArrowUp className="size-3.5" /> Frente
                  </Button>
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    className="h-8 px-2"
                    title="Enviar para trás (dentro da mesma camada)"
                    onClick={sendBackwardInBand}
                  >
                    <ArrowDown className="size-3.5" /> Trás
                  </Button>
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    className="h-8 px-2"
                    aria-label="Diminuir tamanho"
                    onClick={() =>
                      updateSelected((it) => ({ ...it, scale: Math.max(0.6, Number((it.scale - 0.1).toFixed(2))) }))
                    }
                  >
                    <Minus className="size-3.5" />
                  </Button>
                  <span className="px-1 font-medium tabular-nums text-muted-foreground">
                    {Math.fround(selectedItem.scale * 100)}%
                  </span>
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    className="h-8 px-2"
                    aria-label="Aumentar tamanho"
                    onClick={() =>
                      updateSelected((it) => ({ ...it, scale: Math.min(1.5, Number((it.scale + 0.1).toFixed(2))) }))
                    }
                  >
                    <Plus className="size-3.5" />
                  </Button>

                  {isPanel(selectedPiece.piece_shape) && activeTheme?.panel_image_url && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-2.5"
                      onClick={() => updateSelected((it) => ({ ...it, useThemePrint: !it.useThemePrint }))}
                    >
                      {selectedItem.useThemePrint ? (
                        <>
                          <Palette className="size-3.5" /> Cor lisa
                        </>
                      ) : (
                        <>
                          <ImageIcon className="size-3.5" /> Estampa
                        </>
                      )}
                    </Button>
                  )}

                  {(isCylinder(selectedPiece.piece_shape) ||
                    selectedPiece.piece_shape === "tapete" ||
                    (isPanel(selectedPiece.piece_shape) &&
                      (!selectedItem.useThemePrint || !activeTheme?.panel_image_url))) && (
                    <div className="flex items-center gap-1 rounded-md border border-border px-1.5 py-1">
                      {activePalette.slice(0, 3).map((hex, idx) => (
                        <button
                          key={`${hex}-${idx}`}
                          type="button"
                          aria-label={`Cor ${idx + 1}`}
                          onClick={() => updateSelected((it) => ({ ...it, colorIndex: idx }))}
                          className={`size-5 cursor-pointer rounded-full border ${
                            selectedItem.colorIndex === idx ? "ring-2 ring-primary ring-offset-1" : "border-black/20"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  )}

                  <Button type="button" variant="soft" size="sm" className="h-8 px-2" onClick={duplicateSelected}>
                    <Copy className="size-3.5" /> +1
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-destructive hover:text-destructive"
                    aria-label="Remover peça selecionada"
                    onClick={removeSelected}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* COLUNA DIREITA — PAINEL PASSO A PASSO */}
          <div className="flex min-w-0 max-w-full flex-col rounded-md border border-border bg-surface shadow-xs">
            {/* Stepper horizontal clicável com fade e auto-scroll */}
            <div className="relative w-full min-w-0 border-b border-border">
              <nav
                ref={stepperScrollRef}
                aria-label="Etapas da montagem"
                className="flex w-full min-w-0 gap-1.5 overflow-x-auto p-2.5 pr-8 [scrollbar-width:none] sm:p-3 sm:pr-3"
              >
                {steps.map((step, index) => {
                  const isActive = step.id === activeStepId;
                  const count = step.id === "revisar" ? stageItems.length : stepCounts[step.id];
                  return (
                    <button
                      key={step.id}
                      ref={(el) => {
                        stepButtonRefs.current[step.id] = el;
                      }}
                      type="button"
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => goToStep(step.id)}
                      className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:border-primary/60"
                      }`}
                    >
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-semibold ${
                          isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-accent text-primary"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="whitespace-nowrap">{step.shortLabel}</span>
                      {count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[0.65rem] font-semibold tabular-nums ${
                            isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-accent text-primary"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              {hasMoreStepsRight && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-linear-to-l from-surface via-surface/85 to-transparent pr-1"
                >
                  <ChevronRight className="size-4 text-mauve" />
                </div>
              )}
            </div>

            {/* Conteúdo da etapa com rolagem interna no desktop */}
            <div className="min-w-0 max-w-full p-3.5 sm:p-5 lg:max-h-[60vh] lg:overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="break-words font-display text-2xl text-primary">
                  {currentStepIndex + 1}. {currentStep.title}
                </h2>
                {activeStepId !== "revisar" && (
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">
                    {filteredStepPieces.length} {filteredStepPieces.length === 1 ? "opção" : "opções"}
                  </span>
                )}
              </div>

              {activeStepId !== "revisar" ? (
                <>
                  {/* Seletor compacto de Tema / Paleta na Etapa 1 */}
                  {activeStepId === "paineis" && (
                    <div className="mt-4">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-mauve">
                        Tema e paleta de cores
                      </p>

                      {selectedColors.length > 0 && matchingThemes.length === 0 && activeThemes.length > 0 && (
                        <p className="mt-2 rounded-md border border-border bg-accent/40 px-3 py-2 text-xs text-muted-foreground">
                          Nenhum tema pronto nessa paleta — você pode usar “Apenas cores” ou escolher um tema abaixo.
                        </p>
                      )}

                      <div className="mt-2 flex gap-2 overflow-x-auto pb-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedThemeId(COLORS_ONLY_ID)}
                          className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-left transition-all ${
                            selectedThemeId === COLORS_ONLY_ID
                              ? "border-primary ring-1 ring-primary"
                              : "border-border hover:border-mauve"
                          }`}
                        >
                          <span className="flex size-8 items-center justify-center rounded-sm bg-accent text-primary">
                            <Palette className="size-4" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-foreground">Apenas cores</p>
                            <p className="text-[0.65rem] text-muted-foreground">Sem estampa</p>
                          </div>
                        </button>

                        {matchingThemes.map((theme) => {
                          const isSelected = selectedThemeId === theme.id;
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              onClick={() => setSelectedThemeId(theme.id)}
                              className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-left transition-all ${
                                isSelected ? "border-primary ring-1 ring-primary" : "border-border hover:border-mauve"
                              }`}
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-accent/40">
                                {theme.panel_image_url ? (
                                  <img src={theme.panel_image_url} alt="" className="size-full object-cover" />
                                ) : (
                                  <Sparkles className="size-4 text-mauve" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="max-w-30 truncate text-xs font-semibold text-foreground">
                                    {theme.name}
                                  </p>
                                  {selectedColors.length > 0 && (
                                    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[0.6rem] font-semibold text-primary">
                                      Na paleta
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1">
                                  {theme.palette_colors.slice(0, 3).map((hex, i) => (
                                    <span
                                      key={`${hex}-${i}`}
                                      className="size-2.5 rounded-full border border-black/15"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                  {theme.theme_price > 0 && (
                                    <span className="ml-0.5 text-[0.65rem] font-medium text-primary">
                                      +{formatPrice(theme.theme_price)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {selectedColors.length > 0 && otherThemes.length > 0 && (
                        <div className="mt-2.5">
                          <p className="text-[0.65rem] font-medium text-muted-foreground">
                            Outros temas fora desta paleta
                          </p>
                          <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1.5">
                            {otherThemes.map((theme) => {
                              const isSelected = selectedThemeId === theme.id;
                              return (
                                <button
                                  key={theme.id}
                                  type="button"
                                  onClick={() => setSelectedThemeId(theme.id)}
                                  className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-left transition-all ${
                                    isSelected
                                      ? "border-primary opacity-100 ring-1 ring-primary"
                                      : "border-border opacity-60 hover:border-mauve hover:opacity-100"
                                  }`}
                                >
                                  <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-accent/40">
                                    {theme.panel_image_url ? (
                                      <img src={theme.panel_image_url} alt="" className="size-full object-cover" />
                                    ) : (
                                      <Sparkles className="size-4 text-mauve" />
                                    )}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="max-w-32 truncate text-xs font-semibold text-foreground">
                                      {theme.name}
                                    </p>
                                    <div className="mt-0.5 flex items-center gap-1">
                                      {theme.palette_colors.slice(0, 3).map((hex, i) => (
                                        <span
                                          key={`${hex}-${i}`}
                                          className="size-2.5 rounded-full border border-black/15"
                                          style={{ backgroundColor: hex }}
                                        />
                                      ))}
                                      {theme.theme_price > 0 && (
                                        <span className="ml-0.5 text-[0.65rem] font-medium text-primary">
                                          +{formatPrice(theme.theme_price)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Busca rápida dentro da etapa */}
                  <div className="relative mt-4">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por nome, cor ou tema…"
                      aria-label={`Buscar peças em ${currentStep.title}`}
                      className="h-10 bg-background pl-9 pr-8 text-sm"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        aria-label="Limpar busca"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-muted-foreground hover:text-primary"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Aviso discreto quando só há itens neutros na etapa para a cor filtrada */}
                  {stepFilterResult.showingNeutralOnly && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-accent/45 px-3 py-2 text-xs text-foreground">
                      <span>
                        Nenhuma peça específica nessa cor aqui — mostrando itens neutros que combinam com tudo.
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedColors([])}
                        className="shrink-0 cursor-pointer font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        Ver todas
                      </button>
                    </div>
                  )}

                  {/* Grade compacta de 2 colunas das peças da etapa */}
                  {filteredStepPieces.length === 0 ? (
                    <div className="mt-6 flex flex-col items-center gap-3 rounded-md border border-dashed border-border px-4 py-8 text-center">
                      <p className="text-xs text-muted-foreground">
                        {searchQuery
                          ? `Nenhuma peça encontrada para “${searchQuery}” nesta etapa.`
                          : selectedColors.length > 0
                            ? "Nenhuma peça nessa cor aqui."
                            : "Nenhuma peça cadastrada nesta etapa. Você pode pular para a próxima."}
                      </p>
                      {selectedColors.length > 0 && (
                        <div className="flex flex-wrap justify-center gap-2">
                          <Button type="button" size="sm" className="min-h-11" onClick={() => setSelectedColors([])}>
                            Ver todas as cores
                          </Button>
                          {nextStep && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-11"
                              onClick={() => goToStep(nextStep.id)}
                            >
                              Ir para {nextStep.shortLabel} <ArrowRight className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <ul className="mt-4 grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-3">
                      {filteredStepPieces.map((piece) => {
                        const qty = pieceCounts.get(piece.id) ?? 0;
                        return (
                          <li
                            key={piece.id}
                            className={`relative flex min-w-0 flex-col justify-between overflow-hidden rounded-md border p-2.5 transition-colors ${
                              qty > 0 ? "border-primary/70 bg-accent/25" : "border-border bg-background/60"
                            }`}
                          >
                            {qty > 0 && (
                              <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-[0.68rem] font-semibold text-primary-foreground">
                                {qty}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-sm bg-surface p-2">
                                {piece.image_url ? (
                                  <img
                                    src={piece.image_url}
                                    alt={piece.name}
                                    loading="lazy"
                                    className="size-full object-contain"
                                  />
                                ) : (
                                  <ShapePreviewIcon shape={piece.piece_shape} />
                                )}
                              </div>
                              <p className="mt-2 line-clamp-2 break-words text-xs font-semibold leading-snug text-foreground">
                                {piece.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                <p className="text-xs font-medium text-primary">
                                  {formatPrice(piece.unit_price)}
                                </p>
                                {isPieceEffectivelyNeutral(piece) && (
                                  <span className="max-w-full truncate rounded-full bg-accent px-1.5 py-0.5 text-[0.6rem] font-medium text-primary">
                                    Combina com tudo
                                  </span>
                                )}
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="soft"
                              size="sm"
                              aria-label={`Adicionar ${piece.name} ao palco`}
                              onClick={() => addPiece(piece)}
                              className="mt-2.5 min-h-11 w-full text-xs md:min-h-10"
                            >
                              <Plus className="size-3.5 shrink-0" /> Adicionar
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              ) : (
                /* ETAPA 5 — REVISAR E ORÇAR */
                <div className="mt-4 space-y-5">
                  <div className="rounded-md border border-border bg-background/70 p-3.5 text-sm">
                    <p className="text-xs text-muted-foreground">Tema selecionado</p>
                    <div className="mt-0.5 flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-foreground">
                        {activeTheme ? activeTheme.name : "Apenas cores (sem estampa)"}
                      </p>
                      {themePrice > 0 && (
                        <span className="text-xs font-medium text-primary">+{formatPrice(themePrice)}</span>
                      )}
                    </div>
                  </div>

                  {groupedSummary.length === 0 ? (
                    <div className="rounded-md border border-dashed border-border px-4 py-8 text-center">
                      <p className="text-sm text-muted-foreground">
                        Nenhuma peça adicionada ao palco ainda.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => goToStep("paineis")}
                      >
                        Começar pelos Painéis
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border bg-background/50">
                      {groupedSummary.map(({ piece, quantity }) => (
                        <li key={piece.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-sm">
                          <div className="min-w-0">
                            <p className="line-clamp-2 font-medium leading-snug text-foreground">{piece.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {formatPrice(piece.unit_price)} un. ·{" "}
                              <strong className="font-semibold text-primary">
                                {formatPrice(piece.unit_price * quantity)}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="soft"
                              size="icon"
                              className="size-8"
                              aria-label={`Remover uma unidade de ${piece.name}`}
                              onClick={() => removeOnePiece(piece.id)}
                            >
                              <Minus className="size-3.5" />
                            </Button>
                            <span className="w-6 text-center text-xs font-semibold tabular-nums">{quantity}</span>
                            <Button
                              type="button"
                              variant="soft"
                              size="icon"
                              className="size-8"
                              aria-label={`Adicionar mais uma unidade de ${piece.name}`}
                              onClick={() => addPiece(piece)}
                            >
                              <Plus className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground hover:text-destructive"
                              aria-label={`Remover todas as unidades de ${piece.name}`}
                              onClick={() => removeAllOfPiece(piece.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div>
                    <label htmlFor="custom-kit-date" className="text-xs font-semibold text-foreground">
                      Data do evento {!noDate && <span className="text-destructive">*</span>}
                    </label>
                    <Input
                      id="custom-kit-date"
                      type="date"
                      min={todayIso()}
                      disabled={noDate}
                      value={noDate ? "" : date}
                      aria-invalid={dateError}
                      aria-describedby={dateError ? "custom-kit-date-error" : undefined}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setDateError(false);
                      }}
                      className="mt-1.5 h-11 bg-background disabled:opacity-50"
                    />
                    <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={noDate}
                        onChange={(e) => {
                          setNoDate(e.target.checked);
                          if (e.target.checked) setDateError(false);
                        }}
                        className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                      />
                      Ainda não tenho data definida
                    </label>
                    {dateError && (
                      <p id="custom-kit-date-error" role="alert" className="mt-1 text-xs text-destructive">
                        Informe a data do evento ou marque “Ainda não tenho data definida”.
                      </p>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between border-t border-border pt-4">
                    <span className="text-sm font-medium text-muted-foreground">Total estimado</span>
                    <span className="font-display text-3xl font-semibold text-primary">{formatPrice(grandTotal)}</span>
                  </div>

                  <Button
                    type="button"
                    variant="whatsapp"
                    size="xl"
                    disabled={sending || groupedSummary.length === 0}
                    onClick={() => void handleSendWhatsApp()}
                    className="min-h-12 w-full whitespace-normal"
                  >
                    {sending ? (
                      <>
                        <Loader2 className="animate-spin" /> Preparando imagem e WhatsApp…
                      </>
                    ) : (
                      <>
                        <WhatsAppIcon /> Enviar montagem no WhatsApp
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Rodapé fixo do painel (Desktop) */}
            <div className="hidden items-center justify-between gap-3 border-t border-border bg-background/60 px-5 py-3.5 lg:flex">
              <div>
                <p className="text-[0.68rem] uppercase tracking-[0.14em] text-muted-foreground">Total estimado</p>
                <p className="font-display text-2xl font-semibold text-primary">{formatPrice(grandTotal)}</p>
              </div>
              <div className="flex items-center gap-2">
                {prevStep && (
                  <Button type="button" variant="outline" size="sm" onClick={() => goToStep(prevStep.id)}>
                    <ArrowLeft className="size-3.5" /> Anterior
                  </Button>
                )}
                {nextStep && (
                  <Button type="button" size="sm" onClick={() => goToStep(nextStep.id)}>
                    {nextStep.id === "revisar" ? "Revisar e Orçar" : `Próximo: ${nextStep.shortLabel}`}{" "}
                    <ArrowRight className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Barra inferior fixa no Mobile */}
      <div className="fixed inset-x-0 bottom-0 z-30 w-full max-w-full border-t border-border bg-surface/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
          <div className="min-w-0 shrink">
            <p className="truncate text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
              Total ({stageItems.length} {stageItems.length === 1 ? "peça" : "peças"})
            </p>
            <p className="truncate font-display text-xl font-semibold tabular-nums text-primary">
              {formatPrice(grandTotal)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {prevStep && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Voltar para ${prevStep.shortLabel}`}
                className="min-h-11 shrink-0 whitespace-nowrap px-3"
                onClick={() => goToStep(prevStep.id)}
              >
                <ArrowLeft className="size-4 shrink-0" />
                <span className="hidden sm:inline">Anterior</span>
              </Button>
            )}
            {nextStep ? (
              <Button
                type="button"
                size="sm"
                className="min-h-11 shrink-0 whitespace-nowrap px-3.5"
                onClick={() => goToStep(nextStep.id)}
              >
                {nextStep.id === "revisar" ? (
                  <>
                    <span className="sm:hidden">Revisar</span>
                    <span className="hidden sm:inline">Revisar e Orçar</span>
                  </>
                ) : (
                  "Próximo"
                )}{" "}
                <ArrowRight className="size-4 shrink-0" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="whatsapp"
                size="sm"
                disabled={sending || groupedSummary.length === 0}
                onClick={() => void handleSendWhatsApp()}
                className="min-h-11 shrink-0 whitespace-nowrap px-3.5"
              >
                {sending ? <Loader2 className="size-4 animate-spin" /> : <WhatsAppIcon className="size-4" />}
                Enviar
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
