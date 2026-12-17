import { InstagramIcon } from "@/components/BrandIcons";
import { Button } from "@/components/ui/button";

// Depoimentos demonstrativos: substituir pelos relatos reais das clientes.
const TESTIMONIALS = [
  {
    quote: "Entrei no salão e chorei antes mesmo da cerimônia. Cada arranjo estava exatamente como a gente tinha sonhado.",
    name: "Camila R.",
    role: "Noiva",
  },
  {
    quote: "Minha filha queria um cenário para fotos e ganhou uma festa inteira com a cara dela. As amigas não paravam de postar.",
    name: "Patrícia M.",
    role: "Mãe de debutante",
  },
  {
    quote: "Retirei o kit de manhã, montei em uma hora e a mesa ficou linda. Tudo conferido, limpo e fácil de transportar.",
    name: "Juliana S.",
    role: "Cliente Pegue e Monte",
  },
];

export function Testimonials({ instagram }: { instagram: string }) {
  return (
    <section className="bg-surface py-20 md:py-28">
      <div className="container-page">
        <p className="eyebrow">Quem celebrou com a gente</p>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="border-t border-border pt-6">
              <blockquote className="font-display text-2xl italic leading-snug text-primary">“{t.quote}”</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-semibold text-foreground">{t.name}</span>
                <span className="text-muted-foreground"> · {t.role}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-20 grid items-center gap-6 rounded-md bg-primary px-6 py-10 text-primary-foreground sm:px-12 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className="eyebrow text-blush">Instagram</p>
            <p className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
              Bastidores e montagens toda semana em @{instagram}
            </p>
          </div>
          <Button asChild variant="blush" size="xl">
            <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer">
              <InstagramIcon className="size-4" /> Seguir @{instagram}
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
