import { Clock, MapPin, ShieldCheck } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { StoreSettings } from "@/types/catalog";

const CONDITIONS = [
  {
    q: "Sinal para reserva",
    a: "A data e as peças ficam garantidas após a confirmação do sinal de reserva combinado no atendimento pelo WhatsApp. O saldo restante é acertado antes da retirada ou da montagem do evento.",
  },
  {
    q: "Formas de pagamento",
    a: "Aceitamos Pix, transferência bancária e cartão (com condições de parcelamento informadas na proposta do seu orçamento).",
  },
  {
    q: "Retirada e devolução (Pegue e Monte)",
    a: "A retirada e a devolução dos kits Pegue e Monte acontecem em Timóteo/MG com dia e horário combinados previamente, de acordo com a data da sua festa. As peças saem conferidas e embaladas para facilitar o transporte.",
  },
  {
    q: "Entrega e frete",
    a: "Para decorações completas, som e boate, nossa equipe cuida de todo o transporte, montagem e desmontagem. Para o Pegue e Monte, você pode retirar sem custo ou consultar disponibilidade e taxa de entrega na sua cidade.",
  },
  {
    q: "Cuidados e avaria",
    a: "Pedimos que as peças sejam devolvidas limpas de resíduos (como restos de bolo/doces) e protegidas de chuva e sol forte. Em caso de quebra, dano ou extravio de algum item, é cobrado apenas o valor de reposição ou reparo da peça.",
  },
  {
    q: "Cancelamento e remarcação",
    a: "Precisou mudar a data? Fazemos remarcação sujeita à disponibilidade da agenda quando avisada com antecedência. Em caso de cancelamento, as regras de reembolso ou crédito do sinal são informadas de forma transparente no contrato/reserva.",
  },
];

const DEFAULT_HOURS = "Segunda a sexta, 9h às 18h · Sábado, 9h às 13h";
const DEFAULT_AREA = "Timóteo, Coronel Fabriciano, Ipatinga e Vale do Aço – MG";

export function ConditionsSection({ settings }: { settings: StoreSettings }) {
  const hours = settings.service_hours?.trim() || DEFAULT_HOURS;
  const area = settings.service_area?.trim() || DEFAULT_AREA;

  return (
    <section id="condicoes" className="scroll-mt-24 border-t border-border bg-background py-20 md:py-24">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="eyebrow">Como funciona e condições</p>
            <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Transparência antes de reservar</h2>
            <p className="mt-4 text-muted-foreground">
              Atendemos com hora marcada para garantir cuidado em cada detalhe — do kit Pegue e Monte ao evento completo.
            </p>

            <dl className="mt-8 space-y-4 rounded-md border border-border bg-surface p-5 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-mauve" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-foreground">Cidade-sede e região atendida</dt>
                  <dd className="mt-0.5 text-muted-foreground">
                    Sede em <strong className="font-medium text-foreground">Timóteo/MG</strong> · Atendimento em {area}.
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-mauve" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-foreground">Horários de atendimento</dt>
                  <dd className="mt-0.5 text-muted-foreground">{hours}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mauve" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-foreground">Reserva segura</dt>
                  <dd className="mt-0.5 text-muted-foreground">
                    Todas as peças são conferidas junto com você na retirada e na devolução.
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div>
            <p className="eyebrow">Condições comerciais</p>
            <Accordion type="single" collapsible className="mt-4 w-full">
              {CONDITIONS.map((item) => (
                <AccordionItem key={item.q} value={item.q}>
                  <AccordionTrigger className="min-h-[44px] py-4 text-left text-base font-medium text-foreground">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}
