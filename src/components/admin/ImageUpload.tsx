import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ALLOWED_IMAGE_TYPES, uploadImage } from "@/services/supabaseService";

interface Props {
  folder: "kits" | "pecas" | "galeria" | "hero" | "temas";
  multiple?: boolean;
  label: string;
  onUploaded: (urls: string[]) => void;
  /** Transformação opcional aplicada antes do upload (ex.: remoção automática de fundo). */
  transformFile?: (file: File, setStatus: (label: string) => void) => Promise<File>;
  disabled?: boolean;
  className?: string;
}

/** Botão de envio de fotos: sobe os arquivos e devolve os endereços prontos para salvar. */
export function ImageUpload({
  folder,
  multiple = false,
  label,
  onUploaded,
  transformFile,
  disabled = false,
  className = "",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [statusLabel, setStatusLabel] = useState("Enviando…");

  const handle = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setStatusLabel("Enviando foto…");
    const urls: string[] = [];
    try {
      for (const file of Array.from(files)) {
        try {
          let readyFile = file;
          if (transformFile) {
            readyFile = await transformFile(file, setStatusLabel);
          }
          setStatusLabel("Enviando foto…");
          urls.push(await uploadImage(readyFile, folder));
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
      setStatusLabel("Enviando…");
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
        disabled={busy || disabled}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-mauve/60 bg-background px-3 py-4 text-center text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-wait disabled:opacity-60 ${className}`}
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
        {busy ? statusLabel : label}
      </button>
    </>
  );
}
