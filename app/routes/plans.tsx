import { useState } from "react";
import { useRevalidator } from "react-router";
import type { Route } from "./+types/plans";
import { useAppData } from "./app-layout";
import { PageHeader } from "~/components/bits";
import { PLAN_KEYS, PLANS } from "~/lib/plans";
import { getStore } from "~/lib/store";
import { cx } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [groups, players] = await Promise.all([store.listGroups(), store.listPlayers()]);
  return { groups: groups.length, players: players.length };
}

function Usage({ label, used, cap }: { label: string; used: number; cap: number | null }) {
  const pct = cap === null ? 0 : Math.min(100, Math.round((used / cap) * 100));
  return (
    <div>
      <p className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <b>
          {used}
          {cap === null ? " · sin tope" : ` de ${cap}`}
        </b>
      </p>
      {cap !== null && (
        <div className="h-3 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={cap} aria-label={label}>
          <div className={cx("h-full rounded-full", pct >= 100 ? "bg-rival" : pct >= 80 ? "bg-orange" : "bg-pitch")} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export default function Plans({ loaderData }: Route.ComponentProps) {
  const { groups, players } = loaderData;
  const { profile, mode } = useAppData();
  const { revalidate } = useRevalidator();
  const [msg, setMsg] = useState<string | null>(null);
  const current = PLANS[profile.plan];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Cuenta" title="Tu plan" />
      <section className="card flex flex-col gap-4">
        <p>
          Estás en el plan <b>{current.name}</b>.
        </p>
        <Usage label="Equipos" used={groups} cap={current.groups} />
        <Usage label="Jugadores" used={players} cap={current.players} />
        <p className="text-sm text-soft">Pagás por los equipos y jugadores que manejás. Que tus jugadores abran su link y registren lo que hacen es libre en todos los planes.</p>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {PLAN_KEYS.map((k) => {
          const p = PLANS[k];
          const on = k === profile.plan;
          return (
            <div key={k} className={cx("card flex flex-col gap-3", on && "ring-2 ring-ink", k === "coach" && "bg-ink text-paper")}>
              <p className={cx("eyebrow", k === "coach" && "text-orange")}>{p.who}</p>
              <p className="font-display text-3xl font-bold">{p.name}</p>
              <p className="font-display text-xl">{p.price}</p>
              <ul className="flex flex-1 flex-col gap-1.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span aria-hidden="true">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              {on ? (
                <span className="btn pointer-events-none border border-current opacity-70">Tu plan actual</span>
              ) : mode === "demo" ? (
                <button
                  className={k === "coach" ? "btn-accent" : "btn-ghost"}
                  onClick={async () => {
                    await getStore().setPlan(k);
                    setMsg(`Plan cambiado a ${p.name} (simulado, modo demo).`);
                    await revalidate();
                  }}
                >
                  Probar este plan
                </button>
              ) : (
                <span className={cx("text-sm", k === "coach" ? "text-paper/70" : "text-soft")}>El pago online llega pronto. Escribinos para cambiar de plan.</span>
              )}
            </div>
          );
        })}
      </section>
      {msg && (
        <p className="text-sm font-medium text-pitch" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
