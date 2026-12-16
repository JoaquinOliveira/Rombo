import { Spark } from "./Charts";
import { fmtTest, isBetter, TESTS } from "~/lib/tests";
import type { FitnessTest, PlayerStatus } from "~/lib/types";
import { cx, formatDate } from "~/lib/util";

export const STATUS_LABEL: Record<PlayerStatus, string> = { ok: "Disponible", injured: "Lesionado", return: "Vuelta progresiva" };

/** "Lesionado" / "Vuelta progresiva". Nada si está disponible. */
export function StatusBadge({ status, className }: { status: PlayerStatus; className?: string }) {
  if (status === "ok") return null;
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", status === "injured" ? "bg-rival text-[#fff]" : "bg-gold text-ink", className)}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Un cuadro por test con el último valor, el mejor, el cambio y la curva. */
export function TestResults({ tests, narrow = false }: { tests: FitnessTest[]; narrow?: boolean }) {
  const groups = TESTS.map((t) => ({ def: t, list: tests.filter((x) => x.test === t.key).sort((a, b) => a.date.localeCompare(b.date)) })).filter((g) => g.list.length);
  if (!groups.length) return null;
  return (
    <ul className={cx("grid gap-3 sm:grid-cols-2", !narrow && "lg:grid-cols-3")}>
      {groups.map(({ def, list }) => {
        const last = list.at(-1)!;
        const prev = list.at(-2);
        const best = list.reduce((b, x) => (isBetter(def.key, b.value, x.value) ? x : b), list[0]!);
        const better = prev && prev.value !== last.value ? isBetter(def.key, prev.value, last.value) : null;
        return (
          <li key={def.key} className="card flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-semibold">{def.name}</p>
              <p className="text-sm text-soft">
                <b className="text-ink">{fmtTest(def.key, last.value)}</b> · {formatDate(last.date)}
                {better !== null && <span className={cx("ml-1 font-semibold", better ? "text-pitch" : "text-rust")}>{better ? "mejoró" : "empeoró"}</span>}
              </p>
              {list.length > 1 && <p className="text-xs text-mute">Mejor marca: {fmtTest(def.key, best.value)}</p>}
            </div>
            {list.length > 1 && <Spark points={list.map((x) => ({ date: x.date, kg: x.value }))} />}
          </li>
        );
      })}
    </ul>
  );
}
