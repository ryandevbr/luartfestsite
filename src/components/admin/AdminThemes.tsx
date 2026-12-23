import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { CheckSquare, Palette, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { ConfirmDelete, saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { KIT_CATEGORIES } from "@/config/store.config";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { themesQuery } from "@/lib/queries";
import { formatPrice } from "@/lib/whatsapp";
import { createTheme, deleteTheme, deleteThemesBulk, removeImage, updateTheme } from "@/services/supabaseService";
import type { PegueMonteTheme, PegueMonteThemeInput } from "@/types/catalog";

interface FormState {
  id: string | null;
  name: string;
  category: string;
  panel_image_url: string | null;
  palette_colors: [string, string, string];
  theme_price: string;
  active: boolean;
  sort_order: string;
  originalImage: string | null;
}

const DEFAULT_PALETTE: [string, string, string] = ["#E5CFD2", "#9E7F85", "#5A323A"];

const emptyForm = (nextOrder: number): FormState => ({
  id: null,
  name: "",
  category: KIT_CATEGORIES[0],
  panel_image_url: null,
  palette_colors: [...DEFAULT_PALETTE] as [string, string, string],
  theme_price: "0",
  active: true,
  sort_order: String(nextOrder),
  originalImage: null,
});

const parseMoney = (value: string): number => {
  const cleaned = value.trim();
  if (!cleaned) return 0;
  return /,/.test(cleaned)
    ? Number(cleaned.replace(/\./g, "").replace(",", "."))
    : Number(cleaned);
};

export function AdminThemes() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: themes = [], isLoading } = useQuery(themesQuery);
  const [form, setForm] = useState<FormState | null>(null);
  const [toDelete, setToDelete] = useState<PegueMonteTheme | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const themeIds = useMemo(() => themes.map((t) => t.id), [themes]);
  const selection = useBulkSelection(themeIds);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: themesQuery.queryKey });
    await router.invalidate();
  };

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const price = parseMoney(f.theme_price);
      const input: PegueMonteThemeInput = {
        name: f.name.trim(),
        category: f.category,
        panel_image_url: f.panel_image_url,
        palette_colors: f.palette_colors.map((c) => c.trim() || "#E5CFD2"),
        theme_price: Number.isFinite(price) && price >= 0 ? price : 0,
        active: f.active,
        sort_order: Number.parseInt(f.sort_order, 10) || 0,
      };
      if (f.id) await updateTheme(f.id, input);
      else await createTheme(input);
      if (f.originalImage && f.originalImage !== f.panel_image_url) {
        await removeImage(f.originalImage);
      }
    },
    onSuccess: async () => {
      await refresh();
      setForm(null);
      toast.success("Tema salvo.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: async (theme: PegueMonteTheme) => {
      await deleteTheme(theme.id);
      await removeImage(theme.panel_image_url);
      return theme.id;
    },
    onSuccess: async (deletedId) => {
      selection.removeId(deletedId);
      await refresh();
      toast.success("Tema excluído.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const removeBulk = useMutation({
    mutationFn: async (ids: string[]) => {
      const selectedThemes = themes.filter((t) => ids.includes(t.id));
      const imageUrls = selectedThemes.map((t) => t.panel_image_url);
      await deleteThemesBulk(ids, imageUrls);
      return ids.length;
    },
    onSuccess: async (count) => {
      selection.clear();
      await refresh();
      toast.success(count === 1 ? "1 tema excluído." : `${count} temas excluídos.`);
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const closeForm = () => {
    if (form && form.panel_image_url && form.panel_image_url !== form.originalImage) {
      void removeImage(form.panel_image_url);
    }
    setForm(null);
  };

  const setColor = (index: 0 | 1 | 2, value: string) => {
    setForm((prev) => {
      if (!prev) return prev;
      const next: [string, string, string] = [...prev.palette_colors];
      next[index] = value;
      return { ...prev, palette_colors: next };
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) {
      toast.error("Informe o nome do tema.");
      return;
    }
    const price = parseMoney(form.theme_price);
    if (!Number.isFinite(price) || price < 0) {
      toast.error("Informe um valor adicional válido (ou 0).");
      return;
    }
    save.mutate(form);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-3xl">Temas Pegue e Monte</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Capas de painel e paletas de cores disponíveis no montador interativo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {themes.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={selection.toggleAll}>
              <CheckSquare className="size-4" />
              {selection.isAllSelected ? "Desmarcar todos" : "Selecionar todos"}
            </Button>
          )}
          <Button onClick={() => setForm(emptyForm(themes.length + 1))}>
            <Plus /> Novo tema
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
      ) : themes.length === 0 ? (
        <p className="mt-8 rounded-md border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhum tema cadastrado. Comece pelo botão “Novo tema”.
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => {
            const selected = selection.isSelected(theme.id);
            return (
              <li
                key={theme.id}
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
                    onChange={() => selection.toggle(theme.id)}
                    aria-label={`Selecionar ${theme.name}`}
                    className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                  />
                </label>
                <div className="flex size-16 items-center justify-center overflow-hidden rounded-sm border border-border bg-accent/40">
                  {theme.panel_image_url ? (
                    <img src={theme.panel_image_url} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <Palette className="size-6 text-mauve" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold">{theme.name}</p>
                    {!theme.active && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[0.65rem] text-muted-foreground">
                        Inativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-mauve">{theme.category}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      {theme.palette_colors.slice(0, 3).map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          className="size-4 rounded-full border border-border"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {theme.theme_price > 0 && (
                      <span className="text-xs font-medium text-primary">+{formatPrice(theme.theme_price)}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar ${theme.name}`}
                    onClick={() => {
                      const colors = theme.palette_colors;
                      setForm({
                        id: theme.id,
                        name: theme.name,
                        category: theme.category,
                        panel_image_url: theme.panel_image_url ?? null,
                        palette_colors: [
                          colors[0] ?? DEFAULT_PALETTE[0],
                          colors[1] ?? DEFAULT_PALETTE[1],
                          colors[2] ?? DEFAULT_PALETTE[2],
                        ],
                        theme_price: String(theme.theme_price ?? 0),
                        active: theme.active,
                        sort_order: String(theme.sort_order ?? 0),
                        originalImage: theme.panel_image_url ?? null,
                      });
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${theme.name}`} onClick={() => setToDelete(theme)}>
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
              <DialogTitle className="font-display text-2xl text-primary">
                {form.id ? "Editar tema" : "Novo tema"}
              </DialogTitle>
              <DialogDescription>
                A arte do painel reveste os painéis no montador e a paleta colore os cilindros e painéis lisos.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4">
                <div className="flex size-24 items-center justify-center overflow-hidden rounded-sm border border-border bg-accent/40">
                  {form.panel_image_url ? (
                    <img src={form.panel_image_url} alt="Arte do painel" className="size-full object-cover" />
                  ) : (
                    <Palette className="size-7 text-mauve" />
                  )}
                </div>
                <div className="space-y-2">
                  <ImageUpload
                    folder="temas"
                    label={form.panel_image_url ? "Trocar arte do painel" : "Enviar arte do painel"}
                    onUploaded={([url]) => {
                      if (!url) return;
                      if (form.panel_image_url && form.panel_image_url !== form.originalImage) {
                        void removeImage(form.panel_image_url);
                      }
                      setForm({ ...form, panel_image_url: url });
                    }}
                    className="w-full"
                  />
                  {form.panel_image_url && (
                    <button
                      type="button"
                      className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:underline"
                      onClick={() => {
                        if (form.panel_image_url !== form.originalImage) void removeImage(form.panel_image_url);
                        setForm({ ...form, panel_image_url: null });
                      }}
                    >
                      Remover arte
                    </button>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="theme-name">Nome do tema</Label>
                <Input
                  id="theme-name"
                  required
                  maxLength={100}
                  placeholder="Ex.: Jardim Encantado"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1.5"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="theme-category">Categoria</Label>
                  <Select value={form.category} onValueChange={(category) => setForm({ ...form, category })}>
                    <SelectTrigger id="theme-category" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {KIT_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="theme-order">Ordem de exibição</Label>
                  <Input
                    id="theme-order"
                    type="number"
                    min={0}
                    max={9999}
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                    className="mt-1.5"
                  />
                </div>
              </div>

              <div>
                <Label>Paleta de 3 cores (cilindros e painéis lisos)</Label>
                <div className="mt-2 grid grid-cols-3 gap-2.5">
                  {([0, 1, 2] as const).map((idx) => (
                    <div key={idx} className="flex items-center gap-1.5 rounded-md border border-border bg-surface p-1.5">
                      <input
                        type="color"
                        aria-label={`Cor ${idx + 1} da paleta`}
                        value={/^#[0-9a-fA-F]{6}$/.test(form.palette_colors[idx]) ? form.palette_colors[idx] : "#E5CFD2"}
                        onChange={(e) => setColor(idx, e.target.value)}
                        className="size-8 shrink-0 cursor-pointer rounded-xs border-0 bg-transparent p-0"
                      />
                      <Input
                        value={form.palette_colors[idx]}
                        onChange={(e) => setColor(idx, e.target.value)}
                        maxLength={7}
                        className="h-8 px-1.5 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="theme-price">Valor adicional do tema (R$)</Label>
                <Input
                  id="theme-price"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={form.theme_price}
                  onChange={(e) => setForm({ ...form, theme_price: e.target.value })}
                  className="mt-1.5"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Deixe R$ 0 se o valor já estiver incluído nos painéis.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-background/60 p-3">
                <div>
                  <Label htmlFor="theme-active" className="cursor-pointer">Ativo</Label>
                  <p className="text-xs text-muted-foreground">Exibe este tema no montador da página inicial.</p>
                </div>
                <Switch
                  id="theme-active"
                  checked={form.active}
                  onCheckedChange={(active) => setForm({ ...form, active })}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="soft" onClick={closeForm}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Salvando…" : "Salvar tema"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDelete
        open={Boolean(toDelete)}
        title="Excluir tema?"
        description={`“${toDelete?.name ?? ""}” deixará de aparecer no montador interativo.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete);
          setToDelete(null);
        }}
      />

      <ConfirmDelete
        open={confirmBulkDelete}
        title={`Excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "tema selecionado" : "temas selecionados"}?`}
        description={`Tem certeza que deseja excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "tema selecionado" : "temas selecionados"}? Essa ação não pode ser desfeita.`}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          setConfirmBulkDelete(false);
          if (selection.selectedCount > 0) removeBulk.mutate(selection.selectedArray);
        }}
      />
    </div>
  );
}
