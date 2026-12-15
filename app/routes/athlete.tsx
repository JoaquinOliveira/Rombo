import { useState } from "react";
import { Link, redirect, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/athlete";
import { AthleteHome } from "~/components/AthleteHome";
import { Wordmark } from "~/components/Logo";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { getStore } from "~/lib/store";
import type { Exercise } from "~/lib/types";

export async function clientLoader() {
  const store = getStore();
  if (store.mode === "demo") return redirect("/app");
  const user = await store.getUser();
  if (!user) return redirect("/entrar");
  return { links: await store.athleteHome() };
}

// Los ejercicios de cancha propios del entrenador no se comparten todavía: se muestran los de la biblioteca base.
const exercises = new Map<string, Exercise>(BASE_EXERCISES.map((e) => [e.id, e]));

export default function Athlete({ loaderData }: Route.ComponentProps) {
  const { links } = loaderData;
  const [i, setI] = useState(0);
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const link = links[i];
  return (
    <div className="min-h-dvh">
      <header className="border-b border-sand bg-paper/90">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Wordmark />
          <button
            className="text-sm font-semibold text-soft hover:text-ink"
            onClick={async () => {
              await getStore().signOut();
              navigate("/");
            }}
          >
            Salir
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        {links.length > 1 && (
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Entrenadores">
            {links.map((l, j) => (
              <button key={l.player.id} className="chip" aria-pressed={i === j} onClick={() => setI(j)}>
                {l.coachName}
              </button>
            ))}
          </div>
        )}
        {link ? (
          <AthleteHome
            player={link.player}
            coachName={link.coachName}
            sessions={link.sessions}
            logs={link.logs}
            exercises={exercises}
            onSave={async (l) => {
              await getStore().saveMyLog(l);
              await revalidate();
            }}
          />
        ) : (
          <div className="card mt-6">
            <h1 className="text-3xl font-bold">Todavía no estás vinculado</h1>
            <p className="mt-2 text-soft">Pedile a tu entrenador el link de Rombo o tu código de 6 letras.</p>
            <JoinForm />
            <p className="mt-6 text-sm text-soft">
              ¿Sos entrenador?{" "}
              <Link to="/bienvenida?entrenador=1" className="font-semibold text-rust">
                Armá tu perfil
              </Link>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export function JoinForm({ initial = "" }: { initial?: string }) {
  const [code, setCode] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await getStore().joinWithCode(code);
          navigate("/jugador", { replace: true });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        <span className="label">Código</span>
        <input className="field text-center font-mono text-2xl tracking-[0.3em] uppercase" id="join-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC234" autoComplete="off" />
      </label>
      <button className="btn-accent" disabled={busy || code.trim().length < 6}>
        {busy ? "Vinculando…" : "Vincularme"}
      </button>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
