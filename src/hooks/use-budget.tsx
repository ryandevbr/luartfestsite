import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { BudgetService, EventType } from "@/config/store.config";

interface BudgetContextValue {
  eventType: EventType | null;
  services: BudgetService[];
  setEventType: (type: EventType) => void;
  toggleService: (service: BudgetService) => void;
  /** Pré-seleciona opções no montador e leva a pessoa até ele. */
  preselect: (options: { eventType?: EventType; services?: BudgetService[] }) => void;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [services, setServices] = useState<BudgetService[]>([]);

  const toggleService = useCallback((service: BudgetService) => {
    setServices((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service],
    );
  }, []);

  const preselect = useCallback<BudgetContextValue["preselect"]>((options) => {
    if (options.eventType) setEventType(options.eventType);
    const add = options.services;
    if (add) setServices((prev) => [...prev, ...add.filter((s) => !prev.includes(s))]);
    document.getElementById("orcamento")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const value = useMemo(
    () => ({ eventType, services, setEventType, toggleService, preselect }),
    [eventType, services, toggleService, preselect],
  );
  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error("useBudget precisa estar dentro de BudgetProvider");
  return ctx;
}
