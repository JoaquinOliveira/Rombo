import { useOwnerName } from "./app-layout";
import { useState } from "react";
import { Link, redirect, useNavigate } from "react-router";
import type { Route } from "./+types/match-edit";
import { AssignPicker } from "~/components/AssignPicker";
import { VENUES } from "~/lib/session-text";
import { getStore, type SessionInput } from "~/lib/store";
import type { Venue } from "~/lib/types";
import { cx, formatDate, todayLocal } from "~/lib/util";

export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, logs] = await Promise.all([store.listGroups(), store.listPlayers(), store.listLogs()]);
  if (params.id) {
    const s = await store.getSession(params.id);
    if (!s) throw new Response("No encontrado", { status: 404 });
    if (s.kind !== "match") throw redirect(`/app/sesiones/${s.id}`);
    const { createdAt: _c, updatedAt: _u, ...input } = s;
    const played = logs.filter((l) => l.sessionId === s.id && l.done);
    return { input: input as SessionInput, groups, players, played, editing: true };
  }
  const sp = new URL(request.url).searchParams;
  const fecha = sp.get("fecha") ?? "";
  const input: SessionInput = {
    title: "",
    category: "",
    goal: "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : todayLocal(),
    items: [],
    gym: [],
    period: "",
    groupIds: groups.length === 1 ? [groups[0]!.id] : [],
    playerIds: [],
    kind: "match",
    rival: "",
    venue: "",
    result: "",
  };
  return { input, groups, players, played: [], editing: false };
}

const splitResult = (r: string) => {
  const m = r.match(/^(\d+)\s*-\s*(\d+)$/);
  return m ? [m[1]!, m[2]!] : ["", ""];
};

/** Un partido: rival, condición, resultado y a qué grupo es. Después se cargan los convocados. */
export default function MatchEdit({ loaderData }: Route.ComponentProps) {
  const { input, groups, players, played, editing } = loaderData;
  const by = useOwnerName()((input as { ownerId?: string }).ownerId);
  const navigate = useNavigate();
  const [s, setS] = useState<SessionInput>(input);
  const [[ours, theirs], setScore] = useState(splitResult(input.result));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof SessionInput>(k: K, v: SessionInput[K]) => setS((x) => ({ ...x, [k]: v }));
  const goals = played.reduce((t, l) => t + (l.goals ?? 0), 0);

  const save = async (then?: "convocados") => {
    if (!s.rival.trim()) return setMsg("Poné contra quién juegan.");
    if ((ours === "") !== (theirs === "")) return setMsg("Completá los dos lados del resultado, o dejalo vacío.");
    setBusy(true);
    setMsg(null);
    try {
      const out: SessionInput = { ...s, rival: s.rival.trim(), title: `vs ${s.rival.trim()}`, result: ours !== "" ? `${ours}-${theirs}` : "" };
      const saved = await getStore().saveSession(out);
      setS({ ...out, id: saved.id });
      if (then) navigate(`/app/sesiones/${saved.id}/asistencia`);
      else if (!editing) navigate(`/app/partidos/${saved.id}`, { replace: true });
      else setMsg("Partido guardado.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!s.id || !window.confirm?.("¿Borrar este partido? También se borran los minutos y goles cargados.")) return;
    await getStore().deleteSession(s.id);
    navigate("/app/sesiones");
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Link to="/app/sesiones" className="text-sm font-semibold text-soft hover:text-ink">
          ← Sesiones
        </Link>
        <p className="eyebrow mt-3">{editing ? (by ? `Partido de ${by}` : "Partido") : "Nuevo partido"}</p>
        <h1 className="text-4xl font-bold md:text-5xl">{s.rival.trim() ? `vs ${s.rival.trim()}` : "Partido"}</h1>
        {editing && <p className="text-soft">{[formatDate(s.date), s.goal].filter(Boolean).join(" · ")}</p>}
      </div>

      {editing && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-xl font-bold">{played.length ? `Jugaron ${played.length}` : "Todavía no cargaste quién jugó"}</p>
            <p className="text-sm text-soft">{played.length ? `${played.reduce((t, l) => t + (l.minutes ?? 0), 0)} minutos en total · ${goals === 1 ? "1 gol" : `${goals} goles`}` : "Minutos, esfuerzo y goles de cada uno."}</p>
          </div>
          <button className="btn-primary w-full sm:w-auto" onClick={() => save("convocados")} disabled={busy}>
            {played.length ? "Editar convocados" : "Cargar convocados"}
          </button>
        </section>
      )}

      <section className="card flex flex-col gap-4">
        <label>
          <span className="label">Rival</span>
          <input className="field" id="match-rival" value={s.rival} maxLength={80} onChange={(e) => set("rival", e.target.value)} placeholder="Club Atlético Ejemplo" autoFocus={!editing} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Fecha</span>
            <input className="field" type="date" id="match-date" value={s.date ?? ""} onChange={(e) => set("date", e.target.value || null)} />
          </label>
          <label>
            <span className="label">Torneo o fecha</span>
            <input className="field" id="match-goal" value={s.goal} maxLength={80} onChange={(e) => set("goal", e.target.value)} placeholder="Liga · fecha 7" />
          </label>
        </div>
        <fieldset>
          <legend className="label">Condición</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.entries(VENUES) as [Exclude<Venue, "">, string][]).map(([k, l]) => (
              <button key={k} type="button" className="chip" aria-pressed={s.venue === k} onClick={() => set("venue", s.venue === k ? "" : k)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Resultado</legend>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <label className="flex flex-col items-center gap-1 text-xs text-soft">
              <input className="field w-20 text-center font-display text-2xl font-bold" inputMode="numeric" id="match-ours" value={ours} onChange={(e) => setScore([e.target.value.replace(/\D/g, "").slice(0, 2), theirs])} placeholder="–" />
              Nosotros
            </label>
            <span className="pb-5 font-display text-2xl font-bold text-soft">-</span>
            <label className="flex flex-col items-center gap-1 text-xs text-soft">
              <input className="field w-20 text-center font-display text-2xl font-bold" inputMode="numeric" id="match-theirs" value={theirs} onChange={(e) => setScore([ours, e.target.value.replace(/\D/g, "").slice(0, 2)])} placeholder="–" />
              Rival
            </label>
            <p className="w-full text-sm text-soft sm:w-auto sm:pb-5">Dejalo vacío hasta que se juegue.</p>
          </div>
        </fieldset>
        <div>
          <p className="label">Para quién</p>
          <AssignPicker groups={groups} players={players} groupIds={s.groupIds} playerIds={s.playerIds} onChange={(v) => setS((x) => ({ ...x, ...v }))} />
        </div>
      </section>

      {msg && (
        <p className={cx("text-sm font-medium", /guardado/.test(msg) ? "text-pitch" : "text-rival")} role={/guardado/.test(msg) ? "status" : "alert"}>
          {msg}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button className="btn-accent" onClick={() => save()} disabled={busy}>
          {busy ? "Guardando…" : "Guardar partido"}
        </button>
        {!editing && (
          <button className="btn-ghost" onClick={() => save("convocados")} disabled={busy}>
            Guardar y cargar convocados
          </button>
        )}
        {editing && (
          <button className="mt-2 self-center text-sm font-semibold text-rival sm:mt-0 sm:ml-auto" onClick={remove}>
            Borrar partido
          </button>
        )}
      </div>
    </div>
  );
}
