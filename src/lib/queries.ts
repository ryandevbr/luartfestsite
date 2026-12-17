import { queryOptions } from "@tanstack/react-query";
import {
  fetchGallery,
  fetchPieces,
  fetchProducts,
  fetchSettings,
} from "@/services/supabaseService";

const staleTime = 60_000;

export const productsQuery = queryOptions({ queryKey: ["products"], queryFn: fetchProducts, staleTime });
export const piecesQuery = queryOptions({ queryKey: ["rental_pieces"], queryFn: fetchPieces, staleTime });
export const galleryQuery = queryOptions({ queryKey: ["event_gallery"], queryFn: fetchGallery, staleTime });
export const settingsQuery = queryOptions({ queryKey: ["store_settings"], queryFn: fetchSettings, staleTime });
