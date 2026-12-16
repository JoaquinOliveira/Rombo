import { useEffect, useMemo, useRef, useState } from "react";
import { allGymExercises } from "~/lib/gym";
import { analyze, FIELD_LABEL, importRecords, readFile, type Field, type Grid, type ImportRecord } from "~/lib/importer";
import { getStore } from "~/lib/store";
import { fmtTest, testByKey } from "~/lib/tests";
import { cx, formatDate } from "~/lib/util";

const LAYOUT: Record<string, string> = {
  rows: "Una fila por ejercicio o test",
  columns: "Una fila por día, una columna por ejercicio o test",
  dates: "Una fila por ejercicio, una columna por día",
  mixed: "Todas las hojas",
};

const EDITABLE: Field[] = ["date", "exercise", "sets", "reps", "kg", "test", "value", "rpe", "minutes", "player"];

const line = (r: ImportRecord) =>
  r.kind === "test"
    ? fmtTest(r.test, r.value)
    : [r.sets && r.reps ? `${r.sets} × ${r.reps}` : r.reps || (r.sets ? `${r.sets} series` : ""), r.kg !== null ? `${String(r.kg).replace(".", ",")} kg` : ""].filter(Boolean).join(" · ");

/**
 * Subir la planilla que ya usa el entrenador (Excel o CSV) a la ficha de un
 * jugador. Se lee en el teléfono, se muestra lo que se encontró y recién se
 * carga cuando el entrenador confirma.
 */
export function ImportSheet({ player, onDone }: { player: { id: string; name: string }; onDone: () => Promise<void> | void }) {
  const input = useRef<HTMLInputElement>(null);
  const [sheets, setSheets] = useState<{ name: string; grid: Grid }[] | null>(null);
  const [file, setFile] = useState("");
  const [sheet, setSheet] = useState(0);
  const [map, setMap] = useState<Partial<Record<Field, number>>>({});
  const [fix, setFix] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const close = () => {
    setSheets(null);
    setMap({});
    setFix(false);
    setError(null);
    setDone(null);
    if (input.current) input.current.value = "";
  };
  useEffect(() => {
    if (!sheets) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [sheets, busy]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setBusy("Leyendo la planilla…");
    try {
      const list = await readFile(f);
      if (!list.length || list.every((s) => !s.grid.length)) throw new Error("La planilla está vacía.");
      // Arranca en la hoja que más datos tiene para este jugador.
      const ex = allGymExercises();
      const best = list.map((s) => analyze(s.grid, { player: player.name, exercises: ex }).records.length);
      setSheets(list);
      setFile(f.name);
      // Si hay datos en más de una hoja, arranca con todas juntas.
      setSheet(best.filter((n) => n > 0).length > 1 ? -1 : best.indexOf(Math.max(...best)));
      setMap({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer el archivo.");
      setSheets(null);
    } finally {
      setBusy(null);
    }
  };

  const result = useMemo(() => {
    if (!sheets?.length) return null;
    const opts = { player: player.name, exercises: allGymExercises(), map };
    if (sheet >= 0 && sheets[sheet]) return analyze(sheets[sheet]!.grid, opts);
    // Todas las hojas juntas (sin corregir columnas: cada una con lo que se detectó).
    const all = sheets.map((x) => analyze(x.grid, { ...opts, map: {} }));
    return {
      ...all[0]!,
      headers: [] as string[],
      records: all.flatMap((a) => a.records).sort((a, b) => a.date.localeCompare(b.date)),
      skipped: all.reduce((n, a) => n + a.skipped, 0),
      others: all.reduce((n, a) => n + a.others, 0),
      layout: "mixed",
    };
  }, [sheets, sheet, map, player.name]);
  const gym = result?.records.filter((r) => r.kind === "gym") ?? [];
  const tests = result?.records.filter((r) => r.kind === "test") ?? [];
  const days = new Set(gym.map((r) => r.date)).size;
  const fresh = [...new Set(gym.filter((r) => r.kind === "gym" && !r.exerciseId).map((r) => r.name))];

  const run = async () => {
    if (!result?.records.length) return;
    setError(null);
    try {
      const r = await importRecords(result.records, player.id, getStore(), setBusy);
      setBusy(null);
      setDone(
        [r.days && `${r.days} ${r.days === 1 ? "día" : "días"} de gimnasio (${r.sets} ejercicios)`, r.tests && `${r.tests} ${r.tests === 1 ? "test" : "tests"}`, r.created && `${r.created} ${r.created === 1 ? "ejercicio nuevo" : "ejercicios nuevos"} en tu biblioteca`]
          .filter(Boolean)
          .join(", ") + ".",
      );
      await onDone();
    } catch (e) {
      setBusy(null);
      setError(e instanceof Error ? e.message : "No se pudo cargar.");
    }
  };

  return (
    <>
      <button type="button" className="font-semibold text-rust" onClick={() => input.current?.click()} disabled={!!busy}>
        {busy && !sheets ? "Leyendo…" : "Subir Excel"}
      </button>
      <input ref={input} type="file" accept=".xlsx,.csv,.tsv,.txt,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      {sheets && (
        <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="import-title">
          <button type="button" className="sheet-backdrop absolute inset-0 bg-ink/40" aria-label="Cerrar" onClick={() => !busy && close()} />
          <div className="sheet relative flex max-h-[92dvh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl md:p-7">
            <div className="mx-auto -mt-2 h-1.5 w-10 rounded-full bg-sand md:hidden" aria-hidden="true" />
            <div>
              <p className="eyebrow mb-1">Subir planilla · {player.name}</p>
              <h2 id="import-title" className="text-2xl font-bold">
                {done ? "Listo, ya está en su ficha" : "Esto encontré"}
              </h2>
              {!done && <p className="truncate text-sm text-soft">{file}</p>}
            </div>

            {done ? (
              <>
                <p className="text-soft">Quedaron cargados {done} Desde ahora seguís cargando en Rombo y su progreso arranca con esta historia.</p>
                <button type="button" className="btn-primary" onClick={close}>
                  Ver la ficha
                </button>
              </>
            ) : (
              <>
                {sheets.length > 1 && (
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Hoja
                    <select className="field" value={sheet} onChange={(e) => (setSheet(Number(e.target.value)), setMap({}))}>
                      <option value={-1}>Todas las hojas</option>
                      {sheets.map((s, i) => (
                        <option key={i} value={i}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {result && result.records.length > 0 ? (
                  <div className="rounded-2xl bg-paper p-4">
                    <p className="font-semibold">
                      {[days && `${days} ${days === 1 ? "día" : "días"} de gimnasio (${gym.length} ejercicios)`, tests.length && `${tests.length} ${tests.length === 1 ? "test" : "tests"}`].filter(Boolean).join(" y ")}
                    </p>
                    <p className="mt-1 text-sm text-soft">
                      Del {formatDate(result.records[0]!.date)} al {formatDate(result.records[result.records.length - 1]!.date)} · {LAYOUT[result.layout]}
                    </p>
                    {(result.skipped > 0 || result.others > 0) && (
                      <p className="mt-1 text-sm text-soft">
                        {[result.others > 0 && `${result.others} filas de otros jugadores`, result.skipped > 0 && `${result.skipped} filas sin fecha o sin datos`].filter(Boolean).join(" y ")} no se cargan.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="rounded-2xl bg-gold/30 p-4 text-sm">
                    No encontré fechas con ejercicios, kilos o tests{result?.others ? ` de ${player.name} (hay ${result.others} filas de otros jugadores)` : ""}. Revisá que haya una columna con la fecha, o corregí las columnas abajo.
                  </p>
                )}

                {fresh.length > 0 && (
                  <p className="text-sm text-soft">
                    <b className="text-ink">Nuevos en tu biblioteca:</b> {fresh.join(", ")}. No los encontré entre los ejercicios de Rombo y se crean como tuyos.
                  </p>
                )}

                {result && result.records.length > 0 && (
                  <ul className="divide-y divide-sand rounded-2xl ring-1 ring-sand">
                    {result.records.slice(0, 8).map((r, i) => (
                      <li key={i} className="flex items-baseline gap-3 px-3 py-2 text-sm">
                        <span className="w-16 flex-none text-mute">{formatDate(r.date).replace(/^\w+,\s*/, "")}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {r.kind === "test" ? (testByKey.get(r.test)?.name ?? r.name) : r.name}
                          {r.kind === "gym" && !r.exerciseId && <span className="ml-1.5 rounded bg-gold/40 px-1 text-[10px] font-bold uppercase">nuevo</span>}
                        </span>
                        <span className="flex-none text-soft">{line(r)}</span>
                      </li>
                    ))}
                    {result.records.length > 8 && <li className="px-3 py-2 text-sm text-mute">y {result.records.length - 8} más…</li>}
                  </ul>
                )}

                {result && result.headers.length > 0 && (
                  <div>
                    <button type="button" className="text-sm font-semibold text-rust" aria-expanded={fix} onClick={() => setFix(!fix)}>
                      {fix ? "Listo con las columnas" : "¿Algo salió mal? Corregir columnas"}
                    </button>
                    {fix && (
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        {EDITABLE.map((f) => (
                          <label key={f} className="flex flex-col gap-1 text-xs font-semibold text-soft">
                            {FIELD_LABEL[f]}
                            <select
                              className="field text-sm"
                              value={result.map[f] ?? ""}
                              onChange={(e) => setMap((m) => ({ ...m, [f]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                            >
                              <option value="">—</option>
                              {result.headers.map((h, i) => (
                                <option key={i} value={i}>
                                  {h || `Columna ${i + 1}`}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {error && <p className="text-sm text-rival">{error}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className="btn-ghost" onClick={close} disabled={!!busy}>
                    Cancelar
                  </button>
                  <button type="button" className={cx("btn-primary", !result?.records.length && "opacity-50")} onClick={run} disabled={!!busy || !result?.records.length}>
                    {busy ?? "Cargar a la ficha"}
                  </button>
                </div>
                <p className="text-xs text-mute">Excel (.xlsx) o CSV. Sirve cualquier planilla con fechas: una fila por ejercicio, una columna por ejercicio o una columna por día.</p>
              </>
            )}
          </div>
        </div>
      )}
      {error && !sheets?.length && <span className="text-sm text-rival">{error}</span>}
    </>
  );
}
