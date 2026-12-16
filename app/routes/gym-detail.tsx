import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/gym-detail";
import { BackLink } from "~/components/BackLink";
import { BodyMap } from "~/components/BodyMap";
import { GymTag } from "~/components/GymBits";
import { gymById, isCustomGym, ZONES } from "~/lib/gym";
import { ensureGym, getStore } from "~/lib/store";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  await ensureGym();
  const ex = gymById.get(params.id);
  if (!ex) throw new Response("No encontrado", { status: 404 });
  const custom = isCustomGym(ex.id);
  // Para avisar antes de borrar uno que ya está en rutinas.
  const usedIn = custom ? (await getStore().listSessions()).filter((s) => s.gym.some((g) => g.exerciseId === ex.id)).length : 0;
  return { ex, custom, usedIn };
}

export default function GymDetail({ loaderData }: Route.ComponentProps) {
  const { ex, custom, usedIn } = loaderData;
  const navigate = useNavigate();
  return (
    <article>
      <BackLink to="/app/gimnasio">Biblioteca</BackLink>
      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <GymTag category={ex.category} />
          <h1 className="mt-1 text-4xl font-bold md:text-5xl">{ex.title}</h1>
          <p className="mt-2 text-soft">
            <b className="font-display text-xl text-ink">
              {ex.sets} x {ex.reps}
            </b>{" "}
            {ex.rest ? ` · pausa ${ex.rest} s` : ""}
            {ex.load ? ` · ${ex.load}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {custom ? (
            <Link viewTransition to={`/app/gimnasio/${ex.id}/editar`} className="btn-ghost">
              Editar
            </Link>
          ) : (
            <Link viewTransition to={`/app/gimnasio/nuevo?desde=${ex.id}`} className="btn-ghost">
              Hacer mi versión
            </Link>
          )}
          <Link viewTransition to={`/app/sesiones/nueva?tipo=gimnasio&agregar=${ex.id}`} className="btn-accent">
            Usar en una rutina
          </Link>
        </div>
      </header>
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
        <div className="card">
          <BodyMap counts={Object.fromEntries(ex.zones.map((z) => [z, 3]))} className="mx-auto block h-auto w-full max-w-xs" label={`Zonas que trabaja ${ex.title}`} />
          <p className="mt-3 text-center text-sm text-soft">{ex.zones.length ? ex.zones.map((z) => ZONES[z]).join(" · ") : custom ? "Sin zonas marcadas: sumalas en Editar." : ""}</p>
        </div>
        <div className="flex flex-col gap-6">
          {ex.steps.some(Boolean) && (
          <section>
            <h2 className="mb-2 text-xl font-bold">Cómo se hace</h2>
            <ol className="list-decimal space-y-1.5 pl-5">
              {ex.steps.filter(Boolean).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </section>
          )}
          {ex.keys.some(Boolean) && (
          <section>
            <h2 className="mb-2 text-xl font-bold">Claves</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              {ex.keys.filter(Boolean).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </section>
          )}
          {ex.use && (
            <p className="rounded-xl bg-pitch/10 p-4">
              <b>En la cancha:</b> {ex.use}
            </p>
          )}
          {ex.materials && (
            <p>
              <b>Materiales:</b> {ex.materials}
            </p>
          )}
          {custom && (
            <button
              className="self-start text-sm font-semibold text-rival hover:underline"
              onClick={async () => {
                const warn = usedIn ? ` Está en ${usedIn === 1 ? "1 rutina" : `${usedIn} rutinas`}: ahí va a quedar como “ejercicio borrado”.` : "";
                if (!window.confirm?.(`¿Borrar ${ex.title}?${warn}`)) return;
                await getStore().deleteGymExercise(ex.id);
                navigate("/app/gimnasio");
              }}
            >
              Borrar ejercicio
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
