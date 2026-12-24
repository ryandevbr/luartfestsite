import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Check, CheckSquare, ImagePlus, Loader2, Package, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { ConfirmDelete, saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PIECE_CATEGORIES } from "@/config/store.config";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import {
  getColorSwatchStyle,
  getPieceColorMeta,
  inferColorsFromName,
  isPieceEffectivelyNeutral,
  PIECE_COLORS,
} from "@/lib/pieceColors";
import { piecesQuery, productsQuery } from "@/lib/queries";
import { removeSolidBackground } from "@/lib/removeBackground";
import { formatPrice } from "@/lib/whatsapp";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  createPiece,
  deletePiece,
  deleteRentalPiecesBulk,
  removeImage,
  updatePiece,
  uploadImage,
} from "@/services/supabaseService";
import type { PieceShape, RentalPiece, RentalPieceInput } from "@/types/catalog";

const SHAPE_OPTIONS: { value: PieceShape; label: string; widthPct: number; layerOrder: number }[] = [
  { value: "image", label: "Imagem da peça (PNG/Foto)", widthPct: 9, layerOrder: 40 },
  { value: "painel_romano", label: "Painel Romano / Arco", widthPct: 30, layerOrder: 20 },
  { value: "painel_redondo", label: "Painel Redondo", widthPct: 34, layerOrder: 20 },
  { value: "cilindro_g", label: "Cilindro Grande (G)", widthPct: 17, layerOrder: 30 },
  { value: "cilindro_m", label: "Cilindro Médio (M)", widthPct: 14, layerOrder: 32 },
  { value: "cilindro_p", label: "Cilindro Pequeno (P)", widthPct: 11, layerOrder: 34 },
  { value: "tapete", label: "Tapete", widthPct: 50, layerOrder: 10 },
];

const WIDTH_PRESETS = [
  { label: "Bandeja / Boleira (9%)", value: 9 },
  { label: "Cilindro P (11%)", value: 11 },
  { label: "Cilindro M / Escada (14%)", value: 14 },
  { label: "Cilindro G / Cubo (17%)", value: 17 },
  { label: "Painel / Arco (30%)", value: 30 },
  { label: "Tapete (50%)", value: 50 },
] as const;

const LAYER_OPTIONS = [
  { value: "10", label: "1. Chão (Tapetes)" },
  { value: "20", label: "2. Fundo (Painéis e Arcos)" },
  { value: "30", label: "3. Mesas (Cilindros, Cubos e Escadinhas)" },
  { value: "40", label: "4. Sobre a mesa (Boleiras, Doceiras, Bandejas e Vasos)" },
] as const;

const CHECKERBOARD_STYLE = {
  backgroundColor: "#ffffff",
  backgroundImage:
    "linear-gradient(45deg, #e7dfe1 25%, transparent 25%), linear-gradient(-45deg, #e7dfe1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e7dfe1 75%), linear-gradient(-45deg, transparent 75%, #e7dfe1 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
} as const;

function normalizeLayerValue(order: number | undefined | null): string {
  const n = Number(order);
  if (!Number.isFinite(n) || n <= 0) return "40";
  if (n <= 15) return "10";
  if (n <= 25) return "20";
  if (n <= 35) return "30";
  return "40";
}

function suggestLayerOrder(name: string, category: string, shape: PieceShape): string {
  if (shape === "tapete") return "10";
  if (shape === "painel_romano" || shape === "painel_redondo") return "20";
  if (shape === "cilindro_g" || shape === "cilindro_m" || shape === "cilindro_p") return "30";

  const text = `${category} ${name}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/\btapete/.test(text)) return "10";
  if (/\b(painel|paineis|arco|romano|fundo|cortina|muro)/.test(text)) return "20";
  if (/\b(cilindro|mesa|cubo|escada|escadinha|aparador|trio)/.test(text)) return "30";
  return "40";
}

interface FormState {
  id: string | null;
  name: string;
  category: string;
  image_url: string | null;
  notes: string;
  unit_price: string;
  builder_enabled: boolean;
  piece_shape: PieceShape;
  default_width_pct: number;
  layer_order: string;
  layerTouched: boolean;
  colors: string[];
  is_neutral: boolean;
  colorsTouched: boolean;
  neutralTouched: boolean;
  originalImage: string | null;
}

const empty: FormState = {
  id: null,
  name: "",
  category: PIECE_CATEGORIES[0],
  image_url: null,
  notes: "",
  unit_price: "0",
  builder_enabled: true,
  piece_shape: "image",
  default_width_pct: 9,
  layer_order: "20",
  layerTouched: false,
  colors: [],
  is_neutral: false,
  colorsTouched: false,
  neutralTouched: false,
  originalImage: null,
};

const parseMoney = (value: string): number => {
  const cleaned = value.trim();
  if (!cleaned) return 0;
  return /,/.test(cleaned)
    ? Number(cleaned.replace(/\./g, "").replace(",", "."))
    : Number(cleaned);
};

export function AdminPieces() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: pieces = [], isLoading } = useQuery(piecesQuery);
  const [form, setForm] = useState<FormState | null>(null);
  const [toDelete, setToDelete] = useState<RentalPiece | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const pieceIds = useMemo(() => pieces.map((p) => p.id), [pieces]);
  const selection = useBulkSelection(pieceIds);

  // Estado do recorte instantâneo em memória (sobe para o Storage apenas ao salvar)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [tolerance, setTolerance] = useState(28);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processingCutout, setProcessingCutout] = useState(false);

  const resetCutoutState = () => {
    setSourceFile(null);
    setProcessedFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setTolerance(28);
    setProcessingCutout(false);
  };

  // Reprocessa o preview instantaneamente com debounce de 120ms ao mudar sensibilidade ou checkbox
  useEffect(() => {
    if (!sourceFile) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setProcessingCutout(true);
      const run = async () => {
        try {
          const outFile = autoRemoveBg
            ? await removeSolidBackground(sourceFile, tolerance, sourceFile.name)
            : sourceFile;
          if (cancelled) return;
          const nextUrl = URL.createObjectURL(outFile);
          setProcessedFile(outFile);
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
        } catch (error) {
          if (cancelled) return;
          const message = error instanceof Error ? error.message : "Erro ao processar a imagem.";
          toast.error("Não foi possível recortar o fundo.", { description: message });
        } finally {
          if (!cancelled) setProcessingCutout(false);
        }
      };
      void run();
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceFile, autoRemoveBg, tolerance]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: piecesQuery.queryKey }),
      qc.invalidateQueries({ queryKey: productsQuery.queryKey }),
    ]);
    await router.invalidate();
  };

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      let finalImageUrl = f.image_url;
      if (processedFile) {
        finalImageUrl = await uploadImage(processedFile, "pecas");
      }

      const unitPrice = parseMoney(f.unit_price);
      const widthPct = Math.min(60, Math.max(5, Math.fround(f.default_width_pct || 9)));
      const layerOrder = Math.min(100, Math.max(1, Number.parseInt(f.layer_order, 10) || 40));
      const input: RentalPieceInput = {
        name: f.name.trim(),
        category: f.category,
        image_url: finalImageUrl,
        notes: f.notes.trim() || null,
        unit_price: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
        builder_enabled: f.builder_enabled,
        piece_shape: f.piece_shape,
        default_width_pct: widthPct,
        layer_order: layerOrder,
        colors: f.colors,
        is_neutral: f.is_neutral,
      };
      if (f.id) await updatePiece(f.id, input);
      else await createPiece(input);
      if (f.originalImage && f.originalImage !== finalImageUrl) {
        await removeImage(f.originalImage);
      }
    },
    onSuccess: async () => {
      await refresh();
      resetCutoutState();
      setForm(null);
      toast.success("Peça salva.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: async (piece: RentalPiece) => {
      await deletePiece(piece.id);
      await removeImage(piece.image_url);
      return piece.id;
    },
    onSuccess: async (deletedId) => {
      selection.removeId(deletedId);
      await refresh();
      toast.success("Peça excluída.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const removeBulk = useMutation({
    mutationFn: async (ids: string[]) => {
      const selectedPieces = pieces.filter((p) => ids.includes(p.id));
      const imageUrls = selectedPieces.map((p) => p.image_url);
      await deleteRentalPiecesBulk(ids, imageUrls);
      return ids.length;
    },
    onSuccess: async (count) => {
      selection.clear();
      await refresh();
      toast.success(count === 1 ? "1 peça excluída." : `${count} peças excluídas.`);
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Formato não suportado.", { description: "Envie fotos em JPG, PNG ou WebP." });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Arquivo muito grande.", { description: "A foto precisa ter no máximo 30 MB." });
      return;
    }
    setSourceFile(file);
  };

  const handleCutoutExistingImage = async () => {
    if (!form?.image_url || processingCutout) return;
    setProcessingCutout(true);
    try {
      const response = await fetch(form.image_url);
      if (!response.ok) {
        throw new Error(`Não foi possível baixar a foto atual (HTTP ${response.status}).`);
      }
      const blob = await response.blob();
      const loadedFile = new File([blob], `${form.name || "peca"}.png`, {
        type: blob.type || "image/png",
      });
      setAutoRemoveBg(true);
      setSourceFile(loadedFile);
    } catch (error) {
      setProcessingCutout(false);
      const message = error instanceof Error ? error.message : "Erro ao carregar a foto atual.";
      toast.error("Não foi possível carregar a foto para recorte.", { description: message });
    }
  };

  const closeForm = () => {
    if (save.isPending) return;
    resetCutoutState();
    setForm(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) {
      toast.error("Informe o nome da peça.");
      return;
    }
    const price = parseMoney(form.unit_price);
    if (!Number.isFinite(price) || price < 0) {
      toast.error("Informe um valor unitário válido (ou 0).");
      return;
    }
    save.mutate(form);
  };

  const activePreviewSrc = previewUrl ?? form?.image_url ?? null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-3xl">Acervo de peças</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Peças avulsas usadas nos kits prontos e no Montador Pegue e Monte.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pieces.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={selection.toggleAll}>
              <CheckSquare className="size-4" />
              {selection.isAllSelected ? "Desmarcar todos" : "Selecionar todos"}
            </Button>
          )}
          <Button
            onClick={() => {
              resetCutoutState();
              setAutoRemoveBg(true);
              setForm(empty);
            }}
          >
            <Plus /> Nova peça
          </Button>
        </div>
      </div>

      <BulkActionBar
        selectedCount={selection.selectedCount}
        isAllSelected={selection.isAllSelected}
        deleting={removeBulk.isPending}
        onToggleAll={selection.toggleAll}
        onClear={selection.clear}
        onDelete={() => setConfirmBulkDelete(true)}
      />

      {isLoading ? (
        <p className="mt-8 text-sm text-muted-foreground">Carregando…</p>
      ) : pieces.length === 0 ? (
        <p className="mt-8 rounded-md border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhuma peça cadastrada. Comece pelo botão “Nova peça”.
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {pieces.map((piece) => {
            const selected = selection.isSelected(piece.id);
            return (
              <li
                key={piece.id}
                className={`grid grid-cols-[auto_4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-3 transition-colors ${
                  selected ? "border-primary bg-accent/45 ring-1 ring-primary/30" : "border-border bg-surface"
                }`}
              >
                <label
                  className="flex cursor-pointer items-center justify-center p-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => selection.toggle(piece.id)}
                    aria-label={`Selecionar ${piece.name}`}
                    className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                  />
                </label>
                <div className="flex size-16 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface">
                  {piece.image_url ? <img src={piece.image_url} alt="" loading="lazy" className="size-full object-contain" /> : <Package className="size-6 text-mauve" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{piece.name}</p>
                  <p className="text-xs text-mauve">{piece.category}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-primary">{formatPrice(piece.unit_price)}</span>
                    {piece.builder_enabled && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-medium text-primary">
                        No montador · {piece.default_width_pct}%
                      </span>
                    )}
                    {piece.is_neutral ? (
                      <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                        Combina com tudo
                      </span>
                    ) : isPieceEffectivelyNeutral(piece) ? (
                      <span
                        title="Sem cor marcada: tratado automaticamente como neutro no montador"
                        className="rounded-full border border-dashed border-border bg-background px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground"
                      >
                        Neutro automático
                      </span>
                    ) : null}
                  </div>
                  {piece.colors.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1" aria-label="Cores da peça">
                      {piece.colors.map((colorId) => {
                        const meta = getPieceColorMeta(colorId);
                        if (!meta) return null;
                        return (
                          <span
                            key={colorId}
                            title={meta.label}
                            className={`size-3.5 rounded-full ${meta.ringClass ?? "border border-black/15"}`}
                            style={getColorSwatchStyle(meta)}
                          />
                        );
                      })}
                    </div>
                  )}
                  {piece.notes && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{piece.notes}</p>}
                </div>
                <div className="flex flex-col gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar ${piece.name}`}
                    onClick={() => {
                      resetCutoutState();
                      setAutoRemoveBg(true);
                      setForm({
                        id: piece.id,
                        name: piece.name,
                        category: piece.category,
                        image_url: piece.image_url ?? null,
                        notes: piece.notes ?? "",
                        unit_price: String(piece.unit_price ?? 0),
                        builder_enabled: piece.builder_enabled ?? true,
                        piece_shape: piece.piece_shape ?? "image",
                        default_width_pct: Math.min(60, Math.max(5, piece.default_width_pct ?? 9)),
                        layer_order: normalizeLayerValue(piece.layer_order),
                        layerTouched: true,
                        colors: piece.colors ?? [],
                        is_neutral: Boolean(piece.is_neutral),
                        colorsTouched: true,
                        neutralTouched: true,
                        originalImage: piece.image_url ?? null,
                      });
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${piece.name}`} onClick={() => setToDelete(piece)}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form && (
        <Dialog open onOpenChange={(o) => !o && closeForm()}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">{form.id ? "Editar peça" : "Nova peça"}</DialogTitle>
              <DialogDescription>A foto, o valor unitário e a proporção são usados nos kits e no montador.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-4">
                <div
                  className="relative flex size-26 items-center justify-center overflow-hidden rounded-sm border border-border p-1.5"
                  style={CHECKERBOARD_STYLE}
                >
                  {activePreviewSrc ? (
                    <img src={activePreviewSrc} alt="Pré-visualização da peça" className="size-full object-contain" />
                  ) : (
                    <Package className="size-7 text-mauve" />
                  )}
                  {processingCutout && (
                    <span className="absolute inset-0 flex items-center justify-center bg-surface/60">
                      <Loader2 className="size-5 animate-spin text-primary" />
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={autoRemoveBg}
                      onChange={(e) => setAutoRemoveBg(e.target.checked)}
                      className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                    />
                    Remover fundo claro/liso automaticamente
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED_IMAGE_TYPES.join(",")}
                    className="sr-only"
                    aria-label={activePreviewSrc ? "Trocar foto" : "Enviar foto"}
                    onChange={(e) => {
                      handleSelectFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={save.isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-mauve/60 bg-background px-3 py-3.5 text-center text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
                  >
                    <ImagePlus className="size-5" />
                    {activePreviewSrc ? "Trocar foto" : "Selecionar foto da peça"}
                  </button>

                  {sourceFile && autoRemoveBg && (
                    <div className="rounded-md border border-border bg-background/70 p-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <Label htmlFor="cutout-tolerance" className="text-xs">
                          Sensibilidade do recorte
                        </Label>
                        <span className="font-mono text-[0.7rem] font-semibold text-primary">{tolerance}</span>
                      </div>
                      <input
                        id="cutout-tolerance"
                        type="range"
                        min={5}
                        max={75}
                        step={1}
                        value={tolerance}
                        onChange={(e) => setTolerance(Number(e.target.value))}
                        className="mt-1.5 w-full cursor-pointer accent-primary"
                      />
                      <div className="mt-0.5 flex justify-between text-[0.65rem] text-muted-foreground">
                        <span>Suave (peça branca)</span>
                        <span>Forte (fundo c/ sombra)</span>
                      </div>
                    </div>
                  )}

                  {activePreviewSrc && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!sourceFile && form.image_url && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={processingCutout || save.isPending}
                          onClick={() => void handleCutoutExistingImage()}
                          className="h-8 text-xs"
                        >
                          {processingCutout ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" /> Recortando…
                            </>
                          ) : (
                            <>
                              <Sparkles className="size-3.5" /> Remover fundo
                            </>
                          )}
                        </Button>
                      )}
                      <button
                        type="button"
                        disabled={save.isPending}
                        className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:underline disabled:opacity-50"
                        onClick={() => {
                          resetCutoutState();
                          setForm({ ...form, image_url: null });
                        }}
                      >
                        Remover foto
                      </button>
                    </div>
                  )}

                  <p className="text-[0.7rem] leading-snug text-muted-foreground">
                    Funciona instantaneamente para fundos brancos ou lisos. Para fotos em ambiente com muitos objetos
                    atrás, desmarque a opção ou envie um PNG já recortado.
                  </p>
                </div>
              </div>

              <div>
                <Label htmlFor="piece-name">Nome</Label>
                <Input
                  id="piece-name"
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const inferred = !form.id ? inferColorsFromName(name) : null;
                    setForm({
                      ...form,
                      name,
                      layer_order: form.layerTouched
                        ? form.layer_order
                        : suggestLayerOrder(name, form.category, form.piece_shape),
                      colors: !form.id && !form.colorsTouched && inferred ? inferred.colors : form.colors,
                      is_neutral: !form.id && !form.neutralTouched && inferred ? inferred.isNeutral : form.is_neutral,
                    });
                  }}
                  className="mt-1.5"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="piece-category">Categoria</Label>
                  <Select
                    value={form.category}
                    onValueChange={(category) =>
                      setForm({
                        ...form,
                        category,
                        layer_order: form.layerTouched
                          ? form.layer_order
                          : suggestLayerOrder(form.name, category, form.piece_shape),
                      })
                    }
                  >
                    <SelectTrigger id="piece-category" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PIECE_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="piece-price">Valor unitário no montador (R$)</Label>
                  <Input
                    id="piece-price"
                    inputMode="decimal"
                    placeholder="25,00"
                    value={form.unit_price}
                    onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                    className="mt-1.5"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-md border border-border bg-background/60 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="piece-builder" className="cursor-pointer">Exibir no Montador</Label>
                    <p className="text-xs text-muted-foreground">Permite que clientes adicionem esta peça na montagem interativa.</p>
                  </div>
                  <Switch
                    id="piece-builder"
                    checked={form.builder_enabled}
                    onCheckedChange={(builder_enabled) => setForm({ ...form, builder_enabled })}
                  />
                </div>

                <div>
                  <Label htmlFor="piece-shape">Formato visual no palco</Label>
                  <Select
                    value={form.piece_shape}
                    onValueChange={(value) => {
                      const shape = value as PieceShape;
                      const preset = SHAPE_OPTIONS.find((o) => o.value === shape);
                      setForm({
                        ...form,
                        piece_shape: shape,
                        default_width_pct: preset?.widthPct ?? 9,
                        layer_order: normalizeLayerValue(preset?.layerOrder ?? 40),
                      });
                    }}
                  >
                    <SelectTrigger id="piece-shape" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHAPE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tamanho proporcional no palco (visível) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="piece-width-range">Tamanho no palco (%)</Label>
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                      {form.default_width_pct}%
                    </span>
                  </div>
                  <input
                    id="piece-width-range"
                    type="range"
                    min={5}
                    max={60}
                    step={1}
                    value={form.default_width_pct}
                    onChange={(e) => setForm({ ...form, default_width_pct: Number(e.target.value) })}
                    className="w-full cursor-pointer accent-primary"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {WIDTH_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setForm({ ...form, default_width_pct: preset.value })}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-[0.7rem] font-medium transition-colors ${
                          form.default_width_pct === preset.value
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-surface text-foreground hover:border-primary/60"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="piece-layer">Posição na pilha (camada no montador)</Label>
                  <Select
                    value={form.layer_order}
                    onValueChange={(layer_order) => setForm({ ...form, layer_order, layerTouched: true })}
                  >
                    <SelectTrigger id="piece-layer" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LAYER_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-border bg-background/60 p-3.5">
                <div>
                  <Label>Cores da peça (para o filtro do montador)</Label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PIECE_COLORS.map((color) => {
                      const active = form.colors.includes(color.id);
                      return (
                        <button
                          key={color.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            const nextColors = active
                              ? form.colors.filter((c) => c !== color.id)
                              : [...form.colors, color.id];
                            setForm({ ...form, colors: nextColors, colorsTouched: true });
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-surface text-foreground hover:border-primary/60"
                          }`}
                        >
                          <span
                            className={`flex size-3.5 items-center justify-center rounded-full ${color.ringClass ?? "border border-black/15"}`}
                            style={getColorSwatchStyle(color)}
                          >
                            {active && (
                              <Check
                                className={`size-2.5 ${color.light ? "text-foreground" : "text-white"}`}
                                strokeWidth={3}
                              />
                            )}
                          </span>
                          <span>{color.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3 border-t border-border/70 pt-3">
                  <div>
                    <Label htmlFor="piece-neutral" className="cursor-pointer">
                      Combina com tudo (item neutro — sempre visível nos filtros de cor)
                    </Label>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Ideal para mesas ripadas, escadas, ampulhetas amadeiradas e cubos neutros.
                    </p>
                  </div>
                  <Switch
                    id="piece-neutral"
                    checked={form.is_neutral}
                    onCheckedChange={(is_neutral) => setForm({ ...form, is_neutral, neutralTouched: true })}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="piece-notes">Medidas e observações</Label>
                <Textarea id="piece-notes" rows={3} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1.5" />
              </div>
              <DialogFooter>
                <Button type="button" variant="soft" onClick={closeForm} disabled={save.isPending}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={save.isPending || processingCutout}>
                  {save.isPending ? "Enviando e salvando…" : "Salvar peça"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDelete
        open={Boolean(toDelete)}
        title="Excluir peça?"
        description={`“${toDelete?.name ?? ""}” sai do acervo. Os kits que já usam esta peça continuam mostrando o item.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete);
          setToDelete(null);
        }}
      />

      <ConfirmDelete
        open={confirmBulkDelete}
        title={`Excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "peça selecionada" : "peças selecionadas"}?`}
        description={`Tem certeza que deseja excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "peça selecionada" : "peças selecionadas"}? Essa ação não pode ser desfeita.`}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          setConfirmBulkDelete(false);
          if (selection.selectedCount > 0) removeBulk.mutate(selection.selectedArray);
        }}
      />
    </div>
  );
}
