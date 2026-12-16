import { useState } from "react";
import { DAYS, DAYS_SHORT, SLOT_KIND, sortSlots } from "~/lib/schedule";
import type { ScheduleSlot } from "~/lib/types";

/** Horarios fijos de un grupo: se agregan y se sacan al toque. */
export function ScheduleCard({ slots, onChange }: { slots: ScheduleSlot[]; onChange: (s: ScheduleSlot[]) => Promise<void> }) {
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
        <h2 className="text-xl font-bold">Horarios</h2>
        <p className="text-sm text-soft">Los días fijos de entrenamiento. Con esto, el inicio te avisa qué sesión te toca armar.</p>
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
        <p className="rounded-xl bg-paper p-3 text-sm text-soft">Todavía sin horarios.</p>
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
