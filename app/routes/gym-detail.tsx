import { Link } from "react-router";
import type { Route } from "./+types/gym-detail";
import { BodyMap } from "~/components/BodyMap";
import { GymTag } from "~/components/GymBits";
import { gymById, ZONES } from "~/lib/gym";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const ex = gymById.get(params.id);
  if (!ex) throw new Response("No encontrado", { status: 404 });
  return { ex };
}

export default function GymDetail({ loaderData }: Route.ComponentProps) {
  const { ex } = loaderData;
  return (
    <article>
      <Link to="/app/gimnasio" className="text-sm font-semibold text-soft hover:text-ink">
        ← Gimnasio
      </Link>
      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <GymTag category={ex.category} />
          <h1 className="mt-1 text-4xl font-bold md:text-5xl">{ex.title}</h1>
          <p className="mt-2 text-soft">
            <b className="font-display text-xl text-ink">
              {ex.sets} x {ex.reps}
            </b>{" "}
            · pausa {ex.rest} s · {ex.load}
          </p>
        </div>
        <Link to={`/app/sesiones/nueva?tipo=gimnasio&agregar=${ex.id}`} className="btn-accent">
          Usar en una rutina
        </Link>
      </header>
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
        <div className="card">
          <BodyMap counts={Object.fromEntries(ex.zones.map((z) => [z, 3]))} className="mx-auto block h-auto w-full max-w-xs" label={`Zonas que trabaja ${ex.title}`} />
          <p className="mt-3 text-center text-sm text-soft">{ex.zones.map((z) => ZONES[z]).join(" · ")}</p>
        </div>
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="mb-2 text-xl font-bold">Cómo se hace</h2>
            <ol className="list-decimal space-y-1.5 pl-5">
              {ex.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </section>
          <section>
            <h2 className="mb-2 text-xl font-bold">Claves</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              {ex.keys.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </section>
          <p className="rounded-xl bg-pitch/10 p-4">
            <b>En la cancha:</b> {ex.use}
          </p>
          <p>
            <b>Materiales:</b> {ex.materials}
          </p>
        </div>
      </div>
    </article>
  );
}
