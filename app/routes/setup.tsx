import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/setup";
import { DAYS, DAYS_SHORT, SLOT_KIND } from "~/lib/schedule";
import { GROUP_COLORS } from "~/lib/catalog";
import { getStore, myArea, type Area } from "~/lib/store";
import type { ScheduleSlot } from "~/lib/types";
import { cx } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [area, profile, groups] = await Promise.all([myArea(), store.getProfile(), store.listGroups()]);
  return { area, suggested: profile?.categories[0] ?? "", groupCount: groups.length };
}

type Kind = ScheduleSlot["kind"];
type Days = { days: number[]; time: string; kind: Kind };
type Solo = Days & { key: number; name: string };

const kindFor = (area: Area): Kind => (area === "gym" ? "gym" : "field");
const slotsOf = (d: Days): ScheduleSlot[] => [...d.days].sort((a, b) => a - b).map((day) => ({ day, time: d.time, kind: d.kind }));

/** Días de la semana, hora y (si hace las dos cosas) cancha o gimnasio. */
function DaysPicker({ value, onChange, area, label }: { value: Days; onChange: (d: Days) => void; area: Area; label: string }) {
  const toggle = (day: number) => onChange({ ...value, days: value.days.includes(day) ? value.days.filter((x) => x !== day) : [...value.days, day] });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-7 gap-1" role="group" aria-label={`Días de ${label}`}>
        {DAYS_SHORT.map((d, i) => (
          <button key={d} type="button" aria-pressed={value.days.includes(i + 1)} aria-label={DAYS[i]} onClick={() => toggle(i + 1)} className={cx("tap min-h-11 rounded-xl text-sm font-semibold", value.days.includes(i + 1) ? "bg-ink text-paper" : "bg-paper-2 text-soft")}>
            {d.slice(0, 2)}
          </button>
        ))}
      </div>
      <div className={cx("grid gap-2", area === "both" ? "grid-cols-2" : "grid-cols-1")}>
        <input className="field" type="time" aria-label={`Hora de ${label}`} value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value })} />
        {area === "both" && (
          <select className="field" aria-label={`Qué entrena ${label}`} value={value.kind} onChange={(e) => onChange({ ...value, kind: e.target.value as Kind })}>
            {(Object.keys(SLOT_KIND) as Kind[]).map((k) => (
              <option key={k} value={k}>
                {SLOT_KIND[k]}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

export default function Setup({ loaderData }: Route.ComponentProps) {
  const { area, suggested, groupCount } = loaderData;
  const navigate = useNavigate();
  const [how, setHow] = useState<"" | "group" | "solo">("");
  const [name, setName] = useState(suggested || "Mi equipo");
  const [team, setTeam] = useState<Days>({ days: [], time: "18:00", kind: kindFor(area) });
  const [list, setList] = useState("");
  const blank = (key: number): Solo => ({ key, name: "", days: [], time: "18:00", kind: kindFor(area) });
  const [solos, setSolos] = useState<Solo[]>([blank(1), blank(2)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const names = list
    .split(/\n|,/)
    .map((x) => x.trim())
    .filter(Boolean);
  const ready = how === "group" ? !!name.trim() : solos.some((x) => x.name.trim());

  const save = async () => {
    setBusy(true);
    setError(null);
    const store = getStore();
    try {
      if (how === "group") {
        const g = await store.saveGroup({ name: name.trim(), category: suggested, color: GROUP_COLORS[groupCount % GROUP_COLORS.length]!, schedule: slotsOf(team) });
        for (const n of names) await store.savePlayer({ name: n, position: "", notes: "", groupIds: [g.id] });
        navigate(`/app/grupos/${g.id}`);
      } else {
        for (const x of solos.filter((x) => x.name.trim())) await store.savePlayer({ name: x.name.trim(), position: "", notes: "", groupIds: [], schedule: slotsOf(x) });
        navigate("/app/calendario?vista=semana");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar. Probá de nuevo.");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <p className="eyebrow mb-2">Para arrancar</p>
        <h1 className="text-4xl font-bold">Armá tu plantel</h1>
        <p className="mt-2 text-soft">Cargá a quién entrenás y qué días. Eso se repite todas las semanas en tu calendario y el inicio te avisa qué te toca armar.</p>
      </div>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="label mb-2">¿Cómo entrenás?</legend>
        {(
          [
            ["group", "Un equipo o grupo", "Todos entrenan los mismos días: una categoría, un plantel, una clase."],
            ["solo", "Jugadores individuales", "Cada uno con sus días: personalizados, recuperación, refuerzo."],
          ] as const
        ).map(([k, t, h]) => (
          <button key={k} type="button" aria-pressed={how === k} onClick={() => setHow(k)} className={cx("card tap p-4 text-left ring-2", how === k ? "ring-orange" : "ring-transparent")}>
            <span className="block font-display text-lg font-bold">{t}</span>
            <span className="mt-1 block text-sm text-soft">{h}</span>
          </button>
        ))}
      </fieldset>

      {how === "group" && (
        <section className="card flex flex-col gap-5">
          <label>
            <span className="label">Nombre del grupo</span>
            <input className="field" id="setup-group" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Sub-14, Primera, Clase de los martes" maxLength={60} />
          </label>
          <div>
            <span className="label">¿Qué días entrenan?</span>
            <DaysPicker value={team} onChange={setTeam} area={area} label={name || "el grupo"} />
          </div>
          <label>
            <span className="label">Jugadores (opcional)</span>
            <textarea className="field min-h-32 py-2" id="setup-players" value={list} onChange={(e) => setList(e.target.value)} placeholder={"Uno por renglón:\nJuan Pérez\nLucas Gómez"} />
            <span className="mt-1 block text-sm text-soft">{names.length ? `${names.length === 1 ? "1 jugador" : `${names.length} jugadores`}.` : "Podés pegarlos de una lista de WhatsApp o sumarlos después."}</span>
          </label>
        </section>
      )}

      {how === "solo" && (
        <section className="flex flex-col gap-3">
          {solos.map((x, i) => (
            <div key={x.key} className="card flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <input
                  className="field"
                  aria-label={`Nombre del jugador ${i + 1}`}
                  value={x.name}
                  onChange={(e) => setSolos(solos.map((y) => (y.key === x.key ? { ...y, name: e.target.value } : y)))}
                  placeholder={`Jugador ${i + 1}`}
                  maxLength={80}
                />
                {solos.length > 1 && (
                  <button type="button" className="btn-icon" aria-label={`Sacar jugador ${i + 1}`} onClick={() => setSolos(solos.filter((y) => y.key !== x.key))}>
                    ✕
                  </button>
                )}
              </div>
              <DaysPicker value={x} onChange={(d) => setSolos(solos.map((y) => (y.key === x.key ? { ...y, ...d } : y)))} area={area} label={x.name || `jugador ${i + 1}`} />
            </div>
          ))}
          <button type="button" className="btn-ghost self-start" onClick={() => setSolos([...solos, blank(Math.max(...solos.map((y) => y.key)) + 1)])}>
            + Otro jugador
          </button>
        </section>
      )}

      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {how && (
          <button type="button" className="btn-accent" disabled={busy || !ready} onClick={save}>
            {busy ? "Guardando…" : "Listo"}
          </button>
        )}
        <Link viewTransition to="/app" className="text-sm font-semibold text-soft hover:text-ink">
          Lo hago después
        </Link>
      </div>
    </div>
  );
}
