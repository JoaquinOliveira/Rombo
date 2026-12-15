import { Link } from "react-router";
import { Pitch } from "~/components/Pitch";
import { Wordmark } from "~/components/Logo";
import { BASE_EXERCISES } from "~/lib/base-exercises";

const hero = BASE_EXERCISES.find((e) => e.id === "base-tres2") ?? BASE_EXERCISES[0]!;

const FEATURES = [
  { t: "Tu pizarra", d: "Arrastrá jugadores, conos, arcos y flechas. Cada ejercicio que creás queda en tu biblioteca." },
  { t: "La sesión del día", d: "Elegí ejercicios, ajustá los minutos y mirá cómo repartís el tiempo." },
  { t: "Al grupo, en un toque", d: "La sesión sale lista para pegar en el grupo de WhatsApp." },
];

export default function Home() {
  return (
    <div className="min-h-dvh bg-ink text-paper">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Wordmark className="text-paper" />
        <Link to="/entrar" className="btn border border-white/25 text-paper hover:border-white/60">
          Entrar
        </Link>
      </header>
      <main className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 md:grid-cols-[1.05fr_1fr] md:pt-14">
        <div>
          <p className="eyebrow mb-4 text-orange">Para entrenadores de fútbol</p>
          <h1 className="font-display text-[clamp(56px,9vw,112px)] font-bold uppercase leading-[.9] tracking-tight">Rombo</h1>
          <p className="mt-6 max-w-xl text-xl text-paper/85">Planificá los entrenamientos de cancha y gimnasio, creá tus propios ejercicios y mandalos al grupo en un minuto.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/entrar" className="btn-accent">
              Empezar gratis
            </Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl shadow-2xl shadow-black/40">
          <Pitch diagram={hero.diagram} className="block h-auto w-full" label={`Diagrama: ${hero.title}`} />
        </div>
      </main>
      <section className="bg-paper text-ink">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.t} className="border-t-4 border-ink pt-5">
              <h2 className="text-2xl font-bold">{f.t}</h2>
              <p className="mt-2 text-soft">{f.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
