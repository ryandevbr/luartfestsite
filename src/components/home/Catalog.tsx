import { useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { ArrowDownRight, CalendarDays, MessageCircle, PackageCheck, Undo2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/BrandIcons";
import { FilterTabs } from "@/components/home/FilterTabs";
import { KitCard } from "@/components/home/KitCard";
import { KitDetailDialog } from "@/components/home/KitDetailDialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { KIT_CATEGORIES } from "@/config/store.config";
import { buildCategoryInquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import type { Product, RentalPiece } from "@/types/catalog";

const route = getRouteApi("/");

const STEPS = [
  { icon: CalendarDays, title: "Escolha o kit e a data", text: "Veja as fotos, os itens inclusos e informe o dia da sua festa." },
  { icon: MessageCircle, title: "Consulte a disponibilidade", text: "A mensagem vai pronta para o nosso WhatsApp, com kit, código e data." },
  { icon: PackageCheck, title: "Retire no dia combinado", text: "As peças saem conferidas e embaladas para o transporte." },
  { icon: Undo2, title: "Devolva após a festa", text: "Entregue as peças no horário combinado, do jeito que recebeu." },
];

const FAQ = [
  {
    q: "O kit cabe em um carro de passeio?",
    a: "Os painéis e arcos são desmontáveis e os cilindros encaixam uns nos outros, pensando no transporte em carro de passeio. As medidas de cada peça aparecem no botão (?) ao lado do item — na dúvida, confirme com a gente pelo WhatsApp antes de retirar.",
  },
  {
    q: "Qual é o prazo de retirada e devolução?",
    a: "Os dias e horários de retirada e devolução são combinados pelo WhatsApp na confirmação da reserva, de acordo com a data do seu evento.",
  },
  {
    q: "Balões, doces e bolo estão inclusos?",
    a: "Não. O kit inclui exatamente as peças listadas em “Itens inclusos no Kit”. Balões, doces, bolo e flores naturais ficam por sua conta — a observação de cada kit avisa o que é à parte.",
  },
  {
    q: "Como faço para reservar a minha data?",
    a: "Escolha o kit, informe a data e envie a consulta pelo WhatsApp. Com a disponibilidade confirmada, passamos as condições para garantir a reserva.",
  },
];

interface Props {
  products: Product[];
  pieces: RentalPiece[];
  phone: string;
}

export function Catalog({ products, pieces, phone }: Props) {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);

  const active = KIT_CATEGORIES.find((c) => c === search.kits) ?? "Todos";
  const visible = active === "Todos" ? products : products.filter((p) => p.category === active);
  const openKit = products.find((p) => p.id === openId) ?? null;

  return (
    <section id="pegue-e-monte" className="bg-surface py-20 md:py-28">
      <div className="container-page">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow">Locação Pegue e Monte</p>
            <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Kits prontos para você montar a festa em casa</h2>
            <p className="mt-4 text-muted-foreground">
              Escolha o tema, confira peça por peça o que vem no kit e consulte a data direto no WhatsApp.
            </p>
          </div>
          <Link
            to="/"
            hash="monte-seu-kit"
            className="inline-flex shrink-0 items-center gap-1.5 self-start border-b border-primary/40 pb-1 text-sm font-medium text-primary transition-colors hover:border-primary md:self-end"
          >
            Ou monte do seu jeito <ArrowDownRight className="size-4" />
          </Link>
        </div>

        <FilterTabs
          label="Filtrar kits por tema"
          className="mt-10"
          fadeFromClass="from-surface"
          options={["Todos", ...KIT_CATEGORIES]}
          active={active}
          onChange={(value) =>
            void navigate({
              to: ".",
              search: (prev) => {
                const { kits: _omit, ...rest } = prev;
                return value === "Todos" ? rest : { ...rest, kits: value };
              },
              replace: true,
              resetScroll: false,
            })
          }
        />

        {visible.length > 0 ? (
          <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-12">
            {visible.map((kit) => (
              <div
                key={kit.id}
                className="flex w-full max-w-[380px] sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] [&>article]:w-full"
              >
                <KitCard kit={kit} onOpen={() => setOpenId(kit.id)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center gap-4 rounded-md border border-dashed border-border px-6 py-12 text-center">
            <p className="max-w-md text-muted-foreground">
              Ainda não cadastramos kits nesta categoria por aqui, mas podemos montar uma opção sob medida para você.
            </p>
            <Button asChild variant="whatsapp" size="lg" className="min-h-[44px] whitespace-normal">
              <a
                href={whatsappUrl(phone, buildCategoryInquiryMessage("kits", active))}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon />{" "}
                {active === "Todos"
                  ? "Consultar disponibilidade de kits no WhatsApp"
                  : `Consultar disponibilidade para ${active} no WhatsApp`}
              </a>
            </Button>
          </div>
        )}

        <div className="mt-24">
          <p className="eyebrow">Como funciona o Pegue e Monte</p>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative border-t border-border pt-6">
                <span className="font-display text-5xl text-blush">{i + 1}</span>
                <step.icon className="absolute right-0 top-6 size-5 text-mauve" />
                <h3 className="mt-3 text-2xl">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-20 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Dúvidas frequentes</p>
            <h3 className="mt-4 text-3xl sm:text-4xl">Antes de reservar</h3>
          </div>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((item) => (
              <AccordionItem key={item.q} value={item.q}>
                <AccordionTrigger className="py-5 text-left text-base font-medium text-foreground">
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

      <KitDetailDialog kit={openKit} pieces={pieces} phone={phone} onClose={() => setOpenId(null)} />
    </section>
  );
}
