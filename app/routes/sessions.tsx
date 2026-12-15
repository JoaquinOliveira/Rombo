import { Link } from "react-router";
import type { Route } from "./+types/sessions";
import { Empty, PageHeader } from "~/components/bits";
import { getStore } from "~/lib/store";
import { formatDate } from "~/lib/util";

export async function clientLoader() {
  return { sessions: await getStore().listSessions() };
}

export default function Sessions({ loaderData }: Route.ComponentProps) {
  const { sessions } = loaderData;
  return (
    <div>
      <PageHeader eyebrow="Planificación" title="Sesiones">
        <Link to="/app/sesiones/nueva" className="btn-accent">
          + Nueva sesión
        </Link>
      </PageHeader>
      {sessions.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {sessions.map((s) => {
            const total = s.items.reduce((t, i) => t + i.minutes, 0);
            return (
              <li key={s.id}>
                <Link to={`/app/sesiones/${s.id}`} className="card flex items-center justify-between gap-4 hover:ring-2 hover:ring-sand">
                  <div>
                    <p className="font-display text-xl font-bold">{s.title || "Sesión sin nombre"}</p>
                    <p className="text-sm text-soft">{[s.category, s.goal, formatDate(s.date)].filter(Boolean).join(" · ") || "Sin datos"}</p>
                  </div>
                  <p className="text-right">
                    <span className="font-display text-3xl font-bold">{total}</span>
                    <span className="block text-xs text-soft">min · {s.items.length} ejercicios</span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Todavía no hay sesiones">
          <Link to="/app/sesiones/nueva" className="font-semibold text-rust">
            Armá la primera
          </Link>{" "}
          en dos minutos.
        </Empty>
      )}
    </div>
  );
}
