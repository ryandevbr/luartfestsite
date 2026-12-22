import { useEffect, useMemo, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minus,
  Package,
  Palette,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { todayIso } from "@/components/CartSheet";
import { FilterTabs } from "@/components/home/FilterTabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildCustomKitMessage, formatPrice, whatsappUrl } from "@/lib/whatsapp";
import { uploadMontageSnapshot } from "@/services/supabaseService";
import type { PegueMonteTheme, PieceShape, RentalPiece, StoreSettings } from "@/types/catalog";

const COLORS_ONLY_ID = "__colors_only__";
const DEFAULT_PALETTE = ["#E5CFD2", "#9E7F85", "#5A323A"];

type LayoutPreset = "classic" | "asymmetric" | "compact";
type PieceRole = "rug" | "panel" | "cylinder_g" | "cylinder_m" | "cylinder_p" | "tabletop";
type LayerBand = 100 | 200 | 300 | 400;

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

function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function clampSubOrder(value: number): number {
  return Math.max(0, Math.min(90, Math.fround(value)));
}

/**
 * Hierarquia rígida de camadas no palco:
 * 100 = Chão (Tapetes)
 * 200 = Fundo (Painéis e Arcos)
 * 300 = Mesas (Cilindros, Cubos e Escadinhas)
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
  if (piece.piece_shape === "painel_romano" || piece.piece_shape === "painel_redondo") return 200;
  if (
    piece.piece_shape === "cilindro_g" ||
    piece.piece_shape === "cilindro_m" ||
    piece.piece_shape === "cilindro_p"
  ) {
    return 300;
  }

  const text = stripAccents(`${piece.category} ${piece.name}`);
  if (/\btapete/.test(text)) return 100;
  if (/\b(painel|paineis|arco|romano|fundo|cortina|muro)/.test(text)) return 200;
  if (/\b(cilindro|mesa|cubo|escada|escadinha|aparador|trio)/.test(text)) return 300;
  return 400;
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

  // Profundidade natural dentro da faixa de Mesas/Cilindros: P > M > G/Cubo
  if (band === 300) {
    const role = inferPieceRole(piece);
    const base = role === "cylinder_p" ? 55 : role === "cylinder_m" ? 35 : 15;
    return clampSubOrder(base + sameBandCount * 2);
  }

  return clampSubOrder(20 + sameBandCount * 2);
}

function isPanel(shape: PieceShape): boolean {
  return shape === "painel_romano" || shape === "painel_redondo";
}

function isCylinder(shape: PieceShape): boolean {
  return shape === "cilindro_g" || shape === "cilindro_m" || shape === "cilindro_p";
}

function inferPieceRole(piece: RentalPiece): PieceRole {
  const shape = piece.piece_shape;
  if (shape === "tapete") return "rug";
  if (isPanel(shape)) return "panel";
  if (shape === "cilindro_g") return "cylinder_g";
  if (shape === "cilindro_m") return "cylinder_m";
  if (shape === "cilindro_p") return "cylinder_p";

  const text = `${piece.name} ${piece.category}`.toLowerCase();
  if (/tapete/.test(text)) return "rug";
  if (/painel|arco/.test(text)) return "panel";
  if (/cilindro\s*p\b|cilindro\s+pequeno/.test(text)) return "cylinder_p";
  if (/cilindro\s*m\b|cilindro\s+m[eé]dio/.test(text)) return "cylinder_m";
  if (/cilindro|cubo|mesa|escad|aparador/.test(text)) return "cylinder_g";
  return "tabletop";
}

/**
 * Resolve a largura real proporcional (%) da peça no palco.
 * Se a peça ainda estiver com valor genérico legado (12, 14 ou vazio), aplica fallback inteligente.
 */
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

  // Boleiras, bandejas, vasos, displays: alinhados sobre o tampo das mesas (~54%-62%)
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
        className="relative aspect-[3/5] w-full overflow-hidden rounded-t-full ring-1 ring-black/10"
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
        className="relative aspect-[3/1] w-full overflow-hidden rounded-full ring-1 ring-black/10"
        style={{ backgroundColor: color }}
      >
        <div className="pointer-events-none absolute inset-1.5 rounded-full border border-white/35" />
      </div>
    );
  }

  // shape === "image": transparente, sem caixa branca, sombra apenas no contorno real dos pixels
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
}

export function CustomKitBuilder({ pieces, themes, settings, phone }: Props) {
  const builderPieces = useMemo(() => pieces.filter((p) => p.builder_enabled), [pieces]);
  const activeThemes = useMemo(() => themes.filter((t) => t.active), [themes]);
  const pieceMap = useMemo(() => new Map(builderPieces.map((p) => [p.id, p])), [builderPieces]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of builderPieces) set.add(p.category);
    return Array.from(set);
  }, [builderPieces]);

  const stageBg = settings.builder_bg_url?.trim() || "/builder-bg.jpg";
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    setBgFailed(false);
  }, [stageBg]);

  const [selectedThemeId, setSelectedThemeId] = useState<string>(() => activeThemes[0]?.id ?? COLORS_ONLY_ID);
  const [stageItems, setStageItems] = useState<StageItem[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("Todos");
  const [date, setDate] = useState("");
  const [noDate, setNoDate] = useState(false);
  const [dateError, setDateError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sending, setSending] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    uid: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const activeTheme = useMemo(
    () => (selectedThemeId === COLORS_ONLY_ID ? null : (activeThemes.find((t) => t.id === selectedThemeId) ?? null)),
    [activeThemes, selectedThemeId],
  );

  const activePalette = activeTheme?.palette_colors.length ? activeTheme.palette_colors : DEFAULT_PALETTE;

  const visiblePieces = useMemo(
    () => (activeCategory === "Todos" ? builderPieces : builderPieces.filter((p) => p.category === activeCategory)),
    [activeCategory, builderPieces],
  );

  const pieceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of stageItems) {
      counts.set(item.pieceId, (counts.get(item.pieceId) ?? 0) + 1);
    }
    return counts;
  }, [stageItems]);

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

  if (builderPieces.length === 0) return null;

  return (
    <section id="monte-seu-kit" className="scroll-mt-24 border-t border-border bg-background py-20 md:py-28">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow">Montador Interativo</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Monte seu Pegue e Monte</h2>
          <p className="mt-4 text-muted-foreground">
            Escolha o tema, adicione as peças do nosso acervo, arraste para montar do seu jeito e veja o valor estimado
            em tempo real.
          </p>
        </div>

        {/* Passo 1 — Escolha o Tema */}
        <div className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mauve">1. Escolha o tema</p>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedThemeId(COLORS_ONLY_ID)}
              className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-md border bg-surface px-3.5 py-2.5 text-left transition-all ${
                selectedThemeId === COLORS_ONLY_ID
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-mauve"
              }`}
            >
              <span className="flex size-11 items-center justify-center rounded-sm bg-accent text-primary">
                <Palette className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">Apenas cores</p>
                <p className="text-xs text-muted-foreground">Sem estampa</p>
              </div>
            </button>

            {activeThemes.map((theme) => {
              const isSelected = selectedThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setSelectedThemeId(theme.id)}
                  className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-md border bg-surface px-3.5 py-2.5 text-left transition-all ${
                    isSelected ? "border-primary ring-1 ring-primary" : "border-border hover:border-mauve"
                  }`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-accent/40">
                    {theme.panel_image_url ? (
                      <img src={theme.panel_image_url} alt="" className="size-full object-cover" />
                    ) : (
                      <Sparkles className="size-5 text-mauve" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{theme.name}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      {theme.palette_colors.slice(0, 3).map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          className="size-3 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      {theme.theme_price > 0 && (
                        <span className="ml-1 text-[0.68rem] font-medium text-primary">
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

        {/* Passo 2 + Passo 4 (Palco + Resumo) */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mauve">
                2. Palco de montagem (arraste as peças)
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("classic")} disabled={stageItems.length === 0}>
                  Clássico Central
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("asymmetric")} disabled={stageItems.length === 0}>
                  Assimétrico Moderno
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("compact")} disabled={stageItems.length === 0}>
                  Compacto / Mini Table
                </Button>
                {stageItems.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (!confirmClear) {
                        setConfirmClear(true);
                        return;
                      }
                      setStageItems([]);
                      setSelectedUid(null);
                      setConfirmClear(false);
                    }}
                  >
                    <Trash2 className="size-3.5" /> {confirmClear ? "Confirmar limpar?" : "Limpar palco"}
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
              className="relative isolate z-0 mt-3 aspect-4/3 w-full select-none overflow-hidden rounded-md border border-border shadow-soft"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 25%, #FFFFFF 0%, #F7F1F0 58%, #EAE1DE 78%), linear-gradient(180deg, #FBF8F7 0%, #EFE8E6 78%, #DFD4CA 78.2%, #CDBBAE 100%)",
              }}
            >
              {/* Fundo de estúdio fallback (parede clara iluminada + rodapé + piso neutro amadeirado) */}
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
                  {/* Rodapé realista */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[75.5%] h-[2.5%] border-y border-black/10 bg-[#F9F6F5] shadow-[0_2px_4px_rgba(0,0,0,0.06)]"
                  />
                  {/* Piso amadeirado suave */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]"
                    style={{
                      background:
                        "linear-gradient(180deg, #D9C9BC 0%, #CEBAA9 55%, #C3AC98 100%)",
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
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <Sparkles className="size-8 text-mauve/70" />
                  <p className="mt-3 font-display text-2xl text-primary">Seu palco está pronto</p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    <span className="hidden md:inline">Clique</span>
                    <span className="md:hidden">Toque</span> em “+ Adicionar” nas peças abaixo para montar seu Pegue e
                    Monte. Depois, arraste cada peça livremente ou use as posições pré-selecionadas.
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

            {/* Barra de controles do item selecionado */}
            {selectedItem && selectedPiece && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-primary">{selectedPiece.name}</span>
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
                    onClick={removeSelected}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Passo 4 — Resumo de Preços e WhatsApp */}
          <aside className="rounded-md border border-border bg-surface p-5 shadow-xs lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mauve">Resumo da montagem</p>
              <Layers className="size-4 text-mauve" />
            </div>

            <div className="mt-4 border-b border-border pb-3 text-sm">
              <p className="text-xs text-muted-foreground">Tema selecionado</p>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <p className="font-semibold text-foreground">
                  {activeTheme ? activeTheme.name : "Apenas cores (sem estampa)"}
                </p>
                {themePrice > 0 && <span className="text-xs font-medium text-primary">+{formatPrice(themePrice)}</span>}
              </div>
            </div>

            {groupedSummary.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma peça adicionada ainda. Escolha peças abaixo para ver o orçamento.
              </p>
            ) : (
              <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1 text-sm">
                {groupedSummary.map(({ piece, quantity }) => (
                  <li key={piece.id} className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-foreground">
                      <strong className="font-semibold text-primary">{quantity}x</strong> {piece.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {formatPrice(piece.unit_price * quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
              <span className="text-sm font-medium text-muted-foreground">Total estimado</span>
              <span className="font-display text-3xl font-semibold text-primary">{formatPrice(grandTotal)}</span>
            </div>

            <div className="mt-5">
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
              <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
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

            <Button
              type="button"
              variant="whatsapp"
              size="xl"
              disabled={sending || groupedSummary.length === 0}
              onClick={() => void handleSendWhatsApp()}
              className="mt-4 min-h-[44px] w-full whitespace-normal"
            >
              {sending ? (
                <>
                  <Loader2 className="animate-spin" /> Preparando imagem e WhatsApp…
                </>
              ) : (
                <>
                  <WhatsAppIcon /> Consultar disponibilidade no WhatsApp
                </>
              )}
            </Button>
          </aside>
        </div>

        {/* Passo 3 — Seletor de Peças */}
        <div className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mauve">
              3. Adicione peças do acervo
            </p>
            <FilterTabs
              label="Filtrar peças por categoria"
              options={["Todos", ...categories]}
              active={activeCategory}
              onChange={setActiveCategory}
            />
          </div>

          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {visiblePieces.map((piece) => {
              const qty = pieceCounts.get(piece.id) ?? 0;
              return (
                <li
                  key={piece.id}
                  className={`relative flex flex-col justify-between rounded-md border bg-surface p-3 transition-colors ${
                    qty > 0 ? "border-primary/70" : "border-border"
                  }`}
                >
                  {qty > 0 && (
                    <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                      {qty}
                    </span>
                  )}
                  <div>
                    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-sm bg-background/80 p-2">
                      {piece.image_url ? (
                        <img src={piece.image_url} alt={piece.name} loading="lazy" className="size-full object-contain" />
                      ) : (
                        <ShapePreviewIcon shape={piece.piece_shape} />
                      )}
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                      {piece.name}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-primary">{formatPrice(piece.unit_price)}</p>
                  </div>
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    aria-label={`Adicionar ${piece.name} ao palco`}
                    onClick={() => addPiece(piece)}
                    className="mt-3 min-h-[44px] w-full text-xs md:min-h-[36px]"
                  >
                    <Plus className="size-3.5" /> Adicionar
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
