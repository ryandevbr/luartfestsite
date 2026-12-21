import { createFileRoute } from "@tanstack/react-router";

// Fallback de compatibilidade: redireciona URLs legadas /api/public/media/*
// diretamente para a URL pública do bucket "media" no Supabase Storage.
const SAFE_PATH = /^(kits|pecas|galeria|hero|temas|montagens)\/[a-zA-Z0-9-]+\.[a-z0-9]{2,5}$/;

export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = params._splat ?? "";
        if (!SAFE_PATH.test(path)) return new Response("Not found", { status: 404 });

        const base = (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"])?.replace(/\/+$/, "");
        if (!base) return new Response("Not configured", { status: 503 });

        return Response.redirect(`${base}/storage/v1/object/public/media/${path}`, 302);
      },
    },
  },
});
