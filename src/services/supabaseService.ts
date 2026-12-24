// Acesso aos dados do catálogo. As leituras caem automaticamente nos dados locais
// quando o banco de dados não está configurado ou não responde.
import { storeConfig } from "@/config/store.config";
import { localGallery, localPieces, localProducts, localThemes } from "@/data/local-data";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type {
  GalleryPhoto,
  GalleryPhotoInput,
  KitItem,
  PegueMonteTheme,
  PegueMonteThemeInput,
  PieceShape,
  Product,
  ProductInput,
  RentalPiece,
  RentalPieceInput,
  StoreSettings,
} from "@/types/catalog";

export const MEDIA_BUCKET = "media";
const LEGACY_MEDIA_PREFIX = /^\/?api\/public\/media\//;

function getSupabaseBaseUrl(): string {
  const url =
    import.meta.env["VITE_SUPABASE_URL"] ||
    (typeof process !== "undefined" ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"] : undefined);
  return (url ?? "").replace(/\/+$/, "");
}

/**
 * Converte caminhos legados (`/api/public/media/...` ou `api/public/media/...`)
 * para a URL pública direta do bucket `media` no Supabase Storage.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (LEGACY_MEDIA_PREFIX.test(trimmed)) {
    const storagePath = trimmed.replace(LEGACY_MEDIA_PREFIX, "").replace(/^\/+/, "");
    const base = getSupabaseBaseUrl();
    if (base) {
      return `${base}/storage/v1/object/public/${MEDIA_BUCKET}/${storagePath}`;
    }
    return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath).data.publicUrl;
  }
  return trimmed;
}

export const localSettings: StoreSettings = {
  whatsapp: storeConfig.whatsapp,
  instagram: storeConfig.instagram,
  hero_eyebrow: storeConfig.texts.heroEyebrow,
  hero_title: storeConfig.texts.heroTitle,
  hero_subtitle: storeConfig.texts.heroSubtitle,
  hero_image_url: null,
  builder_bg_url: null,
  service_images: null,
  service_info: storeConfig.texts.serviceInfo,
  service_hours: storeConfig.texts.serviceHours,
  service_area: storeConfig.texts.serviceArea,
};

export function isSupabaseConfigured(): boolean {
  const url =
    import.meta.env["VITE_SUPABASE_URL"] ||
    (typeof process !== "undefined" ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"] : undefined);
  const key =
    import.meta.env["VITE_SUPABASE_ANON_KEY"] ||
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    (typeof process !== "undefined"
      ? process.env["SUPABASE_ANON_KEY"] ||
        process.env["SUPABASE_PUBLISHABLE_KEY"] ||
        process.env["VITE_SUPABASE_ANON_KEY"] ||
        process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined);
  return Boolean(url && key);
}

async function runRead<T>(label: string, fallback: T, read: () => Promise<T>): Promise<T> {
  if (!isSupabaseConfigured()) {
    console.error(
      `[catalog] ${label}: Supabase não configurado (verifique VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).`,
    );
    return fallback;
  }
  try {
    return await read();
  } catch (error) {
    console.error(`[catalog] Erro ao consultar ${label} no Supabase:`, error);
    throw error;
  }
}

const VALID_SHAPES: readonly PieceShape[] = [
  "image",
  "painel_romano",
  "painel_redondo",
  "cilindro_g",
  "cilindro_m",
  "cilindro_p",
  "tapete",
];

function parsePieceShape(value: unknown): PieceShape {
  return typeof value === "string" && VALID_SHAPES.includes(value as PieceShape)
    ? (value as PieceShape)
    : "image";
}

function parsePaletteColors(value: unknown): string[] {
  if (!Array.isArray(value)) return ["#E5CFD2", "#9E7F85", "#5A323A"];
  const colors = value.filter((c): c is string => typeof c === "string" && c.trim().length > 0);
  return colors.length > 0 ? colors : ["#E5CFD2", "#9E7F85", "#5A323A"];
}

function parseServiceImages(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "string" && raw.trim()) {
      const resolved = resolveMediaUrl(raw);
      if (resolved) out[key] = resolved;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function parseKitItems(value: unknown): KitItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw): KitItem[] => {
    if (!raw || typeof raw !== "object") return [];
    const r = raw as Record<string, unknown>;
    const name = typeof r["name"] === "string" ? r["name"] : "";
    if (!name) return [];
    const quantity = Number(r["quantity"]);
    return [
      {
        name,
        quantity: Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1,
        piece_id: typeof r["piece_id"] === "string" ? r["piece_id"] : null,
        image_url: typeof r["image_url"] === "string" && r["image_url"] ? resolveMediaUrl(r["image_url"]) : null,
        notes: typeof r["notes"] === "string" ? r["notes"] : null,
      },
    ];
  });
}

// ---------- Leituras públicas ----------

export function fetchProducts(): Promise<Product[]> {
  return runRead("kits (products)", localProducts, async () => {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[supabaseService] fetchProducts error:", error);
      throw error;
    }
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      sku_code: row.sku_code,
      category: row.category,
      description: row.description,
      price: Number(row.price),
      sale_price: row.sale_price === null ? null : Number(row.sale_price),
      images: (row.images ?? []).map((u) => resolveMediaUrl(u)).filter(Boolean),
      image_url: row.image_url ? resolveMediaUrl(row.image_url) : null,
      kit_items: parseKitItems(row.kit_items),
      sort_order: row.sort_order,
    }));
  });
}

export function fetchPieces(): Promise<RentalPiece[]> {
  return runRead("acervo (rental_pieces)", localPieces, async () => {
    const { data, error } = await supabase
      .from("rental_pieces")
      .select(
        "id, name, category, image_url, notes, unit_price, builder_enabled, piece_shape, default_width_pct, layer_order, colors, is_neutral",
      )
      .order("category", { ascending: true })
      .order("name", { ascending: true });
    if (error) {
      console.error("[supabaseService] fetchPieces error:", error);
      throw error;
    }
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      image_url: row.image_url ? resolveMediaUrl(row.image_url) : null,
      notes: row.notes,
      unit_price: Number(row.unit_price ?? 0),
      builder_enabled: row.builder_enabled ?? true,
      piece_shape: parsePieceShape(row.piece_shape),
      default_width_pct: Number(row.default_width_pct ?? 12),
      layer_order: Number(row.layer_order ?? 40),
      colors: Array.isArray(row.colors)
        ? row.colors.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        : [],
      is_neutral: Boolean(row.is_neutral),
    }));
  });
}

export function fetchThemes(): Promise<PegueMonteTheme[]> {
  return runRead("temas (pegue_monte_themes)", localThemes, async () => {
    const { data, error } = await supabase
      .from("pegue_monte_themes")
      .select("id, name, category, panel_image_url, palette_colors, theme_price, active, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[supabaseService] fetchThemes error:", error);
      throw error;
    }
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      panel_image_url: row.panel_image_url ? resolveMediaUrl(row.panel_image_url) : null,
      palette_colors: parsePaletteColors(row.palette_colors),
      theme_price: Number(row.theme_price ?? 0),
      active: row.active ?? true,
      sort_order: Number(row.sort_order ?? 0),
    }));
  });
}

export function fetchGallery(): Promise<GalleryPhoto[]> {
  return runRead("galeria (event_gallery)", localGallery, async () => {
    const { data, error } = await supabase
      .from("event_gallery")
      .select("id, title, category, image_url, event_date")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true });
    if (error) {
      console.error("[supabaseService] fetchGallery error:", error);
      throw error;
    }
    return (data ?? []).map((row) => ({
      ...row,
      image_url: resolveMediaUrl(row.image_url),
    }));
  });
}

export function fetchSettings(): Promise<StoreSettings> {
  return runRead("configurações (store_settings)", localSettings, async () => {
    const { data, error } = await supabase
      .from("store_settings")
      .select(
        "whatsapp, instagram, hero_eyebrow, hero_title, hero_subtitle, hero_image_url, builder_bg_url, service_images, service_info, service_hours, service_area",
      )
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      console.error("[supabaseService] fetchSettings error:", error);
      throw error;
    }
    if (!data) return localSettings;
    return {
      ...data,
      hero_image_url: data.hero_image_url ? resolveMediaUrl(data.hero_image_url) : null,
      builder_bg_url: data.builder_bg_url ? resolveMediaUrl(data.builder_bg_url) : null,
      service_images: parseServiceImages(data.service_images),
    };
  });
}

// ---------- Escritas (somente administradores; o banco recusa as demais contas) ----------

function productRow(input: ProductInput) {
  return {
    name: input.name,
    sku_code: input.sku_code,
    category: input.category,
    description: input.description,
    price: input.price,
    sale_price: input.sale_price ?? null,
    images: input.images,
    image_url: input.images[0] ?? null,
    kit_items: input.kit_items as unknown as NonNullable<Json>,
    sort_order: input.sort_order ?? 0,
  };
}

export async function createProduct(input: ProductInput): Promise<void> {
  const { error } = await supabase.from("products").insert(productRow(input));
  if (error) throw error;
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  const { error } = await supabase.from("products").update(productRow(input)).eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteProductsBulk(
  ids: string[],
  imageUrls: (string | null | undefined)[] = [],
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("products").delete().in("id", ids);
  if (error) throw error;
  await removeImagesBulk(imageUrls);
}

function pieceRow(input: RentalPieceInput) {
  return {
    name: input.name,
    category: input.category,
    image_url: input.image_url ?? null,
    notes: input.notes ?? null,
    unit_price: input.unit_price,
    builder_enabled: input.builder_enabled,
    piece_shape: input.piece_shape,
    default_width_pct: input.default_width_pct,
    layer_order: input.layer_order,
    colors: input.colors,
    is_neutral: input.is_neutral,
  };
}

export async function createPiece(input: RentalPieceInput): Promise<void> {
  const { error } = await supabase.from("rental_pieces").insert(pieceRow(input));
  if (error) throw error;
}

export async function updatePiece(id: string, input: RentalPieceInput): Promise<void> {
  const { error } = await supabase.from("rental_pieces").update(pieceRow(input)).eq("id", id);
  if (error) throw error;
}

export async function deletePiece(id: string): Promise<void> {
  const { error } = await supabase.from("rental_pieces").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteRentalPiecesBulk(
  ids: string[],
  imageUrls: (string | null | undefined)[] = [],
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("rental_pieces").delete().in("id", ids);
  if (error) throw error;
  await removeImagesBulk(imageUrls);
}

function themeRow(input: PegueMonteThemeInput) {
  return {
    name: input.name,
    category: input.category,
    panel_image_url: input.panel_image_url ?? null,
    palette_colors: input.palette_colors,
    theme_price: input.theme_price,
    active: input.active,
    sort_order: input.sort_order,
  };
}

export async function createTheme(input: PegueMonteThemeInput): Promise<void> {
  const { error } = await supabase.from("pegue_monte_themes").insert(themeRow(input));
  if (error) throw error;
}

export async function updateTheme(id: string, input: PegueMonteThemeInput): Promise<void> {
  const { error } = await supabase.from("pegue_monte_themes").update(themeRow(input)).eq("id", id);
  if (error) throw error;
}

export async function deleteTheme(id: string): Promise<void> {
  const { error } = await supabase.from("pegue_monte_themes").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteThemesBulk(
  ids: string[],
  imageUrls: (string | null | undefined)[] = [],
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("pegue_monte_themes").delete().in("id", ids);
  if (error) throw error;
  await removeImagesBulk(imageUrls);
}

export async function createGalleryPhoto(input: GalleryPhotoInput): Promise<void> {
  const { error } = await supabase.from("event_gallery").insert({
    title: input.title,
    category: input.category,
    image_url: input.image_url,
    event_date: input.event_date ?? null,
  });
  if (error) throw error;
}

export async function deleteGalleryPhoto(photo: GalleryPhoto): Promise<void> {
  const { error } = await supabase.from("event_gallery").delete().eq("id", photo.id);
  if (error) throw error;
  await removeImage(photo.image_url);
}

export async function saveSettings(input: StoreSettings): Promise<void> {
  const cleanServiceImages = parseServiceImages(input.service_images);
  const { error } = await supabase
    .from("store_settings")
    .upsert({
      id: 1,
      whatsapp: input.whatsapp,
      instagram: input.instagram,
      hero_eyebrow: input.hero_eyebrow,
      hero_title: input.hero_title,
      hero_subtitle: input.hero_subtitle,
      hero_image_url: input.hero_image_url ?? null,
      builder_bg_url: input.builder_bg_url ?? null,
      service_images: (cleanServiceImages ?? {}) as unknown as Json,
      service_info: input.service_info,
      service_hours: input.service_hours,
      service_area: input.service_area,
      updated_at: new Date().toISOString(),
    });
  if (error) throw error;
}

// ---------- Fotos ----------

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1920;
const IMAGE_QUALITY = 0.85;

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function decodeImageSource(
  file: File,
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      close: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Falha ao decodificar imagem."));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function extensionForMime(mime: string, fallbackName: string): string {
  if (mime === "image/webp") return "webp";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  return (fallbackName.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
}

/**
 * Redimensiona proporcionalmente (máx. 1920px no maior lado) e comprime para WebP (ou JPEG)
 * antes do envio. Em caso de falha ou se o arquivo final ficar maior, retorna o original.
 */
export async function optimizeImageForUpload(file: File): Promise<File> {
  if (typeof document === "undefined") return file;

  let source: Awaited<ReturnType<typeof decodeImageSource>> | null = null;
  try {
    source = await decodeImageSource(file);
    const { width, height } = source;
    if (!width || !height) return file;

    const maxSide = Math.max(width, height);
    const scale = maxSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / maxSide : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    source.draw(ctx, targetW, targetH);

    // Preserva o canal alfa de PNG/WebP: nunca converte imagens com transparência para JPEG.
    const mayHaveAlpha = file.type === "image/png" || file.type === "image/webp";
    let blob = await canvasToBlob(canvas, "image/webp", IMAGE_QUALITY);
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, mayHaveAlpha ? "image/png" : "image/jpeg", IMAGE_QUALITY);
    }
    if (!blob || blob.size >= file.size) return file;

    const ext = extensionForMime(blob.type, file.name);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "imagem";
    return new File([blob], `${baseName}.${ext}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    source?.close();
  }
}

/** Envia uma foto para o bucket "media" e devolve a URL pública completa do Supabase Storage. */
export async function uploadImage(
  file: File,
  folder: "kits" | "pecas" | "galeria" | "hero" | "temas",
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Envie fotos em JPG, PNG ou WebP.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("A foto precisa ter no máximo 30 MB.");
  }

  const readyFile = await optimizeImageForUpload(file);
  const contentType = readyFile.type || file.type;
  const ext = extensionForMime(contentType, readyFile.name);
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, readyFile, { contentType, cacheControl: "31536000" });
  if (error) {
    console.error("[supabaseService] uploadImage error:", error);
    throw error;
  }
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** Envia a imagem PNG gerada pelo montador interativo para `montagens/` e retorna a URL pública. */
export async function uploadMontageSnapshot(blob: Blob): Promise<string> {
  const path = `montagens/${Date.now()}-${crypto.randomUUID()}.png`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: "image/png", cacheControl: "31536000" });
  if (error) {
    console.error("[supabaseService] uploadMontageSnapshot error:", error);
    throw error;
  }
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function extractStoragePath(url: string): string | null {
  if (LEGACY_MEDIA_PREFIX.test(url)) {
    return url.replace(LEGACY_MEDIA_PREFIX, "").replace(/^\/+/, "");
  }
  const publicMarker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const idx = url.indexOf(publicMarker);
  if (idx !== -1) {
    return url.slice(idx + publicMarker.length).split("?")[0] ?? null;
  }
  return null;
}

/** Remove do armazenamento uma foto enviada pelo painel (ignora fotos demonstrativas). */
export async function removeImage(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const storagePath = extractStoragePath(url);
  if (!storagePath) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([storagePath]);
  if (error) console.error("[catalog] não foi possível remover a foto", error);
}

/** Remove várias fotos do armazenamento de uma vez, ignorando falhas para não travar exclusões. */
export async function removeImagesBulk(urls: (string | null | undefined)[]): Promise<void> {
  const paths = Array.from(
    new Set(
      urls
        .map((url) => (url ? extractStoragePath(url) : null))
        .filter((p): p is string => Boolean(p)),
    ),
  );
  if (paths.length === 0) return;
  try {
    const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    if (error) console.error("[catalog] não foi possível remover parte das fotos", error);
  } catch (err) {
    console.error("[catalog] erro ao limpar fotos em lote", err);
  }
}
