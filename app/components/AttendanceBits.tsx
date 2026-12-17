import { useState } from "react";
import { ABSENCE_LABEL, attendanceSummary, type Attendance, type ProgressItem } from "~/lib/attendance";
import { cx, formatDate } from "~/lib/util";

export const PERIODS = [
  ["28", "Último mes", "en el último mes"],
  ["90", "3 meses", "en los últimos 3 meses"],
  ["all", "Todo", "en total"],
] as const;
export type PeriodKey = (typeof PERIODS)[number][0];

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function PeriodPicker({ value, onChange }: { value: PeriodKey; onChange: (k: PeriodKey) => void }) {
  return (
    <div className="flex gap-1 rounded-xl bg-paper-2 p-1" role="radiogroup" aria-label="Período">
      {PERIODS.map(([k, label]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={cx("tap rounded-lg px-3 py-1.5 text-sm font-semibold", value === k ? "seg-on" : "text-soft")}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Asistencia de un jugador: números, motivos, faltas por mes y las últimas faltas. */
export function AttendanceCard({ att, period }: { att: Attendance; period: string }) {
  const [all, setAll] = useState(false);
  if (!att.recorded)
    return (
      <p className="rounded-2xl bg-white p-4 text-soft">
        {att.unknown ? `Tuvo ${att.unknown === 1 ? "1 entrenamiento" : `${att.unknown} entrenamientos`} ${period}, pero sin asistencia tomada. ` : `No tuvo entrenamientos ${period}. `}
        Tomala desde cada sesión con “Asistencia”.
      </p>
    );
  const misses = att.rows.filter((r) => r.state === "absent");
  const shown = all ? misses : misses.slice(0, 4);
  const maxM = Math.max(1, ...att.months.map((m) => m.present + m.absent));
  const color = att.pct === null ? "" : att.pct >= 80 ? "text-pitch" : att.pct >= 60 ? "text-ink" : "text-rust";
  return (
    <div className="card flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <p className={cx("font-display text-5xl font-bold leading-none", color)}>{att.pct === null ? "–" : `${att.pct}%`}</p>
        <div className="min-w-0 pb-0.5 text-sm text-soft">
          <p>
            <b className="text-ink">{att.present}</b> presentes · <b className="text-ink">{att.absent}</b> {att.absent === 1 ? "falta" : "faltas"}
          </p>
          {att.unknown > 0 && <p>{att.unknown === 1 ? "1 sin asistencia tomada" : `${att.unknown} sin asistencia tomada`}</p>}
        </div>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {attendanceSummary(att, period).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {att.absent > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Faltas por motivo">
          {(Object.entries(att.byReason) as [keyof typeof ABSENCE_LABEL | "", number][])
            .sort((a, b) => b[1] - a[1])
            .map(([k, n]) => (
              <span key={k} className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", k === "noshow" ? "bg-rust/15 text-rust" : "bg-paper-2 text-soft")}>
                {k ? ABSENCE_LABEL[k] : "Sin motivo"} · {n}
              </span>
            ))}
        </div>
      )}
      {att.months.length > 1 && (
        <div>
          <p className="label">Por mes</p>
          <div className="flex h-20 items-end gap-2" role="img" aria-label={att.months.map((m) => `${MONTHS[Number(m.month.slice(5)) - 1]}: vino ${m.present}, faltó ${m.absent}`).join("; ")}>
            {att.months.slice(-6).map((m) => (
              <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex w-full max-w-10 flex-col-reverse overflow-hidden rounded-md" style={{ height: `${((m.present + m.absent) / maxM) * 56 + 4}px` }}>
                  <span className="bg-pitch" style={{ flex: m.present }} />
                  <span className="bg-rust/70" style={{ flex: m.absent }} />
                </div>
                <span className="text-xs text-soft">{MONTHS[Number(m.month.slice(5)) - 1]}</span>
              </div>
            ))}
          </div>
          <p className="mt-1 flex gap-3 text-xs text-soft">
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-pitch" />
              vino
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-rust/70" />
              faltó
            </span>
          </p>
        </div>
      )}
      {misses.length > 0 && (
        <div>
          <p className="label">Cuándo faltó</p>
          <ul className="flex flex-col divide-y divide-sand text-sm">
            {shown.map((r) => (
              <li key={r.session.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">
                  {formatDate(r.date)} · <span className="text-soft">{r.session.title || "Entrenamiento"}</span>
                </span>
                <span className={cx("flex-none text-xs font-semibold", r.why === "noshow" ? "text-rust" : "text-soft")}>{r.why ? ABSENCE_LABEL[r.why] : "Sin motivo"}</span>
              </li>
            ))}
          </ul>
          {misses.length > shown.length && (
            <button type="button" className="mt-1 text-sm font-semibold text-rust" onClick={() => setAll(true)}>
              Ver las {misses.length}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const TONE = {
  up: { label: "Progresa", icon: "▲", cls: "bg-pitch/15 text-pitch" },
  flat: { label: "Estancado", icon: "=", cls: "bg-paper-2 text-soft" },
  down: { label: "Bajó", icon: "▼", cls: "bg-rust/15 text-rust" },
};

/** Cada ejercicio o test con su tendencia y el porqué. */
export function ProgressList({ items }: { items: ProgressItem[] }) {
  const order = { down: 0, flat: 1, up: 2 };
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {[...items]
        .sort((a, b) => order[a.tone] - order[b.tone])
        .map((it) => (
          <li key={it.key} className="card flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{it.title}</p>
                <p className="text-sm text-soft">
                  {it.change} · desde el {formatDate(it.since)}
                </p>
              </div>
              <span className={cx("flex-none rounded-full px-2.5 py-1 text-xs font-bold", TONE[it.tone].cls)}>
                {TONE[it.tone].icon} {TONE[it.tone].label}
              </span>
            </div>
            <ul className="flex flex-col gap-1 text-sm">
              {it.why.map((w) => (
                <li key={w} className="flex gap-2">
                  <span aria-hidden="true" className="text-soft">
                    ·
                  </span>
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
    </ul>
  );
}
