import { Link } from "react-router";
import { PhaseTag } from "./bits";
import { Pitch } from "./Pitch";
import type { Exercise } from "~/lib/types";

export function ExerciseCard({ ex }: { ex: Exercise }) {
  return (
    <Link viewTransition to={`/app/ejercicios/${ex.id}`} className="card group flex flex-col gap-3 p-3 transition hover:ring-2 hover:ring-sand">
      <div className="overflow-hidden rounded-xl">
        <Pitch diagram={ex.diagram} className="block h-auto w-full" label={`Diagrama: ${ex.title}`} />
      </div>
      <div className="px-1 pb-1">
        <div className="flex items-center justify-between gap-2">
          <PhaseTag phase={ex.phase} />
          {ex.ownerId ? <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-rust">Mío</span> : null}
        </div>
        <p className="mt-1 font-display text-lg font-bold leading-tight group-hover:underline">{ex.title}</p>
        <p className="text-sm text-soft">
          {[`${ex.minutes} min`, ex.players].filter(Boolean).join(" · ")}
        </p>
      </div>
    </Link>
  );
}
