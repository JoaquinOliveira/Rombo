import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/exercise-detail";
import { BackLink } from "~/components/BackLink";
import { PhaseTag } from "~/components/bits";
import { Pitch } from "~/components/Pitch";
import { AGES } from "~/lib/catalog";
import { getStore } from "~/lib/store";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const ex = await store.getExercise(params.id);
  if (!ex) throw new Response("No encontrado", { status: 404 });
  // Para avisar antes de borrar uno que ya está en sesiones.
  const usedIn = ex.ownerId ? (await store.listSessions()).filter((s) => s.items.some((i) => i.exerciseId === ex.id)).length : 0;
  return { ex, usedIn };
}

export default function ExerciseDetail({ loaderData }: Route.ComponentProps) {
  const { ex, usedIn } = loaderData;
  const navigate = useNavigate();
  const mine = Boolean(ex.ownerId);

  return (
    <article>
      <BackLink to="/app/ejercicios">Biblioteca</BackLink>
      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <PhaseTag phase={ex.phase} />
          <h1 className="mt-1 text-4xl font-bold md:text-5xl">{ex.title}</h1>
          <p className="mt-2 text-soft">
            <b className="font-display text-xl text-ink">{ex.minutes}</b> min{[ex.players, ex.ages.map((a) => AGES[a]).join(", ")].filter(Boolean).map((t) => ` · ${t}`)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link viewTransition to={`/app/sesiones/nueva?agregar=${ex.id}`} className="btn-accent">
            Usar en una sesión
          </Link>
          {mine ? (
            <>
              <Link viewTransition to={`/app/ejercicios/${ex.id}/editar`} className="btn-primary">
                Editar
              </Link>
              <button
                className="btn-ghost text-rival"
                onClick={async () => {
                  if (!window.confirm?.(usedIn ? `Este ejercicio está en ${usedIn === 1 ? "1 sesión" : `${usedIn} sesiones`}: ahí va a quedar como “ejercicio borrado”. ¿Borrarlo igual?` : "¿Borrar este ejercicio?")) return;
                  await getStore().deleteExercise(ex.id);
                  navigate("/app/ejercicios");
                }}
              >
                Borrar
              </button>
            </>
          ) : (
            <Link viewTransition to={`/app/ejercicios/nuevo?desde=${ex.id}`} className="btn-primary">
              Copiar y adaptar
            </Link>
          )}
        </div>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="overflow-hidden rounded-2xl shadow-[0_8px_24px_rgba(18,26,43,.12)]">
          <Pitch diagram={ex.diagram} className="block h-auto w-full" label={`Diagrama: ${ex.title}`} />
        </div>
        <div className="flex flex-col gap-6">
          {ex.steps.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl font-bold">Cómo se hace</h2>
              <ol className="list-decimal space-y-1.5 pl-5">
                {ex.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </section>
          )}
          {ex.keys.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl font-bold">Claves para corregir</h2>
              <ul className="list-disc space-y-1.5 pl-5">
                {ex.keys.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
          )}
          {ex.variant && (
            <section>
              <h2 className="mb-1 text-xl font-bold">Variante</h2>
              <p>{ex.variant}</p>
            </section>
          )}
          {ex.materials && (
            <section>
              <h2 className="mb-1 text-xl font-bold">Materiales</h2>
              <p>{ex.materials}</p>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
