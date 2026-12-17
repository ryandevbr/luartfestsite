import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface CartEntry {
  productId: string;
  date: string;
}

interface CartContextValue {
  entries: CartEntry[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  add: (productId: string, date: string) => void;
  remove: (productId: string) => void;
  setDate: (productId: string, date: string) => void;
  clear: () => void;
  has: (productId: string) => boolean;
}

const STORAGE_KEY = "luartfest:sacola";
const CartContext = createContext<CartContextValue | null>(null);

function readStored(): CartEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((e): CartEntry[] => {
      if (!e || typeof e !== "object") return [];
      const r = e as Record<string, unknown>;
      return typeof r["productId"] === "string"
        ? [{ productId: r["productId"], date: typeof r["date"] === "string" ? r["date"] : "" }]
        : [];
    });
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    setEntries(readStored());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // armazenamento indisponível: a sacola vale só para esta visita
    }
  }, [entries, loaded]);

  const add = useCallback((productId: string, date: string) => {
    setEntries((prev) =>
      prev.some((e) => e.productId === productId)
        ? prev.map((e) => (e.productId === productId ? { productId, date: date || e.date } : e))
        : [...prev, { productId, date }],
    );
  }, []);
  const remove = useCallback((productId: string) => {
    setEntries((prev) => prev.filter((e) => e.productId !== productId));
  }, []);
  const setDate = useCallback((productId: string, date: string) => {
    setEntries((prev) => prev.map((e) => (e.productId === productId ? { productId, date } : e)));
  }, []);
  const clear = useCallback(() => setEntries([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      entries,
      isOpen,
      setOpen,
      add,
      remove,
      setDate,
      clear,
      has: (id) => entries.some((e) => e.productId === id),
    }),
    [entries, isOpen, add, remove, setDate, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart precisa estar dentro de CartProvider");
  return ctx;
}
