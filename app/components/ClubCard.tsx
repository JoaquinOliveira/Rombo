import { useState } from "react";
import { useRevalidator } from "react-router";
import { Avatar } from "./bits";
import { getStore, type Club } from "~/lib/store";

export const PENDING_CLUB = "rombo.club.invite";

/** Club o lugar de entrenamiento: los entrenadores que comparten jugadores, sesiones y registros. */
export function ClubCard({ club, me, mode, suggested }: { club: Club | null; me: string; mode: "supabase" | "demo"; suggested: string }) {
  const { revalidate } = useRevalidator();
  const [name, setName] = useState(suggested);
  const [code, setCode] = useState(() => {
    try {
      return localStorage.getItem(PENDING_CLUB) ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [renaming, setRenaming] = useState(false);

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ ok: true, text: ok });
      await revalidate();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudo." });
    } finally {
      setBusy(false);
    }
  };

  const intro = (
    <p className="text-sm text-soft">
      Los entrenadores del mismo lugar comparten jugadores, grupos, sesiones, asistencias y tests. Si un día lo entrena otro, ve todo su historial y puede cargar la asistencia.
    </p>
  );
  const feedback = msg && (
    <p className={`text-sm font-medium ${msg.ok ? "text-pitch" : "text-rival"}`} role={msg.ok ? "status" : "alert"}>
      {msg.text}
    </p>
  );

  if (!club)
    return (
      <section className="card flex flex-col gap-4" id="club">
        <div>
          <p className="eyebrow mb-1">Trabajo en equipo</p>
          <h2 className="text-2xl font-bold">Club o lugar de entrenamiento</h2>
        </div>
        {intro}
        {mode === "demo" ? (
          <p className="rounded-xl bg-paper p-3 text-sm text-soft">Disponible con cuenta. En el modo demo los datos quedan solo en este navegador.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <form
              className="flex flex-col gap-2 rounded-xl bg-paper p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await getStore().joinClub(code);
                  try {
                    localStorage.removeItem(PENDING_CLUB);
                  } catch {}
                }, "Listo, ya estás en el club.");
              }}
            >
              <label className="label mb-0" htmlFor="club-code">
                Me invitaron: tengo un código
              </label>
              <input className="field font-mono uppercase tracking-widest" id="club-code" value={code} maxLength={12} placeholder="ABCD2345" onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button className="btn-primary" disabled={busy || code.trim().length < 6}>
                Unirme
              </button>
            </form>
            <form
              className="flex flex-col gap-2 rounded-xl bg-paper p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => getStore().createClub(name), "Club creado. Mandales el código a los otros entrenadores.");
              }}
            >
              <label className="label mb-0" htmlFor="club-name">
                Armar uno nuevo
              </label>
              <input className="field" id="club-name" value={name} maxLength={80} placeholder="Thunder, Club Atlético…" onChange={(e) => setName(e.target.value)} />
              <button className="btn-ghost" disabled={busy || !name.trim()}>
                Crear club
              </button>
            </form>
          </div>
        )}
        {feedback}
      </section>
    );

  const admin = club.role === "admin";
  const link = typeof window !== "undefined" ? `${window.location.origin}/club/${club.inviteCode}` : `/club/${club.inviteCode}`;
  const invite = `Sumate a ${club.name} en Rombo para compartir jugadores y sesiones: ${link} (código ${club.inviteCode}).`;
  return (
    <section className="card flex flex-col gap-4" id="club">
      <div>
        <p className="eyebrow mb-1">Club o lugar de entrenamiento</p>
        {renaming ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await getStore().renameClub(name);
                setRenaming(false);
              });
            }}
          >
            <input className="field" id="club-rename" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
            <button className="btn-primary" disabled={busy || !name.trim()}>
              Guardar
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold">{club.name}</h2>
            {admin && (
              <button
                className="text-sm font-semibold text-rust"
                onClick={() => {
                  setName(club.name);
                  setRenaming(true);
                }}
              >
                Cambiar nombre
              </button>
            )}
          </div>
        )}
      </div>
      {intro}

      <div>
        <p className="label">Entrenadores ({club.members.length})</p>
        <ul className="divide-y divide-sand rounded-xl bg-paper">
          {club.members.map((m) => (
            <li key={m.userId} className="flex items-center gap-3 p-2.5">
              <Avatar profile={{ fullName: m.fullName, avatarUrl: m.avatarUrl }} size="size-9 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {m.fullName}
                  {m.userId === me ? " (vos)" : ""}
                </span>
                <span className="block text-xs text-soft">{m.role === "admin" ? "Administra" : "Entrenador"}</span>
              </span>
              {admin && m.userId !== me && (
                <button
                  className="text-sm font-semibold text-rival"
                  disabled={busy}
                  onClick={() => window.confirm?.(`¿Sacar a ${m.fullName} del club? Deja de ver lo del club y el club deja de ver lo suyo.`) && run(() => getStore().removeClubMember(m.userId))}
                >
                  Sacar
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border-2 border-dashed border-sand p-3">
        <p className="label">Sumar a otro entrenador</p>
        <p className="font-mono text-2xl font-bold tracking-widest">{club.inviteCode}</p>
        <p className="mt-1 text-sm text-soft">Que entre con este link, o que ponga el código en su perfil.</p>
        <div className="actions mt-3">
          <a className="btn-accent" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer">
            Mandar por WhatsApp
          </a>
          <button
            className="btn-ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(invite);
                setMsg({ ok: true, text: "Invitación copiada." });
              } catch {
                setMsg({ ok: false, text: link });
              }
            }}
          >
            Copiar invitación
          </button>
        </div>
        {admin && (
          <button className="mt-3 text-sm font-semibold text-soft hover:text-ink" disabled={busy} onClick={() => run(() => getStore().renewClubCode(), "Código nuevo listo: el anterior ya no sirve.")}>
            Cambiar código
          </button>
        )}
      </div>
      {feedback}
      <button
        className="self-start text-sm font-semibold text-rival hover:underline"
        disabled={busy}
        onClick={() => window.confirm?.(`¿Salir de ${club.name}? Dejás de ver lo de los otros entrenadores (lo tuyo queda con vos).`) && run(() => getStore().leaveClub())}
      >
        Salir del club
      </button>
    </section>
  );
}
