import type { Route } from "./+types/portal";
import { AthleteHome } from "~/components/AthleteHome";
import { ClubMark, Wordmark } from "~/components/Logo";
import { brandVars } from "~/lib/brand";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { registerGymExercises } from "~/lib/gym";
import { getStore } from "~/lib/store";
import type { Exercise } from "~/lib/types";

export const meta: Route.MetaFunction = () => [{ title: "Tu plan · Rombo" }, { name: "robots", content: "noindex" }];

/** Link personal del jugador: /p/SECRETO. Sin cuenta ni contraseña. */
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const portal = await getStore().playerPortal(params.token ?? "");
  if (portal) registerGymExercises(portal.gymExercises);
  return { portal };
}

export default function Portal({ loaderData }: Route.ComponentProps) {
  const { portal } = loaderData;
  return (
    <div className="min-h-dvh" style={brandVars(portal?.brand?.color) as React.CSSProperties}>
      <header className="border-b border-sand bg-paper/90">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          {portal?.brand && (portal.brand.logo || portal.brand.color) ? <ClubMark name={portal.club} logo={portal.brand.logo} /> : <Wordmark />}
          {portal && (
            <div className="flex flex-wrap justify-end gap-1">
              {portal.groups.map((g) => (
                <span key={g.id} className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ background: g.color }}>
                  {g.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        {portal ? (
          <>
            <AthleteHome
              player={portal.player}
              coachName={portal.club ? `${portal.coachName} · ${portal.club}` : portal.coachName}
              sessions={portal.sessions}
              logs={portal.logs}
              exercises={new Map<string, Exercise>([...portal.exercises, ...BASE_EXERCISES].map((e) => [e.id, e]))}
              notices={portal.notices}
              tests={portal.tests}
            />
            <p className="mt-6 rounded-2xl bg-paper-2 p-4 text-sm text-soft">
              Este link es solo tuyo: no lo compartas. Guardalo en la pantalla de inicio del celular (menú del navegador → “Agregar a pantalla de inicio”) para tenerlo a mano.
            </p>
          </>
        ) : (
          <div className="card mt-6">
            <h1 className="text-3xl font-bold">Este link no anda</h1>
            <p className="mt-2 text-soft">Puede que tu entrenador lo haya cambiado. Pedile el link nuevo.</p>
          </div>
        )}
      </main>
    </div>
  );
}
