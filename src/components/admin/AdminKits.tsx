import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { CheckSquare, ChevronLeft, ChevronRight, Minus, Package, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { ConfirmDelete, saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { resolveItem } from "@/components/home/KitDetailDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { KIT_CATEGORIES } from "@/config/store.config";
import { useBulkSelection } from "@/hooks/useBulkSelection";
import { piecesQuery, productsQuery } from "@/lib/queries";
import { effectivePrice, formatPrice } from "@/lib/whatsapp";
import { createProduct, deleteProduct, deleteProductsBulk, removeImage, updateProduct } from "@/services/supabaseService";
import type { KitItem, Product, ProductInput, RentalPiece } from "@/types/catalog";

interface FormState {
  id: string | null;
  name: string;
  sku_code: string;
  category: string;
  description: string;
  price: string;
  sale_price: string;
  sort_order: string;
  images: string[];
  items: KitItem[];
  originalImages: string[];
}

const emptyForm = (nextOrder: number): FormState => ({
  id: null,
  name: "",
  sku_code: "",
  category: KIT_CATEGORIES[0],
  description: "",
  price: "",
  sale_price: "",
  sort_order: String(nextOrder),
  images: [],
  items: [],
  originalImages: [],
});

const fromProduct = (p: Product): FormState => ({
  id: p.id,
  name: p.name,
  sku_code: p.sku_code,
  category: p.category,
  description: p.description,
  price: String(p.price),
  sale_price: p.sale_price ? String(p.sale_price) : "",
  sort_order: String(p.sort_order ?? 0),
  images: p.images,
  items: p.kit_items,
  originalImages: p.images,
});

const parseMoney = (value: string): number => Number(value.replace(/\./g, "").replace(",", ".").trim() || NaN);
const parseMoneyInput = (value: string): number => (/,/.test(value) ? parseMoney(value) : Number(value.trim() || NaN));

function ItemBuilder({ pieces, items, onChange }: { pieces: RentalPiece[]; items: KitItem[]; onChange: (items: KitItem[]) => void }) {
  const addPiece = (piece: RentalPiece) => {
    const index = items.findIndex((i) => i.piece_id === piece.id);
    if (index >= 0) {
      onChange(items.map((i, k) => (k === index ? { ...i, quantity: i.quantity + 1 } : i)));
    } else {
      onChange([...items, { piece_id: piece.id, name: piece.name, quantity: 1, image_url: piece.image_url ?? null, notes: piece.notes ?? null }]);
    }
  };
  const setQty = (index: number, quantity: number) => {
    if (quantity < 1) onChange(items.filter((_, k) => k !== index));
    else onChange(items.map((i, k) => (k === index ? { ...i, quantity: Math.min(quantity, 99) } : i)));
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Acervo — toque para adicionar</p>
        {pieces.length === 0 ? (
          <p className="mt-2 rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            Cadastre peças na aba “Acervo de Peças” para montar o kit.
          </p>
        ) : (
          <ul className="mt-2 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto pr-1">
            {pieces.map((piece) => {
              const used = items.find((i) => i.piece_id === piece.id);
              return (
                <li key={piece.id}>
                  <button
                    type="button"
                    onClick={() => addPiece(piece)}
                    aria-label={`Adicionar ${piece.name} ao kit`}
                    className={`relative w-full cursor-pointer rounded-md border bg-surface p-1.5 text-left transition-colors hover:border-primary ${used ? "border-primary" : "border-border"}`}
                  >
                    <span className="flex aspect-square items-center justify-center overflow-hidden rounded-sm bg-surface">
                      {piece.image_url ? <img src={piece.image_url} alt="" loading="lazy" className="size-full object-contain" /> : <Package className="size-5 text-mauve" />}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[0.68rem] leading-tight text-foreground">{piece.name}</span>
                    {used && (
                      <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[0.65rem] font-semibold text-primary-foreground">
                        {used.quantity}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Itens do kit ({items.length})</p>
        {items.length === 0 ? (
          <p className="mt-2 rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">Nenhum item ainda.</p>
        ) : (
          <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
            {items.map((raw, index) => {
              const item = resolveItem(raw, pieces);
              return (
                <li key={`${item.piece_id ?? item.name}-${index}`} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-surface p-2">
                  <span className="flex size-10 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface">
                    {item.image_url ? <img src={item.image_url} alt="" className="size-full object-contain" /> : <Package className="size-4 text-mauve" />}
                  </span>
                  <span className="min-w-0 truncate text-sm">{item.name}</span>
                  <span className="flex items-center gap-1">
                    <Button type="button" variant="soft" size="icon" className="size-7" aria-label={`Diminuir ${item.name}`} onClick={() => setQty(index, item.quantity - 1)}>
                      <Minus />
                    </Button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-label={`Quantidade de ${item.name}`}>
                      {item.quantity}
                    </span>
                    <Button type="button" variant="soft" size="icon" className="size-7" aria-label={`Aumentar ${item.name}`} onClick={() => setQty(index, item.quantity + 1)}>
                      <Plus />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Remover ${item.name} do kit`} onClick={() => setQty(index, 0)}>
                      <X />
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AdminKits() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: products = [], isLoading } = useQuery(productsQuery);
  const { data: pieces = [] } = useQuery(piecesQuery);
  const [form, setForm] = useState<FormState | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const productIds = useMemo(() => products.map((p) => p.id), [products]);
  const selection = useBulkSelection(productIds);

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: productsQuery.queryKey }),
      qc.invalidateQueries({ queryKey: piecesQuery.queryKey }),
    ]);
    await router.invalidate();
  };

  const save = useMutation({
    mutationFn: async ({ f, input }: { f: FormState; input: ProductInput }) => {
      if (f.id) await updateProduct(f.id, input);
      else await createProduct(input);
      await Promise.all(f.originalImages.filter((url) => !input.images.includes(url)).map(removeImage));
    },
    onSuccess: async () => {
      await refresh();
      setForm(null);
      toast.success("Kit salvo.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: async (kit: Product) => {
      await deleteProduct(kit.id);
      await Promise.all(kit.images.map(removeImage));
      return kit.id;
    },
    onSuccess: async (deletedId) => {
      selection.removeId(deletedId);
      await refresh();
      toast.success("Kit excluído.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const removeBulk = useMutation({
    mutationFn: async (ids: string[]) => {
      const selectedKits = products.filter((p) => ids.includes(p.id));
      const imageUrls = selectedKits.flatMap((k) => [...k.images, k.image_url]);
      await deleteProductsBulk(ids, imageUrls);
      return ids.length;
    },
    onSuccess: async (count) => {
      selection.clear();
      await refresh();
      toast.success(count === 1 ? "1 kit excluído." : `${count} kits excluídos.`);
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const moveImage = (from: number, to: number) => {
    setForm((prev) => {
      if (!prev || to < 0 || to >= prev.images.length) return prev;
      const next = [...prev.images];
      const [moved] = next.splice(from, 1);
      if (!moved) return prev;
      next.splice(to, 0, moved);
      return { ...prev, images: next };
    });
  };

  const closeForm = () => {
    if (form) form.images.filter((url) => !form.originalImages.includes(url)).forEach((url) => void removeImage(url));
    setForm(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const price = parseMoneyInput(form.price);
    const sale = form.sale_price.trim() ? parseMoneyInput(form.sale_price) : null;
    if (!form.name.trim() || !form.sku_code.trim()) return void toast.error("Informe o nome e o código do kit.");
    if (!Number.isFinite(price) || price <= 0) return void toast.error("Informe o preço por evento.");
    if (sale !== null && (!Number.isFinite(sale) || sale <= 0 || sale >= price)) {
      return void toast.error("O preço promocional precisa ser menor que o preço por evento.");
    }
    if (form.images.length === 0) return void toast.error("Envie pelo menos uma foto do kit.");
    const input: ProductInput = {
      name: form.name.trim(),
      sku_code: form.sku_code.trim().toUpperCase(),
      category: form.category,
      description: form.description.trim(),
      price,
      sale_price: sale,
      images: form.images,
      kit_items: form.items.map((item) => resolveItem(item, pieces)),
      sort_order: Number.parseInt(form.sort_order, 10) || 0,
    };
    save.mutate({ f: form, input });
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-3xl">Kits Pegue e Monte</h2>
          <p className="mt-1 text-sm text-muted-foreground">Fotos, preços e itens de cada kit do catálogo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {products.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={selection.toggleAll}>
              <CheckSquare className="size-4" />
              {selection.isAllSelected ? "Desmarcar todos" : "Selecionar todos"}
            </Button>
          )}
          <Button onClick={() => setForm(emptyForm(products.length + 1))}>
            <Plus /> Novo kit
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
      ) : products.length === 0 ? (
        <p className="mt-8 rounded-md border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhum kit cadastrado. Comece pelo botão “Novo kit”.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {products.map((kit) => {
            const selected = selection.isSelected(kit.id);
            return (
              <li
                key={kit.id}
                className={`grid grid-cols-[auto_4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-3 transition-colors sm:gap-4 ${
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
                    onChange={() => selection.toggle(kit.id)}
                    aria-label={`Selecionar ${kit.name}`}
                    className="size-4 cursor-pointer rounded-xs border-border accent-primary"
                  />
                </label>
                <img src={kit.images[0] ?? kit.image_url ?? ""} alt="" loading="lazy" className="aspect-4/5 w-full rounded-sm object-cover" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{kit.name}</p>
                  <p className="text-xs text-mauve">
                    {kit.sku_code} · {kit.category}
                  </p>
                  <p className="mt-1 text-sm">
                    {formatPrice(effectivePrice(kit))}
                    {effectivePrice(kit) < kit.price && <span className="ml-2 text-xs text-muted-foreground line-through">{formatPrice(kit.price)}</span>}
                    <span className="ml-2 text-xs text-muted-foreground">
                      · {kit.images.length} {kit.images.length === 1 ? "foto" : "fotos"} · {kit.kit_items.length} itens
                    </span>
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label={`Editar ${kit.name}`} onClick={() => setForm(fromProduct(kit))}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${kit.name}`} onClick={() => setToDelete(kit)}>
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
          <DialogContent className="max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">{form.id ? "Editar kit" : "Novo kit"}</DialogTitle>
              <DialogDescription>A primeira foto é a capa que aparece no catálogo.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="kit-name">Nome do kit</Label>
                  <Input id="kit-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="kit-sku">Código (SKU)</Label>
                  <Input id="kit-sku" required maxLength={20} placeholder="K-101" value={form.sku_code} onChange={(e) => setForm({ ...form, sku_code: e.target.value })} className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="kit-category">Categoria</Label>
                  <Select value={form.category} onValueChange={(category) => setForm({ ...form, category })}>
                    <SelectTrigger id="kit-category" className="mt-1.5">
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
                  <Label htmlFor="kit-order">Posição no catálogo</Label>
                  <Input id="kit-order" type="number" min={0} max={9999} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="kit-price">Preço por evento (R$)</Label>
                  <Input id="kit-price" required inputMode="decimal" placeholder="189,90" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="kit-sale">Preço promocional (opcional)</Label>
                  <Input id="kit-sale" inputMode="decimal" placeholder="169,90" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} className="mt-1.5" />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="kit-description">Descrição curta / observações</Label>
                  <Textarea id="kit-description" rows={2} maxLength={300} placeholder="Ex.: Balões e bolo à parte." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5" />
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold">Fotos do kit</p>
                <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {form.images.map((url, index) => (
                    <li key={url} className="relative">
                      <img src={url} alt={`Foto ${index + 1} do kit`} className={`aspect-4/5 w-full rounded-sm border-2 object-cover ${index === 0 ? "border-primary" : "border-transparent"}`} />
                      {index === 0 ? (
                        <span className="absolute left-1 top-1 rounded-full bg-primary px-2 py-0.5 text-[0.6rem] font-semibold text-primary-foreground">Capa</span>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Definir foto ${index + 1} como capa`}
                          title="Definir como capa"
                          onClick={() => setForm({ ...form, images: [url, ...form.images.filter((u) => u !== url)] })}
                          className="absolute left-1 top-1 flex size-6 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-primary hover:bg-surface"
                        >
                          <Star className="size-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Remover foto ${index + 1}`}
                        onClick={() => {
                          if (!form.originalImages.includes(url)) void removeImage(url);
                          setForm({ ...form, images: form.images.filter((u) => u !== url) });
                        }}
                        className="absolute right-1 top-1 flex size-6 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-primary hover:bg-surface"
                      >
                        <X className="size-3.5" />
                      </button>
                      {form.images.length > 1 && (
                        <div className="absolute inset-x-1 bottom-1 flex justify-between">
                          <button
                            type="button"
                            disabled={index === 0}
                            aria-label={`Mover foto ${index + 1} para a esquerda`}
                            title="Mover para a esquerda"
                            onClick={() => moveImage(index, index - 1)}
                            className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-primary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ChevronLeft className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === form.images.length - 1}
                            aria-label={`Mover foto ${index + 1} para a direita`}
                            title="Mover para a direita"
                            onClick={() => moveImage(index, index + 1)}
                            className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-primary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ChevronRight className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                  <li>
                    <ImageUpload
                      folder="kits"
                      multiple
                      label="Enviar fotos"
                      onUploaded={(urls) =>
                        setForm((prev) => {
                          if (!prev) return prev;
                          const merged = [...prev.images];
                          for (const u of urls) {
                            if (u && !merged.includes(u)) merged.push(u);
                          }
                          return { ...prev, images: merged };
                        })
                      }
                      className="aspect-4/5 w-full"
                    />
                  </li>
                </ul>
              </div>

              <div>
                <p className="mb-3 text-sm font-semibold">Montador de itens do kit</p>
                <ItemBuilder pieces={pieces} items={form.items} onChange={(items) => setForm({ ...form, items })} />
              </div>

              <DialogFooter>
                <Button type="button" variant="soft" onClick={closeForm}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Salvando…" : "Salvar kit"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDelete
        open={Boolean(toDelete)}
        title="Excluir kit?"
        description={`“${toDelete?.name ?? ""}” sai do catálogo e as fotos dele são apagadas.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete);
          setToDelete(null);
        }}
      />

      <ConfirmDelete
        open={confirmBulkDelete}
        title={`Excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "kit selecionado" : "kits selecionados"}?`}
        description={`Tem certeza que deseja excluir ${selection.selectedCount} ${selection.selectedCount === 1 ? "kit selecionado" : "kits selecionados"}? Essa ação não pode ser desfeita.`}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          setConfirmBulkDelete(false);
          if (selection.selectedCount > 0) removeBulk.mutate(selection.selectedArray);
        }}
      />
    </div>
  );
}
