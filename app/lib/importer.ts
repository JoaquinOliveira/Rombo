/**
 * Lee el Excel (o CSV) que ya usa cada entrenador y lo pasa a datos de Rombo.
 * No hay un formato fijo: busca la fila de títulos, reconoce las columnas por
 * su nombre ("Fecha", "Ejercicio", "Kg", "Series"…) y entiende tres formas
 * comunes de planilla:
 *  - una fila por registro (fecha, ejercicio, series, reps, kg);
 *  - una fila por día y una columna por ejercicio o test (la celda es el peso o la marca);
 *  - una fila por ejercicio y una columna por día (fechas en los títulos).
 */
import { TESTS } from "./tests";
import type { GymExercise } from "./types";

export type Cell = string | number | boolean | Date | null;
export type Grid = Cell[][];

export type Field = "date" | "player" | "exercise" | "sets" | "reps" | "kg" | "test" | "value" | "rpe" | "minutes";

export const FIELD_LABEL: Record<Field, string> = {
  date: "Fecha",
  player: "Jugador",
  exercise: "Ejercicio",
  sets: "Series",
  reps: "Repeticiones",
  kg: "Kilos",
  test: "Test",
  value: "Resultado del test",
  rpe: "Esfuerzo (1-10)",
  minutes: "Minutos",
};

const SYNONYMS: Record<Field, string[]> = {
  date: ["fecha", "dia", "date", "sesion", "semana del"],
  player: ["jugador", "jugadora", "nombre", "apellido y nombre", "atleta", "deportista"],
  exercise: ["ejercicio", "ejercicios", "movimiento", "exercise"],
  sets: ["series", "serie", "sets", "set", "ser"],
  reps: ["repeticiones", "reps", "rep", "repes", "rep."],
  kg: ["kg", "kilos", "peso", "carga", "load", "kgs"],
  test: ["test", "prueba", "evaluacion"],
  value: ["resultado", "marca", "valor", "registro", "medicion"],
  rpe: ["rpe", "esfuerzo", "borg", "percepcion"],
  minutes: ["minutos", "min", "duracion", "tiempo"],
};

/** Sin tildes, minúsculas y sin signos: "Sentadilla c/ Barra" → "sentadilla c barra". */
export const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** Fecha de una celda: Date, número de serie de Excel, "14/12/2026", "14-12-26", "2026-12-14" o "14/12" (año actual). */
export function parseDate(v: Cell, year = new Date().getFullYear()): string | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number") {
    // Serie de Excel: días desde el 30/12/1899. Entre 2000 y 2100.
    if (v > 36500 && v < 73000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
      return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    return null;
  }
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  m = s.match(/(?:^|\D)(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?(?:\D|$)/);
  if (m) {
    let y = m[3] ? +m[3] : year;
    if (y < 100) y += 2000;
    return iso(y, +m[2]!, +m[1]!);
  }
  return null;
}

/** Primer número: "80 kg" → 80, "77,5" → 77.5, "4,35 s" → 4.35. */
export function parseNum(v: Cell): number | null {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const m = v.replace(/\s/g, "").match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : null;
}

/** "4x6", "4 x 8 c/pierna", "3x20 s" → series y repeticiones. */
export function parseSetsReps(v: Cell): { sets: number; reps: string } | null {
  if (typeof v !== "string") return null;
  const m = v.match(/(\d+)\s*[x×*]\s*(\d+[^\d@]*?)(?:\s*[@(-]|\s*$|\s+\d)/i) ?? v.match(/(\d+)\s*[x×*]\s*(\d+)/i);
  return m ? { sets: +m[1]!, reps: m[2]!.trim() } : null;
}

/** Peso dentro de un texto: "4x6 80kg", "4x6 @ 80", "80 kg". */
function kgIn(v: Cell): number | null {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return null;
  const k = v.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?)/i) ?? v.match(/@\s*(\d+(?:[.,]\d+)?)/);
  if (k) return Number(k[1]!.replace(",", "."));
  return parseSetsReps(v) ? null : parseNum(v);
}

const UNITS = new Set(["kg", "kgs", "cm", "s", "m", "min", "x", "1", "10", "de", "la", "el", "en", "real", "total", "usado", "usada"]);

/** Qué campo es un título: "Kg", "Peso (kg)", "Series x Reps". "Peso muerto rumano" no: es un ejercicio. */
function fieldOf(header: Cell): Field | null {
  const h = norm(header);
  if (!h) return null;
  for (const f of Object.keys(SYNONYMS) as Field[])
    for (const w of SYNONYMS[f]) {
      if (h === w) return f;
      if (!h.startsWith(w + " ") && !h.endsWith(" " + w)) continue;
      const rest = (h.startsWith(w + " ") ? h.slice(w.length) : h.slice(0, -w.length)).trim().split(" ");
      // Lo que sobra tiene que ser una unidad u otro campo ("Series x Reps"), no parte de un nombre.
      if (rest.every((x) => UNITS.has(x) || Object.values(SYNONYMS).some((ws) => ws.includes(x)))) return f;
    }
  return null;
}

const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 2 || /\d/.test(w)));

/** Busca el ejercicio de gimnasio con el nombre más parecido. */
export function matchExercise(name: string, list: GymExercise[]): GymExercise | null {
  const n = norm(name);
  if (!n) return null;
  const exact = list.find((e) => norm(e.title) === n);
  if (exact) return exact;
  const inside = list.find((e) => {
    const t = norm(e.title);
    return t.length > 4 && (n.includes(t) || t.includes(n));
  });
  if (inside) return inside;
  const a = words(name);
  let best: GymExercise | null = null;
  let score = 0;
  for (const e of list) {
    const b = words(e.title);
    const common = [...a].filter((w) => b.has(w)).length;
    const s = common / Math.max(a.size, b.size);
    if (s > score) [best, score] = [e, s];
  }
  return score >= 0.6 ? best : null;
}

const TEST_WORDS: Record<string, string[]> = {
  cmj: ["cmj", "salto", "contramovimiento", "salto vertical"],
  sprint10: ["10 m", "10m", "sprint 10", "velocidad 10"],
  sprint30: ["30 m", "30m", "sprint 30", "velocidad 30"],
  agility: ["505", "5 0 5", "agilidad"],
  yoyo: ["yoyo", "yo yo", "ir1", "intermitente"],
  squat1rm: ["1rm", "rm sentadilla", "sentadilla 1rm", "maximo sentadilla"],
};

/** El test de Rombo que corresponde a un título ("Salto CMJ (cm)" → cmj). */
export function matchTest(name: Cell): string | null {
  const n = norm(name);
  if (!n) return null;
  for (const t of TESTS) if (norm(t.name) === n || t.key === n) return t.key;
  for (const [key, ws] of Object.entries(TEST_WORDS)) if (ws.some((w) => n.includes(norm(w)))) return key;
  return null;
}

export interface GymRecord {
  kind: "gym";
  date: string;
  name: string;
  exerciseId: string | null;
  sets: number | null;
  reps: string;
  kg: number | null;
  rpe: number | null;
  minutes: number | null;
}
export interface TestRecord {
  kind: "test";
  date: string;
  name: string;
  test: string;
  value: number;
}
export type ImportRecord = GymRecord | TestRecord;

export type Layout = "rows" | "columns" | "dates";

export interface Analysis {
  layout: Layout;
  headerRow: number;
  headers: string[];
  /** Columna de cada campo (en "rows"); en los otros formatos, solo fecha y jugador. */
  map: Partial<Record<Field, number>>;
  records: ImportRecord[];
  /** Filas que no se pudieron leer (sin fecha, sin ejercicio o sin datos). */
  skipped: number;
  /** Filas de otros jugadores (si la planilla tiene una columna de jugador). */
  others: number;
}

const filled = (r: Cell[]) => r.filter((c) => c !== null && c !== "" && !(typeof c === "string" && !c.trim())).length;

function transpose(g: Grid): Grid {
  const w = Math.max(0, ...g.map((r) => r.length));
  return Array.from({ length: w }, (_, c) => g.map((r) => r[c] ?? null));
}

/** Fila de títulos: la primera con dos o más textos que no son números ni fechas. */
function findHeader(g: Grid): number {
  for (let i = 0; i < Math.min(g.length, 15); i++) {
    const texts = g[i]!.filter((c) => typeof c === "string" && c.trim() && parseNum(c) === null && !parseDate(c));
    if (texts.length >= 2) return i;
  }
  return 0;
}

export interface Options {
  /** Nombre del jugador: si la planilla tiene varios, se queda con sus filas. */
  player: string;
  exercises: GymExercise[];
  /** Para corregir a mano qué es cada columna (formato "una fila por registro"). */
  map?: Partial<Record<Field, number>>;
  year?: number;
}

const samePlayer = (cell: Cell, name: string) => {
  const a = words(String(cell ?? ""));
  const b = words(name);
  if (!a.size) return true;
  return [...a].filter((w) => b.has(w)).length >= Math.min(2, b.size, a.size);
};

export function analyze(grid0: Grid, opts: Options): Analysis {
  const grid = grid0.filter((r) => filled(r) > 0);
  // ¿Los títulos son fechas? Entonces es "una fila por ejercicio, una columna por día": se da vuelta.
  const h0 = findHeader(grid);
  const dateHeads = (grid[h0] ?? []).filter((c) => parseDate(c, opts.year)).length;
  const firstColDates = grid.slice(h0 + 1).filter((r) => parseDate(r[0] ?? null, opts.year)).length;
  const byDateColumns = dateHeads >= 2 && firstColDates < 2;
  const g = byDateColumns ? transpose(grid) : grid;
  const headerRow = byDateColumns ? 0 : findHeader(g);
  const head = (g[headerRow] ?? []).map((c) => (c instanceof Date ? (parseDate(c) ?? "") : String(c ?? "").trim()));
  const auto: Partial<Record<Field, number>> = {};
  head.forEach((h, i) => {
    const f = fieldOf(h);
    if (f && auto[f] === undefined) auto[f] = i;
  });
  if (byDateColumns) auto.date = 0;
  // Sin título de fecha: la primera columna que tiene fechas.
  if (auto.date === undefined) {
    const col = head.findIndex((_, i) => g.slice(headerRow + 1).filter((r) => parseDate(r[i] ?? null, opts.year)).length >= 2);
    if (col >= 0) auto.date = col;
  }
  const map = { ...auto, ...opts.map };
  const body = g.slice(headerRow + 1);
  const layout: Layout = byDateColumns ? "dates" : map.exercise !== undefined || map.test !== undefined ? "rows" : "columns";
  const records: ImportRecord[] = [];
  let skipped = 0;
  let others = 0;
  const at = (r: Cell[], f: Field) => (map[f] === undefined ? null : (r[map[f]!] ?? null));

  for (const r of body) {
    if (map.player !== undefined && !samePlayer(at(r, "player"), opts.player)) {
      others++;
      continue;
    }
    const date = parseDate(at(r, "date"), opts.year);
    if (!date) {
      skipped++;
      continue;
    }
    if (layout === "rows") {
      const testName = at(r, "test");
      const testKey = testName ? matchTest(testName) : null;
      if (testKey) {
        const v = parseNum(at(r, "value") ?? at(r, "kg"));
        if (v !== null) records.push({ kind: "test", date, name: String(testName), test: testKey, value: v });
        else skipped++;
        continue;
      }
      const name = String(at(r, "exercise") ?? "").trim();
      if (!name) {
        skipped++;
        continue;
      }
      const sr = parseSetsReps(at(r, "sets")) ?? parseSetsReps(at(r, "reps")) ?? parseSetsReps(at(r, "kg"));
      const kg = kgIn(at(r, "kg"));
      const sets = sr?.sets ?? parseNum(at(r, "sets"));
      const repsCell = at(r, "reps");
      const reps = sr?.reps ?? (repsCell === null ? "" : String(repsCell).trim());
      if (kg === null && sets === null && !reps) {
        skipped++;
        continue;
      }
      records.push({ kind: "gym", date, name, exerciseId: matchExercise(name, opts.exercises)?.id ?? null, sets, reps, kg, rpe: parseNum(at(r, "rpe")), minutes: parseNum(at(r, "minutes")) });
      continue;
    }
    // Una columna por ejercicio o test.
    let any = false;
    head.forEach((h, i) => {
      if (!h || Object.values(map).includes(i)) return;
      const cell = r[i] ?? null;
      if (cell === null || cell === "") return;
      const testKey = matchTest(h);
      const ex = testKey ? null : matchExercise(h, opts.exercises);
      if (testKey) {
        const v = parseNum(cell);
        if (v !== null) {
          records.push({ kind: "test", date, name: h, test: testKey, value: v });
          any = true;
        }
        return;
      }
      const sr = parseSetsReps(cell);
      const kg = kgIn(cell);
      if (kg === null && !sr) return;
      // Títulos que no son ejercicios ("Observaciones", "Semana") no se toman si la celda no es un número.
      if (!ex && typeof cell === "string" && parseNum(cell) === null) return;
      records.push({ kind: "gym", date, name: h, exerciseId: ex?.id ?? null, sets: sr?.sets ?? null, reps: sr?.reps ?? "", kg, rpe: parseNum(at(r, "rpe")), minutes: parseNum(at(r, "minutes")) });
      any = true;
    });
    if (!any) skipped++;
  }
  records.sort((a, b) => a.date.localeCompare(b.date));
  return { layout, headerRow, headers: head, map, records, skipped, others };
}

/** CSV con ; o , (lo que use) y comillas. */
export function parseCsv(text: string): Grid {
  const t = text.replace(/^﻿/, "");
  const first = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : first.includes("\t") ? "\t" : ",";
  const rows: Grid = [];
  let row: Cell[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) {
      if (ch === '"' && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => (typeof c === "string" && /^-?\d+(?:[.,]\d+)?$/.test(c.trim()) ? Number(c.trim().replace(",", ".")) : c)));
}

/** Las hojas del archivo, cada una como grilla. */
export async function readFile(file: File): Promise<{ name: string; grid: Grid }[]> {
  if (/\.(csv|txt|tsv)$/i.test(file.name)) return [{ name: file.name, grid: parseCsv(await file.text()) }];
  if (/\.xls$/i.test(file.name)) throw new Error("Ese es un Excel viejo (.xls). Abrilo en Excel y guardalo como .xlsx o .csv.");
  const { default: readXlsx } = await import("read-excel-file/browser");
  const sheets = await readXlsx(file);
  return sheets.map((s) => ({ name: s.sheet, grid: s.data as Grid }));
}

/** Kilos como los escribe Rombo: "82,5 kg". */
const kgText = (kg: number | null) => (kg === null ? "" : `${String(kg).replace(".", ",")} kg`);

/**
 * Guarda lo leído en la ficha del jugador. Cada día de gimnasio queda como una
 * sesión "Historial importado" asignada solo a él, con su asistencia hecha y
 * los kilos de cada ejercicio, así el progreso y las estadísticas lo toman.
 * Los ejercicios que no están en la biblioteca se crean como propios.
 */
export async function importRecords(
  records: ImportRecord[],
  playerId: string,
  store: {
    saveGymExercise: (e: GymExerciseInputLike) => Promise<GymExercise>;
    saveSession: (s: SessionInputLike) => Promise<{ id: string }>;
    saveLogs: (l: LogInputLike[]) => Promise<unknown>;
    saveTests: (t: { playerId: string; date: string; test: string; value: number }[]) => Promise<void>;
  },
  onProgress?: (text: string) => void,
): Promise<{ days: number; sets: number; tests: number; created: number }> {
  const gym = records.filter((r): r is GymRecord => r.kind === "gym");
  const tests = records.filter((r): r is TestRecord => r.kind === "test");
  // Ejercicios nuevos (uno por nombre).
  const made = new Map<string, string>();
  for (const r of gym) {
    if (r.exerciseId || made.has(norm(r.name))) continue;
    onProgress?.(`Creando el ejercicio ${r.name}…`);
    const e = await store.saveGymExercise({ title: r.name.trim(), category: "fue", zones: [], sets: r.sets ?? 3, reps: r.reps || "10", load: "", rest: 90, materials: "", steps: [], keys: [], use: "Cargado desde una planilla." });
    made.set(norm(r.name), e.id);
  }
  const days = [...new Set(gym.map((r) => r.date))].sort();
  let i = 0;
  for (const date of days) {
    i++;
    onProgress?.(`Cargando el día ${i} de ${days.length}…`);
    const rows = gym.filter((r) => r.date === date);
    const items = rows.map((r) => ({ uid: crypto.randomUUID().slice(0, 8), exerciseId: r.exerciseId ?? made.get(norm(r.name))!, sets: r.sets ?? 0, reps: r.reps, load: kgText(r.kg) }));
    const s = await store.saveSession({ title: "Historial importado", category: "", goal: "Cargado desde una planilla", date, items: [], gym: items, period: "", groupIds: [], playerIds: [playerId], kind: "training", rival: "", venue: "", result: "" });
    const rpe = rows.find((r) => r.rpe !== null)?.rpe ?? null;
    const minutes = rows.find((r) => r.minutes !== null)?.minutes ?? null;
    await store.saveLogs([
      {
        sessionId: s.id,
        playerId,
        date,
        done: true,
        rpe: rpe !== null && rpe >= 1 && rpe <= 10 ? Math.round(rpe) : null,
        minutes: minutes !== null && minutes > 0 && minutes < 600 ? Math.round(minutes) : null,
        notes: "",
        loads: Object.fromEntries(items.filter((it) => it.load).map((it) => [it.uid, it.load])),
        work: Object.fromEntries(items.map((it) => [it.uid, { sets: it.sets || null, reps: it.reps }])),
        goals: null,
        injured: false,
        absence: "",
      },
    ]);
  }
  if (tests.length) {
    onProgress?.("Cargando los tests…");
    await store.saveTests(tests.map((t) => ({ playerId, date: t.date, test: t.test, value: t.value })));
  }
  return { days: days.length, sets: gym.length, tests: tests.length, created: made.size };
}

type GymExerciseInputLike = Omit<GymExercise, "id" | "ownerId">;
type SessionInputLike = import("./store").SessionInput;
type LogInputLike = import("./store").LogInput;
