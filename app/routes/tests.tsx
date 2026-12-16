import { useState } from "react";
import { Link, useRevalidator } from "react-router";
import type { Route } from "./+types/tests";
import { Empty, PageHeader } from "~/components/bits";
import { scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import { fmtTest, isBetter, TESTS, testByKey } from "~/lib/tests";
import type { FitnessTest } from "~/lib/types";
import { cx, formatDate, todayLocal, enterNext } from "~/lib/util";

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [p0, g0, tests] = await Promise.all([store.listPlayers(), store.listGroups(), store.listTests()]);
  const { groups, players } = await scoped({ groups: g0, players: p0 });
  const sp = new URL(request.url).searchParams;
  return { players, groups, tests, initialGroup: sp.get("grupo") ?? "" };
}

/** Último y anterior resultado de un jugador en un test. */
function history(tests: FitnessTest[], playerId: string, key: string) {
  const list = tests.filter((t) => t.playerId === playerId && t.test === key).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  return { last: list.at(-1) ?? null, prev: list.at(-2) ?? null };
}

const parseValue = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Tests físicos: se toman a todo el grupo el mismo día y se ve cómo cambió cada uno. */
export default function Tests({ loaderData }: Route.ComponentProps) {
  const { players, groups, tests, initialGroup } = loaderData;
  const { revalidate } = useRevalidator();
  const [key, setKey] = useState(TESTS[0]!.key);
  const [group, setGroup] = useState(groups.some((g) => g.id === initialGroup) ? initialGroup : "");
  const [date, setDate] = useState(todayLocal());
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const def = testByKey.get(key)!;
  const roster = players.filter((p) => !group || p.groupIds.includes(group));
  const filled = roster.filter((p) => parseValue(values[p.id] ?? "") !== null);
  const bad = roster.filter((p) => (values[p.id] ?? "").trim() && parseValue(values[p.id]!) === null);

  const save = async () => {
    if (bad.length) return setMsg({ ok: false, text: `Revisá el valor de ${bad.map((p) => p.name.split(" ")[0]).join(", ")}.` });
    if (!filled.length) return setMsg({ ok: false, text: "Anotá al menos un resultado." });
    setBusy(true);
    try {
      await getStore().saveTests(filled.map((p) => ({ playerId: p.id, date, test: key, value: parseValue(values[p.id]!)! })));
      setValues({});
      setMsg({ ok: true, text: filled.length === 1 ? "Resultado guardado." : `${filled.length} resultados guardados.` });
      revalidate();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudo guardar." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader eyebrow="Seguimiento" title="Tests físicos" />
      {!players.length ? (
        <Empty title="Primero cargá a tus jugadores">
          <Link viewTransition to="/app/grupos" className="font-semibold text-rust">
            Armá tus grupos
          </Link>{" "}
          y después tomá los tests acá.
        </Empty>
      ) : (
        <section className="card flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <label>
              <span className="label">Test</span>
              <select className="field" id="test-kind" value={key} onChange={(e) => setKey(e.target.value)}>
                {TESTS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name} ({t.unit})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Fecha</span>
              <input className="field" type="date" id="test-date" max={todayLocal()} value={date} onChange={(e) => setDate(e.target.value || todayLocal())} />
            </label>
            {groups.length > 1 && (
              <label>
                <span className="label">Grupo</span>
                <select className="field" id="test-group" value={group} onChange={(e) => setGroup(e.target.value)}>
                  <option value="">Todos</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="text-sm text-soft">
            {def.how} {def.lower ? "Menos es mejor." : "Más es mejor."}
          </p>
          <ul className="divide-y divide-sand">
            {roster.map((p) => {
              const { last, prev } = history(tests, p.id, key);
              const better = last && prev ? isBetter(key, prev.value, last.value) : null;
              return (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <Link viewTransition to={`/app/jugadores/${p.id}`} className="block truncate font-semibold hover:text-rust">
                      {p.name}
                    </Link>
                    <p className="truncate text-xs text-soft">
                      {last ? (
                        <>
                          {fmtTest(key, last.value)} · {last.date.slice(8, 10)}/{last.date.slice(5, 7)}
                          {better !== null && prev && last.value !== prev.value && (
                            <span className={cx("font-semibold", better ? "text-pitch" : "text-rust")}>{better ? " · mejoró" : " · empeoró"}</span>
                          )}
                        </>
                      ) : (
                        "Sin resultados todavía"
                      )}
                      {p.status === "injured" ? " · lesionado" : ""}
                    </p>
                  </div>
                  <span className="relative w-32 flex-none">
                    <input
                      className="field pr-10 text-right"
                      inputMode="decimal"
                      id={`test-${p.id}`}
                      data-next
                      enterKeyHint="next"
                      onKeyDown={enterNext}
                      aria-label={`${def.name} de ${p.name}`}
                      value={values[p.id] ?? ""}
                      placeholder="–"
                      onChange={(e) => setValues((x) => ({ ...x, [p.id]: e.target.value.slice(0, 8) }))}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mute">{def.unit}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          {msg && (
            <p className={cx("text-sm font-medium", msg.ok ? "text-pitch" : "text-rival")} role={msg.ok ? "status" : "alert"}>
              {msg.text}
            </p>
          )}
          <button className="btn-accent w-full sm:w-auto sm:self-start" onClick={save} disabled={busy}>
            {busy ? "Guardando…" : filled.length ? `Guardar ${filled.length === 1 ? "1 resultado" : `${filled.length} resultados`}` : "Guardar resultados"}
          </button>
        </section>
      )}
    </div>
  );
}
