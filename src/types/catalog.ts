export type PieceShape =
  | "image"
  | "painel_romano"
  | "painel_redondo"
  | "cilindro_g"
  | "cilindro_m"
  | "cilindro_p"
  | "tapete";

/** Peça avulsa do acervo, reutilizável em vários kits e no montador interativo. */
export interface RentalPiece {
  id: string;
  name: string;
  category: string;
  image_url?: string | null;
  notes?: string | null;
  unit_price: number;
  builder_enabled: boolean;
  piece_shape: PieceShape;
  default_width_pct: number;
  layer_order: number;
  colors: string[];
  is_neutral: boolean;
}

/** Tema disponível no Montador Interativo Pegue e Monte. */
export interface PegueMonteTheme {
  id: string;
  name: string;
  category: string;
  panel_image_url?: string | null;
  palette_colors: string[];
  theme_price: number;
  active: boolean;
  sort_order: number;
}

/** Item incluso em um kit: referência a uma peça do acervo + quantidade. */
export interface KitItem {
  piece_id?: string | null;
  name: string;
  quantity: number;
  image_url?: string | null;
  notes?: string | null;
}

/** Kit Pegue e Monte. */
export interface Product {
  id: string;
  name: string;
  sku_code: string;
  category: string;
  description: string;
  price: number;
  sale_price?: number | null;
  images: string[];
  image_url?: string | null;
  kit_items: KitItem[];
  sort_order?: number;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  category: string;
  image_url: string;
  event_date?: string | null;
}

export interface StoreSettings {
  whatsapp: string;
  instagram: string;
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  hero_image_url?: string | null;
  builder_bg_url?: string | null;
  service_images?: Record<string, string> | null;
  service_info: string;
  service_hours: string;
  service_area: string;
}

export type ProductInput = Omit<Product, "id">;
export type RentalPieceInput = Omit<RentalPiece, "id">;
export type GalleryPhotoInput = Omit<GalleryPhoto, "id">;
export type PegueMonteThemeInput = Omit<PegueMonteTheme, "id">;
