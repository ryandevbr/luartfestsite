import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete, saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PIECE_CATEGORIES } from "@/config/store.config";
import { piecesQuery, productsQuery } from "@/lib/queries";
import { createPiece, deletePiece, removeImage, updatePiece } from "@/services/supabaseService";
import type { RentalPiece, RentalPieceInput } from "@/types/catalog";

interface FormState {
  id: string | null;
  name: string;
  category: string;
  image_url: string | null;
  notes: string;
  originalImage: string | null;
}

const empty: FormState = { id: null, name: "", category: PIECE_CATEGORIES[0], image_url: null, notes: "", originalImage: null };

export function AdminPieces() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: pieces = [], isLoading } = useQuery(piecesQuery);
  const [form, setForm] = useState<FormState | null>(null);
  const [toDelete, setToDelete] = useState<RentalPiece | null>(null);

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: piecesQuery.queryKey }),
      qc.invalidateQueries({ queryKey: productsQuery.queryKey }),
    ]);
    await router.invalidate();
  };

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const input: RentalPieceInput = { name: f.name.trim(), category: f.category, image_url: f.image_url, notes: f.notes.trim() || null };
      if (f.id) await updatePiece(f.id, input);
      else await createPiece(input);
      if (f.originalImage && f.originalImage !== f.image_url) await removeImage(f.originalImage);
    },
    onSuccess: async () => {
      await refresh();
      setForm(null);
      toast.success("Peça salva.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: async (piece: RentalPiece) => {
      await deletePiece(piece.id);
      await removeImage(piece.image_url);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Peça excluída.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const closeForm = () => {
    if (form && form.image_url && form.image_url !== form.originalImage) void removeImage(form.image_url);
    setForm(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) {
      toast.error("Informe o nome da peça.");
      return;
    }
    save.mutate(form);
  };

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h2 className="text-3xl">Acervo de peças</h2>
          <p className="mt-1 text-sm text-muted-foreground">Peças avulsas que você combina para montar os kits.</p>
        </div>
        <Button onClick={() => setForm(empty)}>
          <Plus /> Nova peça
        </Button>
      </div>

      {isLoading ? (
        <p className="mt-8 text-sm text-muted-foreground">Carregando…</p>
      ) : pieces.length === 0 ? (
        <p className="mt-8 rounded-md border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhuma peça cadastrada. Comece pelo botão “Nova peça”.
        </p>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {pieces.map((piece) => (
            <li key={piece.id} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-surface p-3">
              <div className="flex size-16 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface">
                {piece.image_url ? <img src={piece.image_url} alt="" loading="lazy" className="size-full object-contain" /> : <Package className="size-6 text-mauve" />}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{piece.name}</p>
                <p className="text-xs text-mauve">{piece.category}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{piece.notes}</p>
              </div>
              <div className="flex flex-col gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${piece.name}`}
                  onClick={() => setForm({ id: piece.id, name: piece.name, category: piece.category, image_url: piece.image_url ?? null, notes: piece.notes ?? "", originalImage: piece.image_url ?? null })}
                >
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Excluir ${piece.name}`} onClick={() => setToDelete(piece)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && (
        <Dialog open onOpenChange={(o) => !o && closeForm()}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">{form.id ? "Editar peça" : "Nova peça"}</DialogTitle>
              <DialogDescription>A foto e as medidas aparecem no botão (?) dentro dos kits.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4">
                <div className="flex size-24 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface">
                  {form.image_url ? <img src={form.image_url} alt="Foto da peça" className="size-full object-contain" /> : <Package className="size-7 text-mauve" />}
                </div>
                <div className="space-y-2">
                  <ImageUpload
                    folder="pecas"
                    label={form.image_url ? "Trocar foto" : "Enviar foto"}
                    onUploaded={([url]) => {
                      if (!url) return;
                      if (form.image_url && form.image_url !== form.originalImage) void removeImage(form.image_url);
                      setForm({ ...form, image_url: url });
                    }}
                    className="w-full"
                  />
                  {form.image_url && (
                    <button
                      type="button"
                      className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:underline"
                      onClick={() => {
                        if (form.image_url !== form.originalImage) void removeImage(form.image_url);
                        setForm({ ...form, image_url: null });
                      }}
                    >
                      Remover foto
                    </button>
                  )}
                </div>
              </div>
              <div>
                <Label htmlFor="piece-name">Nome</Label>
                <Input id="piece-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="piece-category">Categoria</Label>
                <Select value={form.category} onValueChange={(category) => setForm({ ...form, category })}>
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
                <Label htmlFor="piece-notes">Medidas e observações</Label>
                <Textarea id="piece-notes" rows={3} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1.5" />
              </div>
              <DialogFooter>
                <Button type="button" variant="soft" onClick={closeForm}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Salvando…" : "Salvar peça"}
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
    </div>
  );
}
