import { addDays, gymProgress, sessionsFor } from "./stats";
import { fmtTest, isBetter, testByKey } from "./tests";
import type { AbsenceReason, FitnessTest, Player, TrainingSession, WorkoutLog } from "./types";
import { formatDate } from "./util";

type Reason = Exclude<AbsenceReason, "">;

export const ABSENCE_LABEL: Record<Reason, string> = {
  injured: "Lesionado",
  sick: "Enfermo",
  study: "Colegio o trabajo",
  travel: "Viaje",
  notice: "Avisó",
  noshow: "Sin aviso",
};
export const ABSENCE_REASONS = Object.entries(ABSENCE_LABEL) as [Reason, string][];
/** Faltas que no cuentan en contra: no podía entrenar. */
const EXCUSED = new Set<AbsenceReason>(["injured", "sick"]);

/** Cómo se llama cada motivo dentro de una frase: "2 sin aviso, 1 por viaje". */
const IN_SENTENCE: Record<Reason | "", string> = {
  injured: "por lesión",
  sick: "enfermo",
  study: "por colegio o trabajo",
  travel: "de viaje",
  notice: "avisando",
  noshow: "sin aviso",
  "": "sin motivo anotado",
};

export interface AttendanceRow {
  session: TrainingSession;
  date: string;
  state: "here" | "absent" | "unknown";
  why: AbsenceReason;
}

export interface Attendance {
  rows: AttendanceRow[];
  /** Entrenamientos con asistencia tomada. */
  recorded: number;
  present: number;
  absent: number;
  /** Faltas por lesión o enfermedad. */
  excused: number;
  /** Sesiones pasadas sin asistencia tomada. */
  unknown: number;
  /** Presentes sobre las que cuentan (sin lesión ni enfermedad). null si no hay datos. */
  pct: number | null;
  byReason: Partial<Record<AbsenceReason, number>>;
  /** Faltas seguidas en los últimos entrenamientos registrados. */
  streak: number;
  months: { month: string; present: number; absent: number }[];
}

/** Asistencia a entrenamientos (no partidos) entre `from` (o siempre) y hoy. */
export function attendance(player: Pick<Player, "id" | "groupIds">, sessions: TrainingSession[], logs: WorkoutLog[], today: string, from: string | null = null): Attendance {
  const byS = new Map(logs.filter((l) => l.playerId === player.id).map((l) => [l.sessionId, l]));
  const rows: AttendanceRow[] = sessionsFor(player, sessions)
    .filter((s) => s.kind !== "match")
    .map((s) => {
      const l = byS.get(s.id);
      const date = l?.date ?? s.date ?? "";
      const why: AbsenceReason = l && !l.done ? l.absence || (l.injured ? "injured" : "") : "";
      return { session: s, date, state: l ? (l.done ? "here" : "absent") : "unknown", why } as AttendanceRow;
    })
    .filter((r) => r.date && r.date <= today && (!from || r.date >= from))
    .sort((a, b) => b.date.localeCompare(a.date));
  const present = rows.filter((r) => r.state === "here").length;
  const absentRows = rows.filter((r) => r.state === "absent");
  const excused = absentRows.filter((r) => EXCUSED.has(r.why)).length;
  const byReason: Attendance["byReason"] = {};
  for (const r of absentRows) byReason[r.why] = (byReason[r.why] ?? 0) + 1;
  let streak = 0;
  for (const r of rows) {
    if (r.state === "unknown") continue;
    if (r.state === "absent" && !EXCUSED.has(r.why)) streak++;
    else break;
  }
  const counted = present + absentRows.length - excused;
  const months = new Map<string, { present: number; absent: number }>();
  for (const r of rows) {
    if (r.state === "unknown") continue;
    const m = months.get(r.date.slice(0, 7)) ?? { present: 0, absent: 0 };
    if (r.state === "here") m.present++;
    else m.absent++;
    months.set(r.date.slice(0, 7), m);
  }
  return {
    rows,
    recorded: present + absentRows.length,
    present,
    absent: absentRows.length,
    excused,
    unknown: rows.length - present - absentRows.length,
    pct: counted ? Math.round((present / counted) * 100) : null,
    byReason,
    streak,
    months: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, ...v })),
  };
}

/** "3 sin aviso, 2 enfermo y 1 por lesión", de más a menos. */
export function reasonsText(by: Attendance["byReason"]) {
  const parts = (Object.entries(by) as [AbsenceReason, number][]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${IN_SENTENCE[k]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : (parts[0] ?? "");
}

const times = (n: number) => (n === 1 ? "1 vez" : `${n} veces`);

/** Lo más importante de la asistencia, en frases cortas. */
export function attendanceSummary(a: Attendance, period: string): string[] {
  if (!a.recorded) return [];
  const pct = a.pct === null ? "" : a.excused ? ` (${a.pct}% sin contar ${a.excused === 1 ? "la falta" : "las faltas"} por salud)` : ` (${a.pct}%)`;
  const out = [`Vino a ${a.present} de ${a.recorded} entrenamientos ${period}${pct}.`];
  if (a.absent) out.push(`Faltó ${times(a.absent)}: ${reasonsText(a.byReason)}.${a.excused ? " Las de lesión o enfermedad no cuentan en contra." : ""}`);
  if (a.streak >= 2) out.push(`Faltó a los últimos ${a.streak} entrenamientos seguidos.`);
  return out;
}

export type AttAlert = { level: "warn" | "serious"; text: string };

/** Para la lista de "Para mirar": faltas seguidas o sin avisar en el último mes. */
export function attendanceAlerts(player: Pick<Player, "id" | "groupIds" | "status">, sessions: TrainingSession[], logs: WorkoutLog[], today: string): AttAlert[] {
  if (player.status === "injured") return [];
  const a = attendance(player, sessions, logs, today, addDays(today, -27));
  const out: AttAlert[] = [];
  if (a.streak >= 3) out.push({ level: "serious", text: `Faltó a los últimos ${a.streak} entrenamientos.` });
  const noshow = a.byReason.noshow ?? 0;
  if (noshow >= 2) out.push({ level: "warn", text: `Faltó ${noshow} veces sin avisar en el último mes.` });
  return out;
}

export interface ProgressItem {
  key: string;
  title: string;
  tone: "up" | "flat" | "down";
  /** "60 → 70 kg (+17%)". */
  change: string;
  since: string;
  why: string[];
}

/**
 * Cómo viene en cada ejercicio de gimnasio y en cada test, y por qué:
 * cruza el cambio con la asistencia, las faltas, las lesiones y el esfuerzo de ese período.
 */
export function progressReport(player: Player, sessions: TrainingSession[], logs: WorkoutLog[], tests: FitnessTest[], today: string): ProgressItem[] {
  const series: { key: string; title: string; points: { date: string; v: number }[]; better: (a: number, b: number) => boolean; fmt: (v: number) => string }[] = [];
  for (const g of gymProgress(player.id, sessions, logs))
    if (g.points.length >= 2) series.push({ key: `g-${g.exerciseId}`, title: g.title, points: g.points.map((p) => ({ date: p.date, v: p.kg })), better: (a, b) => b > a, fmt: (v) => `${String(v).replace(".", ",")} kg` });
  const byTest = new Map<string, { date: string; v: number }[]>();
  for (const t of tests.filter((t) => t.playerId === player.id)) byTest.set(t.test, [...(byTest.get(t.test) ?? []), { date: t.date, v: t.value }]);
  for (const [k, pts] of byTest)
    if (pts.length >= 2) series.push({ key: `t-${k}`, title: testByKey.get(k)?.name ?? k, points: pts.sort((a, b) => a.date.localeCompare(b.date)), better: (a, b) => isBetter(k, a, b), fmt: (v) => fmtTest(k, v) });

  const myLogs = logs.filter((l) => l.playerId === player.id);
  return series.map((s) => {
    const first = s.points[0]!;
    const last = s.points.at(-1)!;
    const pct = first.v ? Math.round(((last.v - first.v) / first.v) * 100) : 0;
    // La mejor marca del período: si hoy está bastante por debajo, bajó aunque esté arriba del inicio.
    const best = s.points.reduce((m, x) => (s.better(m.v, x.v) ? x : m), first);
    const offBest = best !== last && best.v ? Math.abs(Math.round(((last.v - best.v) / best.v) * 100)) : 0;
    const fromBest = offBest >= 5;
    const tone: ProgressItem["tone"] = fromBest ? "down" : Math.abs(pct) < 3 ? "flat" : s.better(first.v, last.v) ? "up" : "down";
    const att = attendance(player, sessions, logs, today, first.date);
    const rpes = myLogs.filter((l) => l.done && l.rpe && l.date >= first.date).map((l) => l.rpe!);
    const effort = rpes.length >= 3 ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null;
    const injured = (att.byReason.injured ?? 0) > 0 || (player.status !== "ok" && !!player.statusSince && player.statusSince >= first.date);
    const stale = Math.round((Date.parse(today) - Date.parse(last.date)) / 86_400_000);
    const why: string[] = [];
    if (fromBest) why.push(`Su mejor marca fue ${s.fmt(best.v)} el ${formatDate(best.date)}: hoy está ${offBest}% por debajo.`);
    if (tone === "up") {
      if (injured) why.push("Volvió bien de la lesión.");
      if (att.recorded) why.push(`Vino a ${att.present} de ${att.recorded} entrenamientos en ese tiempo${att.pct !== null && att.pct >= 85 ? ": la constancia se nota" : ""}.`);
      if (effort !== null && effort >= 6) why.push(`Entrenó con buen esfuerzo (promedio ${String(effort).replace(".", ",")}/10).`);
      if (att.absent && att.pct !== null && att.pct < 70) why.push(`Igual faltó ${times(att.absent)} (${reasonsText(att.byReason)}): con más presencia podría subir más.`);
    } else {
      if (injured) why.push(player.status !== "ok" && player.statusNote ? `Estuvo lesionado: ${player.statusNote}.` : "Estuvo lesionado en el medio.");
      const counted = att.absent - att.excused;
      if (counted > 0) why.push(`Faltó ${times(att.absent)} desde el ${formatDate(first.date)} (${reasonsText(att.byReason)}).`);
      else if (att.absent && !injured) why.push(`Faltó ${times(att.absent)} (${reasonsText(att.byReason)}).`);
      if (effort !== null && effort < 5) why.push(`Entrena con poco esfuerzo (promedio ${String(effort).replace(".", ",")}/10).`);
      if (stale > 28) why.push(`No se registra hace ${Math.round(stale / 7)} semanas: puede que haya mejorado y no esté cargado.`);
      if (fromBest && injured) why.push("Es normal después de una lesión: volvé a subir de a poco.");
      if (why.length === (fromBest ? 1 : 0))
        why.push(
          tone === "flat"
            ? "Viene seguido y con esfuerzo: puede ser momento de cambiar el estímulo (más peso, otras series o descanso)."
            : "Viene seguido: revisá el descanso, el sueño y la carga de las otras sesiones.",
        );
    }
    return {
      key: s.key,
      title: s.title,
      tone,
      change: `${s.fmt(first.v)} → ${s.fmt(last.v)}${pct ? ` (${pct > 0 ? "+" : ""}${pct}%)` : ""}`,
      since: first.date,
      why,
    };
  });
}
