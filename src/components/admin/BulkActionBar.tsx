import { CheckSquare, Loader2, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  selectedCount: number;
  isAllSelected: boolean;
  deleting: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onDelete: () => void;
}

export function BulkActionBar({
  selectedCount,
  isAllSelected,
  deleting,
  onToggleAll,
  onClear,
  onDelete,
}: Props) {
  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Ações em lote"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/35 bg-accent/60 px-4 py-3"
    >
      <p className="text-sm font-semibold text-primary">
        {selectedCount} {selectedCount === 1 ? "item selecionado" : "itens selecionados"}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={deleting} onClick={onToggleAll}>
          {isAllSelected ? (
            <>
              <Square className="size-3.5" /> Desmarcar todos
            </>
          ) : (
            <>
              <CheckSquare className="size-3.5" /> Selecionar todos
            </>
          )}
        </Button>

        <Button type="button" variant="ghost" size="sm" disabled={deleting} onClick={onClear}>
          Cancelar
        </Button>

        <Button type="button" variant="destructive" size="sm" disabled={deleting} onClick={onDelete}>
          {deleting ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Excluindo…
            </>
          ) : (
            <>
              <Trash2 className="size-3.5" /> Excluir selecionados ({selectedCount})
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
