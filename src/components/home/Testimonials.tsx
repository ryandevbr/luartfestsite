import { InstagramIcon } from "@/components/BrandIcons";
import { Button } from "@/components/ui/button";

// Depoimentos demonstrativos: substituir pelos relatos reais das clientes.
const TESTIMONIALS = [
  {
    quote: "A Lu e a equipe cuidaram de cada detalhe com muito carinho. Consegui curtir a festa tranquila, sem me preocupar com nada, e a decoração ficou maravilhosa.",
    name: "Fernanda Costa",
    role: "Casamento",
  },
  {
    quote: "Fechamos a decoração e a boate dos 15 anos da minha filha com eles e foi só elogio. A pista ficou cheia até o final, todo mundo perguntou quem tinha feito.",
    name: "Renata Almeida",
    role: "Mãe de debutante",
  },
  {
    quote: "Aluguei um kit para o aniversário do meu filho e adorei o capricho. Coube certinho no carro, as peças estavam bem limpinhas e foi super fácil de montar.",
    name: "Mariana Souza",
    role: "Pegue e Monte",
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
