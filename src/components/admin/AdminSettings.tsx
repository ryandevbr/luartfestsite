import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { saveErrorMessage } from "@/components/admin/ConfirmDelete";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { settingsQuery } from "@/lib/queries";
import { removeImage, saveSettings } from "@/services/supabaseService";
import type { StoreSettings } from "@/types/catalog";

type TextFieldKey = Exclude<keyof StoreSettings, "hero_image_url" | "builder_bg_url" | "service_images">;

const SERVICE_IMAGE_SLOTS = [
  { key: "casamentos", label: "Casamentos" },
  { key: "quinze_anos", label: "Festas de 15 Anos" },
  { key: "chas", label: "Festas Infantis" },
  { key: "festas_geral", label: "Festas em Geral" },
  { key: "cerimonial", label: "Assessoria & Cerimonial" },
  { key: "som_ambiente", label: "Som Ambiente" },
  { key: "boate", label: "Boate & Iluminação" },
] as const;

export function AdminSettings() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data } = useQuery(settingsQuery);
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [originalHeroImage, setOriginalHeroImage] = useState<string | null>(null);
  const [originalBuilderBg, setOriginalBuilderBg] = useState<string | null>(null);
  const [originalServiceImages, setOriginalServiceImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data && !form) {
      const normalizedServiceImages = { ...(data.service_images ?? {}) };
      if (!normalizedServiceImages["boate"] && normalizedServiceImages["som_boate"]) {
        normalizedServiceImages["boate"] = normalizedServiceImages["som_boate"];
      }
      delete normalizedServiceImages["som_boate"];

      setForm({
        ...data,
        service_images: Object.keys(normalizedServiceImages).length > 0 ? normalizedServiceImages : null,
      });
      setOriginalHeroImage(data.hero_image_url ?? null);
      setOriginalBuilderBg(data.builder_bg_url ?? null);
      setOriginalServiceImages({ ...(data.service_images ?? {}) });
    }
  }, [data, form]);

  const save = useMutation({
    mutationFn: async (next: StoreSettings) => {
      await saveSettings(next);
      const removedUrls: string[] = [];
      if (originalHeroImage && originalHeroImage !== (next.hero_image_url ?? null)) {
        removedUrls.push(originalHeroImage);
      }
      if (originalBuilderBg && originalBuilderBg !== (next.builder_bg_url ?? null)) {
        removedUrls.push(originalBuilderBg);
      }
      const nextMap = next.service_images ?? {};
      const activeServiceUrls = new Set(Object.values(nextMap).filter(Boolean));
      for (const oldUrl of Object.values(originalServiceImages)) {
        if (oldUrl && !activeServiceUrls.has(oldUrl)) {
          removedUrls.push(oldUrl);
        }
      }
      await Promise.all(removedUrls.map(removeImage));
      return next;
    },
    onSuccess: async (saved) => {
      setOriginalHeroImage(saved.hero_image_url ?? null);
      setOriginalBuilderBg(saved.builder_bg_url ?? null);
      setOriginalServiceImages({ ...(saved.service_images ?? {}) });
      await qc.invalidateQueries({ queryKey: settingsQuery.queryKey });
      await router.invalidate();
      toast.success("Configurações salvas.");
    },
    onError: (error) => toast.error(saveErrorMessage(error)),
  });

  if (!form) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  const set = <K extends TextFieldKey>(key: K, value: string) => setForm({ ...form, [key]: value });

  const serviceImages = form.service_images ?? {};

  const setServiceImage = (key: string, url: string | null) => {
    const current = serviceImages[key];
    if (current && current !== originalServiceImages[key] && current !== url) {
      void removeImage(current);
    }
    const nextMap = { ...serviceImages };
    if (url) nextMap[key] = url;
    else delete nextMap[key];
    setForm({
      ...form,
      service_images: Object.keys(nextMap).length > 0 ? nextMap : null,
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const whatsapp = form.whatsapp.replace(/\D/g, "");
    const instagram = form.instagram.trim().replace(/^@/, "");
    if (whatsapp.length < 12 || whatsapp.length > 13) {
      toast.error("Informe o WhatsApp com código do país e DDD, por exemplo 5531997515006.");
      return;
    }
    if (!/^[A-Za-z0-9._]{1,30}$/.test(instagram)) {
      toast.error("Informe apenas o nome do perfil do Instagram, sem endereço.");
      return;
    }
    if (!form.hero_title.trim()) {
      toast.error("O título da página inicial não pode ficar vazio.");
      return;
    }
    const cleanServiceImages = { ...(form.service_images ?? {}) };
    delete cleanServiceImages["som_boate"];
    const next: StoreSettings = {
      ...form,
      whatsapp,
      instagram,
      hero_image_url: form.hero_image_url ?? null,
      builder_bg_url: form.builder_bg_url ?? null,
      service_images: Object.keys(cleanServiceImages).length > 0 ? cleanServiceImages : null,
    };
    setForm(next);
    save.mutate(next);
  };

  return (
    <form onSubmit={submit} className="max-w-3xl">
      <h2 className="text-3xl">Configurações</h2>
      <p className="mt-1 text-sm text-muted-foreground">Contatos, imagens e textos exibidos no site.</p>

      <fieldset className="mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
        <legend className="eyebrow mb-4">Contato</legend>
        <div>
          <Label htmlFor="set-whatsapp">WhatsApp (com 55 e DDD)</Label>
          <Input id="set-whatsapp" inputMode="numeric" maxLength={20} value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="set-instagram">Instagram (sem @)</Label>
          <Input id="set-instagram" maxLength={31} value={form.instagram} onChange={(e) => set("instagram", e.target.value)} className="mt-1.5" />
        </div>
      </fieldset>

      <fieldset className="mt-10 max-w-2xl">
        <legend className="eyebrow mb-4">Imagem do Banner Principal (Hero)</legend>
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          {form.hero_image_url ? (
            <img
              src={form.hero_image_url}
              alt="Pré-visualização do banner principal"
              className="aspect-4/5 w-36 shrink-0 rounded-t-full border border-border object-cover"
            />
          ) : (
            <div className="flex aspect-4/5 w-36 shrink-0 items-center justify-center rounded-t-full border border-dashed border-border bg-accent/50 p-5">
              <img src="/logo.png" alt="" className="w-24 opacity-50" />
            </div>
          )}

          <div className="w-full max-w-xs space-y-2.5">
            <ImageUpload
              folder="hero"
              label={form.hero_image_url ? "Trocar imagem do banner" : "Enviar imagem do banner"}
              onUploaded={([url]) => {
                if (!url) return;
                if (form.hero_image_url && form.hero_image_url !== originalHeroImage) {
                  void removeImage(form.hero_image_url);
                }
                setForm({ ...form, hero_image_url: url });
              }}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">Recomendado: foto vertical 4:5, ex.: 1080×1350px.</p>
            {form.hero_image_url && (
              <button
                type="button"
                className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                onClick={() => {
                  if (form.hero_image_url && form.hero_image_url !== originalHeroImage) {
                    void removeImage(form.hero_image_url);
                  }
                  setForm({ ...form, hero_image_url: null });
                }}
              >
                Remover imagem
              </button>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="mt-10 max-w-2xl">
        <legend className="eyebrow mb-4">Fundo do Montador Pegue e Monte (Parede e Chão)</legend>
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          {form.builder_bg_url ? (
            <img
              src={form.builder_bg_url}
              alt="Pré-visualização do fundo do montador"
              className="aspect-4/3 w-48 shrink-0 rounded-md border border-border object-cover"
            />
          ) : (
            <div
              className="flex aspect-4/3 w-48 shrink-0 items-center justify-center rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground"
              style={{
                background:
                  "linear-gradient(180deg, #FBF8F8 0%, #EFE8E6 74%, #DDD2CA 74.5%, #D3C3B7 100%)",
              }}
            >
              Estúdio padrão
            </div>
          )}

          <div className="w-full max-w-xs space-y-2.5">
            <ImageUpload
              folder="hero"
              label={form.builder_bg_url ? "Trocar imagem de fundo do palco" : "Enviar imagem de fundo do palco"}
              onUploaded={([url]) => {
                if (!url) return;
                if (form.builder_bg_url && form.builder_bg_url !== originalBuilderBg) {
                  void removeImage(form.builder_bg_url);
                }
                setForm({ ...form, builder_bg_url: url });
              }}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Recomendado: ambiente limpo 4:3 com parede clara e piso visível (ex.: 1600×1200px).
            </p>
            {form.builder_bg_url && (
              <button
                type="button"
                className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                onClick={() => {
                  if (form.builder_bg_url && form.builder_bg_url !== originalBuilderBg) {
                    void removeImage(form.builder_bg_url);
                  }
                  setForm({ ...form, builder_bg_url: null });
                }}
              >
                Remover imagem
              </button>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="mt-10">
        <legend className="eyebrow mb-2">Fotos da seção Serviços (opcional)</legend>
        <p className="mb-4 text-xs text-muted-foreground">
          Se deixar vazio, o site usa automaticamente uma foto da Galeria de Eventos daquela categoria.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICE_IMAGE_SLOTS.map(({ key, label }) => {
            const url = serviceImages[key] ?? null;
            return (
              <div key={key} className="flex flex-col gap-2.5 rounded-md border border-border bg-surface p-3">
                <p className="text-xs font-semibold text-foreground">{label}</p>
                {url ? (
                  <img src={url} alt={`Capa de ${label}`} className="aspect-[16/10] w-full rounded-sm border border-border object-cover" />
                ) : (
                  <div className="flex aspect-[16/10] w-full items-center justify-center rounded-sm border border-dashed border-border bg-accent/50 text-mauve">
                    <Sparkles className="size-5 opacity-60" aria-hidden="true" />
                  </div>
                )}
                <ImageUpload
                  folder="galeria"
                  label={url ? "Trocar foto" : "Enviar foto"}
                  onUploaded={([uploaded]) => {
                    if (uploaded) setServiceImage(key, uploaded);
                  }}
                  className="w-full py-2.5"
                />
                {url && (
                  <button
                    type="button"
                    className="self-start cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                    onClick={() => setServiceImage(key, null)}
                  >
                    Remover foto
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-10 grid max-w-2xl gap-4">
        <legend className="eyebrow mb-4">Textos da página inicial</legend>
        <div>
          <Label htmlFor="set-eyebrow">Chamada acima do título</Label>
          <Input id="set-eyebrow" maxLength={60} value={form.hero_eyebrow} onChange={(e) => set("hero_eyebrow", e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="set-title">Título principal</Label>
          <Textarea id="set-title" rows={2} maxLength={140} value={form.hero_title} onChange={(e) => set("hero_title", e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="set-subtitle">Texto de apoio</Label>
          <Textarea id="set-subtitle" rows={3} maxLength={320} value={form.hero_subtitle} onChange={(e) => set("hero_subtitle", e.target.value)} className="mt-1.5" />
        </div>
      </fieldset>

      <fieldset className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-2">
        <legend className="eyebrow mb-4">Informações de atendimento</legend>
        <div className="sm:col-span-2">
          <Label htmlFor="set-info">Como funciona o atendimento</Label>
          <Textarea id="set-info" rows={2} maxLength={240} value={form.service_info} onChange={(e) => set("service_info", e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="set-hours">Dias e horários</Label>
          <Input id="set-hours" maxLength={80} value={form.service_hours} onChange={(e) => set("service_hours", e.target.value)} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="set-area">Região atendida</Label>
          <Input id="set-area" maxLength={80} value={form.service_area} onChange={(e) => set("service_area", e.target.value)} className="mt-1.5" />
        </div>
      </fieldset>

      <Button type="submit" size="lg" className="mt-8" disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar configurações"}
      </Button>
    </form>
  );
}
