import { useState } from "react";
import { CYCLE_KEYS, CYCLES, cycleOf, DAYS, DAYS_SHORT, SLOT_KIND, sortSlots } from "~/lib/schedule";
import { addDays, weekStart } from "~/lib/stats";
import type { Group, Microcycle, ScheduleSlot } from "~/lib/types";
import { cx, todayLocal } from "~/lib/util";

/** Horarios fijos de un grupo: se agregan y se sacan al toque. */
export function ScheduleCard({
  slots,
  onChange,
  title = "Horarios",
  hint = "Los días fijos de entrenamiento. Con esto, el inicio te avisa qué sesión te toca armar.",
  empty,
}: {
  slots: ScheduleSlot[];
  onChange: (s: ScheduleSlot[]) => Promise<void>;
  title?: string;
  hint?: string;
  empty?: string;
}) {
  const [day, setDay] = useState(1);
  const [time, setTime] = useState("18:00");
  const [kind, setKind] = useState<ScheduleSlot["kind"]>("field");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = sortSlots(slots);

  const save = async (next: ScheduleSlot[]) => {
    setBusy(true);
    setError(null);
    try {
      await onChange(sortSlots(next));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-sm text-soft">{hint}</p>
      </div>
      {list.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {list.map((s, i) => (
            <li key={`${s.day}-${s.time}-${i}`} className="flex items-center gap-2 rounded-full bg-paper py-1 pl-3 pr-1 text-sm">
              <span className="font-semibold">
                {DAYS_SHORT[s.day - 1]} {s.time}
              </span>
              <span className="text-soft">{SLOT_KIND[s.kind]}</span>
              <button
                className="grid size-7 place-items-center rounded-full text-soft hover:bg-sand hover:text-ink"
                aria-label={`Sacar ${DAYS[s.day - 1]} ${s.time}`}
                disabled={busy}
                onClick={() => save(list.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-paper p-3 text-sm text-soft">{empty ?? "Todavía sin horarios."}</p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_9rem_1fr_auto]">
        <select className="field" id="slot-day" aria-label="Día" value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {DAYS.map((d, i) => (
            <option key={d} value={i + 1}>
              {d}
            </option>
          ))}
        </select>
        <input className="field" type="time" id="slot-time" aria-label="Hora" value={time} onChange={(e) => setTime(e.target.value)} />
        <select className="field" id="slot-kind" aria-label="Qué se entrena" value={kind} onChange={(e) => setKind(e.target.value as ScheduleSlot["kind"])}>
          {(Object.keys(SLOT_KIND) as ScheduleSlot["kind"][]).map((k) => (
            <option key={k} value={k}>
              {SLOT_KIND[k]}
            </option>
          ))}
        </select>
        <button
          className="btn-primary"
          disabled={busy || !/^\d{2}:\d{2}$/.test(time)}
          onClick={() => {
            if (list.some((s) => s.day === day && s.time === time)) return setError("Ese horario ya está.");
            void save([...list, { day, time, kind }]);
          }}
        >
          Agregar
        </button>
      </div>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** Etiqueta de color con el tipo de semana. */
export function CycleChip({ cycle, prefix }: { cycle: Microcycle; prefix?: string }) {
  const c = CYCLES[cycle];
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: c.color, color: c.text }} title={c.hint}>
      {prefix && <span className="font-semibold opacity-80">{prefix}</span>}
      {c.name}
    </span>
  );
}

/**
 * Planificación de las semanas de un grupo: adaptación, ajuste, choque,
 * descarga o competencia. Muestra la anterior, esta y las siete que vienen.
 */
export function CycleCard({ cycle, onChange }: { cycle: Group["cycle"]; onChange: (c: Group["cycle"]) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = weekStart(todayLocal());
  const weeks = Array.from({ length: 9 }, (_, i) => addDays(now, (i - 1) * 7));

  const set = async (monday: string, value: Microcycle | "") => {
    setBusy(monday);
    setError(null);
    const next = { ...cycle };
    if (value) next[monday] = value;
    else delete next[monday];
    // Las semanas viejas (más de un año) no hacen falta.
    for (const k of Object.keys(next)) if (k < addDays(now, -364)) delete next[k];
    try {
      await onChange(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card flex flex-col gap-4" id="semanas">
      <div>
        <h2 className="text-xl font-bold">Semanas</h2>
        <p className="text-sm text-soft">Qué tipo de semana es cada una. Se ve en Sesiones, en el inicio y en el link del jugador.</p>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-soft">
        {CYCLE_KEYS.map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: CYCLES[k].color }} />
            <b className="text-ink">{CYCLES[k].name}</b> {CYCLES[k].hint}
          </li>
        ))}
      </ul>
      <ul className="divide-y divide-sand">
        {weeks.map((w, i) => {
          const c = cycleOf({ cycle }, w);
          return (
            <li key={w} className={cx("flex items-center gap-3 py-2", w < now && "opacity-60")}>
              <span className="w-28 flex-none text-sm">
                <b>{w === now ? "Esta semana" : w === addDays(now, 7) ? "La que viene" : w < now ? "La pasada" : `En ${i - 1} semanas`}</b>
                <span className="block text-xs text-mute">
                  {dayMonth(w)} al {dayMonth(addDays(w, 6))}
                </span>
              </span>
              <span className="size-3 flex-none rounded-full" style={{ background: c ? CYCLES[c].color : "transparent", boxShadow: c ? undefined : "inset 0 0 0 1.5px var(--color-sand)" }} aria-hidden="true" />
              <select
                className="field min-w-0 flex-1"
                aria-label={`Tipo de semana del ${dayMonth(w)}`}
                value={c ?? ""}
                disabled={busy === w}
                onChange={(e) => void set(w, e.target.value as Microcycle | "")}
              >
                <option value="">Sin definir</option>
                {CYCLE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {CYCLES[k].name}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
      {error && <p className="text-sm text-rival">{error}</p>}
    </section>
  );
}

const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
