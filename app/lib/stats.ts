import { gymById, routineMinutes } from "./gym";
import type { Player, TrainingSession, WorkoutLog } from "./types";

/** Minutos planificados de un entrenamiento (cancha + gimnasio). */
export const sessionMinutes = (s: Pick<TrainingSession, "items" | "gym"> & { kind?: TrainingSession["kind"] }) =>
  s.kind === "match" ? 90 : s.items.reduce((t, i) => t + i.minutes, 0) + routineMinutes(s.gym);

/** Entrenamientos que le llegan a un jugador: los suyos y los de sus grupos. */
export function sessionsFor(player: Pick<Player, "id" | "groupIds">, sessions: TrainingSession[]) {
  return sessions.filter((s) => s.playerIds.includes(player.id) || s.groupIds.some((g) => player.groupIds.includes(g)));
}

const DAY = 86_400_000;
const toDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (iso: string, n: number) => isoOf(new Date(toDate(iso).getTime() + n * DAY));
/** Lunes de la semana de esa fecha. */
export const weekStart = (iso: string) => {
  const d = toDate(iso);
  return addDays(iso, -((d.getDay() + 6) % 7));
};

/** Carga interna de una sesión: esfuerzo (1-10) × minutos. Es la medida más usada en fútbol. */
export const logLoad = (l: WorkoutLog) => (l.done && l.rpe && l.minutes ? l.rpe * l.minutes : 0);

/** Primer número de un texto de carga ("60 kg", "RPE 7 · 40") para seguir el progreso. */
export const parseKg = (s: string) => {
  const m = s.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*kg/i) ?? s.replace(",", ".").match(/^\s*(\d+(?:\.\d+)?)\s*$/);
  return m ? Number(m[1]) : null;
};

export interface WeekLoad {
  week: string;
  load: number;
  sessions: number;
}

/** Carga de las últimas `n` semanas, de la más vieja a la actual. */
export function weeklyLoads(logs: WorkoutLog[], today: string, n = 8): WeekLoad[] {
  const current = weekStart(today);
  const weeks = Array.from({ length: n }, (_, i) => addDays(current, -7 * (n - 1 - i)));
  return weeks.map((week) => {
    const inWeek = logs.filter((l) => l.done && weekStart(l.date) === week);
    return { week, load: inWeek.reduce((t, l) => t + logLoad(l), 0), sessions: inWeek.length };
  });
}

export interface PlayerStats {
  assigned: number;
  done: number;
  /** Porcentaje de entrenamientos hechos sobre los asignados hasta hoy (últimos 28 días). null si no tuvo asignados. */
  adherence: number | null;
  avgRpe: number | null;
  weeks: WeekLoad[];
  acute: number;
  chronic: number;
  /** Carga de la última semana sobre el promedio de las últimas cuatro. Arriba de 1,5 sube el riesgo de lesión. */
  ratio: number | null;
  /** Semanas seguidas (hasta la actual o la anterior) con al menos un entrenamiento hecho. */
  streak: number;
  lastLog: WorkoutLog | null;
  pending: TrainingSession[];
  /** Partidos jugados, minutos y goles (todos los cargados). */
  matches: { played: number; minutes: number; goals: number };
  status: Player["status"];
}

export function playerStats(player: Player, sessions: TrainingSession[], logs: WorkoutLog[], today: string): PlayerStats {
  const mine = sessionsFor(player, sessions);
  const myLogs = logs.filter((l) => l.playerId === player.id);
  const doneIds = new Set(myLogs.filter((l) => l.done).map((l) => l.sessionId));
  // Faltar estando lesionado no cuenta, y los partidos no son entrenamientos.
  const excused = new Set(myLogs.filter((l) => l.injured).map((l) => l.sessionId));
  const from = addDays(today, -27);
  const window = mine.filter((s) => s.kind !== "match" && s.date && s.date >= from && s.date <= today && !excused.has(s.id));
  const matchIds = new Set(mine.filter((s) => s.kind === "match").map((s) => s.id));
  const played = myLogs.filter((l) => l.done && matchIds.has(l.sessionId));
  const doneInWindow = window.filter((s) => doneIds.has(s.id)).length;
  const rpes = myLogs.filter((l) => l.done && l.rpe && l.date >= from).map((l) => l.rpe!);
  const acuteFrom = addDays(today, -6);
  const acute = myLogs.filter((l) => l.date >= acuteFrom && l.date <= today).reduce((t, l) => t + logLoad(l), 0);
  const chronic = myLogs.filter((l) => l.date >= from && l.date <= today).reduce((t, l) => t + logLoad(l), 0) / 4;
  const weeks = weeklyLoads(myLogs, today, 12);
  const priorWeeks = new Set(myLogs.filter((l) => l.done && l.date >= from && l.date < acuteFrom).map((l) => weekStart(l.date))).size;
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (weeks[i]!.sessions > 0) streak++;
    else if (i === weeks.length - 1) continue; // la semana en curso todavía puede completarse
    else break;
  }
  return {
    assigned: window.length,
    done: doneInWindow,
    adherence: window.length ? Math.round((doneInWindow / window.length) * 100) : null,
    avgRpe: rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null,
    weeks: weeks.slice(-8),
    acute,
    chronic: Math.round(chronic),
    // Sin historia previa la comparación engaña: pide al menos dos semanas con registros antes de esta.
    ratio: chronic > 0 && priorWeeks >= 2 ? Math.round((acute / chronic) * 100) / 100 : null,
    streak,
    lastLog: [...myLogs].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
    pending: mine.filter((s) => !doneIds.has(s.id) && (!s.date || s.date >= addDays(today, -7))).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9")),
    matches: { played: played.length, minutes: played.reduce((t, l) => t + (l.minutes ?? 0), 0), goals: played.reduce((t, l) => t + (l.goals ?? 0), 0) },
    status: player.status,
  };
}

export type Alert = { level: "warn" | "serious"; text: string };

export function playerAlerts(st: PlayerStats): Alert[] {
  const out: Alert[] = [];
  // Un lesionado ya está en seguimiento: no tiene sentido avisar que falta o que bajó la carga.
  if (st.status === "injured") return out;
  if (st.ratio !== null && st.ratio >= 1.5) out.push({ level: "serious", text: `Subió mucho la carga esta semana (${st.ratio.toFixed(2).replace(".", ",")} veces su promedio).` });
  else if (st.ratio !== null && st.ratio >= 1.3) out.push({ level: "warn", text: "La carga viene subiendo: vigilá cómo responde." });
  if (st.adherence !== null && st.assigned >= 3 && st.adherence < 50) out.push({ level: "warn", text: `Hizo ${st.done} de ${st.assigned} entrenamientos del último mes.` });
  if (st.lastLog?.rpe && st.lastLog.rpe >= 9) out.push({ level: "warn", text: `Último entrenamiento muy exigente (esfuerzo ${st.lastLog.rpe}/10).` });
  return out;
}

export interface LoadPoint {
  date: string;
  kg: number;
}

/** Progreso de peso por ejercicio de gimnasio, a partir de lo que cargó el jugador. */
export function gymProgress(playerId: string, sessions: TrainingSession[], logs: WorkoutLog[]) {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const out = new Map<string, LoadPoint[]>();
  for (const l of logs) {
    if (l.playerId !== playerId || !l.done) continue;
    const s = byId.get(l.sessionId);
    if (!s) continue;
    for (const it of s.gym) {
      const kg = parseKg(l.loads[it.uid] ?? "");
      if (kg === null) continue;
      const list = out.get(it.exerciseId) ?? [];
      list.push({ date: l.date, kg });
      out.set(it.exerciseId, list);
    }
  }
  return [...out.entries()]
    .map(([exerciseId, points]) => ({ exerciseId, title: gymById.get(exerciseId)?.title ?? "Ejercicio", points: points.sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => b.points.length - a.points.length);
}

export const fmtWeek = (iso: string) => {
  const d = toDate(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** Lo último que hizo un jugador en cada ejercicio de gimnasio (clave: id del ejercicio). */
export function lastLoads(playerId: string, sessions: TrainingSession[], logs: WorkoutLog[], exceptSession?: string) {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const out = new Map<string, { load: string; sets: number | null; reps: string; date: string }>();
  for (const l of logs) {
    if (l.playerId !== playerId || !l.done || l.sessionId === exceptSession) continue;
    const s = byId.get(l.sessionId);
    if (!s) continue;
    for (const it of s.gym) {
      const load = (l.loads[it.uid] ?? "").trim();
      const w = l.work?.[it.uid];
      if (!load && !w) continue;
      const prev = out.get(it.exerciseId);
      if (!prev || prev.date < l.date) out.set(it.exerciseId, { load, sets: w?.sets ?? null, reps: w?.reps ?? "", date: l.date });
    }
  }
  return out;
}

/** "4 x 6": series y repeticiones, si hay. */
export const setsText = (sets: number | null | undefined, reps: string | undefined) => (sets && reps ? `${sets} x ${reps}` : reps || (sets ? `${sets} series` : ""));

/** "60" → "60 kg". Lo que no es un número solo ("banda roja", "3 x 8") queda igual. */
export const normalizeLoad = (v: string) => {
  const t = v.trim().replace(/\s+/g, " ");
  return /^\d+(?:[.,]\d+)?$/.test(t) ? `${t.replace(".", ",")} kg` : t;
};

/** Para mostrar el peso en un campo numérico: "60 kg" → "60". */
export const loadInputValue = (v: string) => v.replace(/\s*kg\s*$/i, "");

/** "Sentadilla 4 x 6 · 60 kg — Remo 3 x 10 · 20 kg": lo que hizo en el gimnasio, en el orden de la rutina. */
export function loadSummary(s: Pick<TrainingSession, "gym">, l: Pick<WorkoutLog, "loads" | "work">) {
  return s.gym
    .map((it) => {
      const w = l.work?.[it.uid];
      const parts = [setsText(w?.sets, w?.reps), (l.loads[it.uid] ?? "").trim()].filter(Boolean);
      return parts.length ? `${gymById.get(it.exerciseId)?.title ?? "Ejercicio"} ${parts.join(" · ")}` : "";
    })
    .filter(Boolean)
    .join(" — ");
}
