import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { todayIso } from "@/components/CartSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BUDGET_SERVICES, EVENT_TYPES } from "@/config/store.config";
import { useBudget } from "@/hooks/use-budget";
import { buildBudgetMessage, whatsappUrl } from "@/lib/whatsapp";

const SERVICE_HINTS: Record<(typeof BUDGET_SERVICES)[number], string> = {
  "Decoração Completa": "Projeto, montagem e desmontagem",
  "Pegue e Monte": "Kits para você mesma montar",
  Cerimonial: "Assessoria e condução do dia",
  "Som Ambiente": "Cerimônia, jantar e microfones",
  "Boate & Iluminação": "Pista, luzes e som de festa",
};

type Errors = Partial<Record<"eventType" | "services" | "name" | "city" | "guests", string>>;

function StepTitle({ n, children, required = false }: { n: number; children: string; required?: boolean }) {
  return (
    <legend className="flex items-baseline gap-3">
      <span className="font-display text-3xl text-mauve">{n}</span>
      <span className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">
        {children}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
    </legend>
  );
}

export function BudgetBuilder({ phone }: { phone: string }) {
  const { eventType, services, setEventType, toggleService } = useBudget();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [city, setCity] = useState("");
  const [guests, setGuests] = useState("");
  const [theme, setTheme] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!eventType) next.eventType = "Escolha o tipo de evento.";
    if (services.length === 0) next.services = "Escolha pelo menos um serviço.";
    if (!name.trim()) next.name = "Informe seu nome.";
    if (!city.trim()) next.city = "Informe a cidade ou o local.";
    const guestCount = Number(guests);
    if (!guests || !Number.isInteger(guestCount) || guestCount < 1 || guestCount > 5000) {
      next.guests = "Informe a quantidade estimada de convidados.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !eventType) return;
    window.open(
      whatsappUrl(
        phone,
        buildBudgetMessage({
          eventType,
          services,
          theme: theme.trim().slice(0, 120),
          notes: notes.trim().slice(0, 500),
          name: name.trim().slice(0, 80),
          date,
          city: city.trim().slice(0, 120),
          guests: String(guestCount),
        }),
      ),
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <section id="orcamento" className="scroll-mt-24 bg-surface py-20 md:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">Monte seu orçamento</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Três passos e a conversa já começa adiantada</h2>
          <p className="mt-4 text-muted-foreground">
            Combine os serviços que fazem sentido para o seu evento. A gente recebe tudo organizado no WhatsApp e
            responde com a proposta.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Campos marcados com <span className="font-semibold text-destructive">*</span> são obrigatórios.
          </p>
        </div>

        <form onSubmit={submit} noValidate className="space-y-10 rounded-md border border-border bg-background p-6 sm:p-9">
          <fieldset>
            <StepTitle n={1} required>Tipo de evento</StepTitle>
            <div className="mt-4 flex flex-wrap gap-2">
              {EVENT_TYPES.map((type) => {
                const selected = eventType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setEventType(type);
                      setErrors((prev) => ({ ...prev, eventType: "" }));
                    }}
                    className={`min-h-[44px] cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface text-foreground hover:border-primary"
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
            {errors.eventType && <p role="alert" className="mt-2 text-xs text-destructive">{errors.eventType}</p>}
          </fieldset>

          <fieldset>
            <StepTitle n={2} required>Serviços desejados</StepTitle>
            <p className="mt-1 text-xs text-muted-foreground">Pode marcar mais de um.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {BUDGET_SERVICES.map((service) => {
                const selected = services.includes(service);
                return (
                  <button
                    key={service}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      toggleService(service);
                      setErrors((prev) => ({ ...prev, services: "" }));
                    }}
                    className={`grid min-h-[44px] cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-4 text-left transition-colors ${
                      selected ? "border-primary bg-accent" : "border-border bg-surface hover:border-primary"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{service}</span>
                      <span className="block text-xs text-muted-foreground">{SERVICE_HINTS[service]}</span>
                    </span>
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                        selected ? "border-primary bg-primary text-primary-foreground" : "border-mauve"
                      }`}
                    >
                      {selected && <Check className="size-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.services && <p role="alert" className="mt-2 text-xs text-destructive">{errors.services}</p>}
          </fieldset>

          <fieldset>
            <StepTitle n={3}>Detalhes</StepTitle>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="budget-name">
                  Seu nome <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="budget-name"
                  autoComplete="name"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  className="mt-1.5 h-11 bg-surface"
                />
                {errors.name && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.name}</p>}
              </div>
              <div>
                <Label htmlFor="budget-date">Data prevista</Label>
                <Input id="budget-date" type="date" min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} className="mt-1.5 h-11 bg-surface" />
                <p className="mt-1.5 text-xs text-muted-foreground">Se ainda não tiver, deixe em branco.</p>
              </div>
              <div>
                <Label htmlFor="budget-city">
                  Cidade / Local <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="budget-city"
                  placeholder="Ex.: Timóteo, Ipatinga, Fabriciano"
                  maxLength={120}
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setErrors((prev) => ({ ...prev, city: "" }));
                  }}
                  aria-invalid={Boolean(errors.city)}
                  className="mt-1.5 h-11 bg-surface"
                />
                {errors.city && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.city}</p>}
              </div>
              <div>
                <Label htmlFor="budget-guests">
                  Estimativa de convidados <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="budget-guests"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5000}
                  value={guests}
                  onChange={(e) => {
                    setGuests(e.target.value);
                    setErrors((prev) => ({ ...prev, guests: "" }));
                  }}
                  aria-invalid={Boolean(errors.guests)}
                  className="mt-1.5 h-11 bg-surface"
                />
                {errors.guests && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.guests}</p>}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="budget-theme">Tema desejado (opcional)</Label>
                <Input
                  id="budget-theme"
                  maxLength={120}
                  placeholder="Ex.: Jardim Encantado, Clássico Marsala, Safari Baby"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  className="mt-1.5 h-11 bg-surface"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="budget-notes">Observações (opcional)</Label>
                <Textarea
                  id="budget-notes"
                  rows={3}
                  maxLength={500}
                  placeholder="Conte detalhes como horário, paleta de cores ou se precisa de som e iluminação."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1.5 bg-surface"
                />
              </div>
            </div>
          </fieldset>

          <Button type="submit" variant="whatsapp" size="xl" className="min-h-[44px] w-full whitespace-normal">
            <WhatsAppIcon /> Solicitar Orçamento no WhatsApp
          </Button>
        </form>
      </div>
    </section>
  );
}
