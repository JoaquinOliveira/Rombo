import { useState } from "react";
import { fmtWeek, type LoadPoint, type WeekLoad } from "~/lib/stats";

const nf = new Intl.NumberFormat("es-AR");

/** Carga semanal: una barra por semana, la actual resaltada. Pasando el dedo o el mouse se ve el detalle. */
export function WeekBars({ weeks, label = "Carga semanal" }: { weeks: WeekLoad[]; label?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.load));
  const W = 320;
  const H = 120;
  const gap = 6;
  const bw = (W - gap * (weeks.length - 1)) / weeks.length;
  const shown = hover ?? weeks.length - 1;
  const w = weeks[shown];
  return (
    <figure className="m-0">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        {w && (
          <span className="text-soft" aria-live="polite">
            {hover === null ? "Esta semana" : `Semana del ${fmtWeek(w.week)}`}: <b className="text-ink">{nf.format(w.load)}</b> · {w.sessions === 1 ? "1 entrenamiento" : `${w.sessions} entrenamientos`}
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="block h-auto w-full" role="img" aria-label={`${label}: ${weeks.map((x) => `${fmtWeek(x.week)} ${x.load}`).join(", ")}`} onMouseLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={H - H * f * 0.92} y2={H - H * f * 0.92} stroke="var(--color-paper-2)" strokeWidth={1} />
        ))}
        <line x1={0} x2={W} y1={H} y2={H} stroke="var(--color-sand)" strokeWidth={1} />
        {weeks.map((wk, i) => {
          const h = wk.load ? Math.max(4, (wk.load / max) * H * 0.92) : 0;
          const x = i * (bw + gap);
          const on = i === shown;
          return (
            <g key={wk.week} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={x - gap / 2} y={0} width={bw + gap} height={H + 18} fill="transparent" />
              {h > 0 && <path d={`M${x},${H} v${-(h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${h - 4} z`} fill={i === weeks.length - 1 ? "var(--color-orange)" : "var(--color-ink)"} opacity={on ? 1 : 0.55} />}
              <text x={x + bw / 2} y={H + 13} textAnchor="middle" fontSize={9} fill="var(--color-soft)" fontFamily="Inter, sans-serif">
                {fmtWeek(wk.week)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-xs text-mute">Carga = esfuerzo (1 a 10) × minutos.</p>
    </figure>
  );
}

/** Línea chica de progreso de peso. */
export function Spark({ points }: { points: LoadPoint[] }) {
  const W = 120;
  const H = 32;
  const ks = points.map((p) => p.kg);
  const min = Math.min(...ks);
  const max = Math.max(...ks);
  const y = (k: number) => (max === min ? H / 2 : H - 4 - ((k - min) / (max - min)) * (H - 8));
  const x = (i: number) => (points.length === 1 ? W / 2 : 4 + (i / (points.length - 1)) * (W - 8));
  const last = points[points.length - 1]!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-8 w-28" aria-hidden="true">
      <polyline points={points.map((p, i) => `${x(i)},${y(p.kg)}`).join(" ")} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(points.length - 1)} cy={y(last.kg)} r={4} fill="var(--color-orange)" stroke="#fff" strokeWidth={2} />
    </svg>
  );
}

export function Stat({ value, label, hint }: { value: React.ReactNode; label: string; hint?: string }) {
  return (
    <div className="card min-w-0 p-4 max-sm:px-3">
      <p className="font-display text-3xl font-bold leading-none md:text-4xl">{value}</p>
      <p className="mt-1.5 text-sm leading-snug text-soft hyphens-auto [overflow-wrap:anywhere]" lang="es">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-mute">{hint}</p>}
    </div>
  );
}

/** Barra de cumplimiento 0-100 con el número al lado. */
export function Meter({ value }: { value: number | null }) {
  if (value === null) return <span className="text-sm text-mute">Sin asignados</span>;
  const color = value >= 80 ? "var(--color-pitch)" : value >= 50 ? "var(--color-soft)" : "var(--color-rust)";
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-20 overflow-hidden rounded-full bg-paper-2">
        <span className="block h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </span>
      <span className="w-10 text-sm font-semibold tabular-nums">{value}%</span>
    </span>
  );
}

export function AlertList({ alerts }: { alerts: { level: "warn" | "serious"; text: string }[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {alerts.map((a, i) => (
        <li key={i} className="flex items-start gap-2 text-sm">
          <span aria-hidden="true" className={a.level === "serious" ? "text-rival" : "text-rust"}>
            ▲
          </span>
          <span>
            <span className="sr-only">{a.level === "serious" ? "Alerta: " : "Atención: "}</span>
            {a.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
