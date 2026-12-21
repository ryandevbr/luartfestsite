import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ALLOWED_IMAGE_TYPES, uploadImage } from "@/services/supabaseService";

interface Props {
  folder: "kits" | "pecas" | "galeria" | "hero" | "temas";
  multiple?: boolean;
  label: string;
  onUploaded: (urls: string[]) => void;
  className?: string;
}

/** Botão de envio de fotos: sobe os arquivos e devolve os endereços prontos para salvar. */
export function ImageUpload({ folder, multiple = false, label, onUploaded, className = "" }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handle = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    const urls: string[] = [];
    try {
      for (const file of Array.from(files)) {
        try {
          urls.push(await uploadImage(file, folder));
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          toast.error(`Não foi possível enviar “${file.name}”.`, {
            description: message || "Tente novamente em instantes.",
          });
        }
      }
      if (urls.length > 0) onUploaded(urls);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        multiple={multiple}
        className="sr-only"
        aria-label={label}
        onChange={(e) => void handle(e.target.files)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-mauve/60 bg-background px-3 py-4 text-center text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-wait ${className}`}
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
        {busy ? "Enviando…" : label}
      </button>
    </>
  );
}
