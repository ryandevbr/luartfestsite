import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete, saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GALLERY_CATEGORIES } from "@/config/store.config";
import { galleryQuery } from "@/lib/queries";
import { createGalleryPhoto, deleteGalleryPhoto, removeImage } from "@/services/supabaseService";
import type { GalleryPhoto } from "@/types/catalog";

export function AdminGallery() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: photos = [], isLoading } = useQuery(galleryQuery);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(GALLERY_CATEGORIES[0]);
  const [eventDate, setEventDate] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<GalleryPhoto | null>(null);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: galleryQuery.queryKey });
    await router.invalidate();
  };

  const add = useMutation({
    mutationFn: createGalleryPhoto,
    onSuccess: async () => {
      await refresh();
      setTitle("");
      setEventDate("");
      setImageUrl(null);
      toast.success("Foto publicada na galeria.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: deleteGalleryPhoto,
    onSuccess: async () => {
      await refresh();
      toast.success("Foto excluída.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      toast.error("Envie a foto do evento.");
      return;
    }
    if (!title.trim()) {
      toast.error("Informe o título da foto.");
      return;
    }
    add.mutate({ title: title.trim(), category, image_url: imageUrl, event_date: eventDate || null });
  };

  return (
    <div>
      <h2 className="text-3xl">Galeria de eventos</h2>
      <p className="mt-1 text-sm text-muted-foreground">As fotos novas aparecem primeiro na galeria do site.</p>

      <form onSubmit={submit} className="mt-8 grid gap-5 rounded-md border border-border bg-surface p-5 md:grid-cols-[10rem_minmax(0,1fr)]">
        <div>
          {imageUrl ? (
            <div className="space-y-2">
              <img src={imageUrl} alt="Foto enviada" className="aspect-square w-full rounded-sm object-cover" />
              <button
                type="button"
                className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => {
                  void removeImage(imageUrl);
                  setImageUrl(null);
                }}
              >
                Remover foto
              </button>
            </div>
          ) : (
            <ImageUpload folder="galeria" label="Enviar foto do evento" onUploaded={([url]) => url && setImageUrl(url)} className="aspect-square w-full" />
          )}
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="gallery-title">Título</Label>
            <Input id="gallery-title" maxLength={120} placeholder="Ex.: Casamento Ana & Pedro" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="gallery-category">Categoria</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="gallery-category" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GALLERY_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="gallery-date">Data do evento (opcional)</Label>
            <Input id="gallery-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? "Publicando…" : "Publicar na galeria"}
            </Button>
          </div>
        </div>
      </form>

      {isLoading ? (
        <p className="mt-8 text-sm text-muted-foreground">Carregando…</p>
      ) : photos.length === 0 ? (
        <p className="mt-8 rounded-md border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhuma foto na galeria ainda.
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.id} className="overflow-hidden rounded-md border border-border bg-surface">
              <img src={photo.image_url} alt={photo.title} loading="lazy" className="aspect-square w-full object-cover" />
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{photo.title}</p>
                  <p className="text-xs text-mauve">{photo.category}</p>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Excluir foto ${photo.title}`} onClick={() => setToDelete(photo)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDelete
        open={Boolean(toDelete)}
        title="Excluir foto?"
        description={`“${toDelete?.title ?? ""}” deixa de aparecer na galeria do site.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete);
          setToDelete(null);
        }}
      />
    </div>
  );
}
