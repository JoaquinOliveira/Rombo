import { useState } from "react";
import { Link, redirect, useNavigate } from "react-router";
import type { Route } from "./+types/onboarding";
import { Wordmark } from "~/components/Logo";
import { ProfileForm } from "~/components/ProfileForm";
import { demoLeftovers, discardDemo, getStore, importDemoInto } from "~/lib/store";

export async function clientLoader() {
  const store = getStore();
  // Al volver del link del mail, Supabase tarda un instante en guardar la sesión.
  let user = await store.getUser();
  if (!user && store.mode === "supabase") {
    await new Promise((r) => setTimeout(r, 600));
    user = await store.getUser();
  }
  if (!user) return redirect("/entrar");
  const profile = await store.getProfile();
  if (profile) return redirect("/app");
  return { email: user.email, demo: store.mode === "supabase" ? demoLeftovers() : null };
}

export default function Onboarding({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate();
  const [terms, setTerms] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [bring, setBring] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const { demo } = loaderData;
  const guess = loaderData.email ? loaderData.email.split("@")[0]!.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <div className="flex items-center justify-between gap-4">
        <Wordmark />
        <button
          type="button"
          className="tap -mr-2 flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-soft hover:text-ink"
          onClick={async () => {
            await getStore().signOut();
            navigate("/entrar");
          }}
        >
          {getStore().mode === "demo" ? "‹ Volver" : "Salir"}
        </button>
      </div>
      <p className="eyebrow mt-10">Bienvenido</p>
      <h1 className="mt-2 text-4xl font-bold">Armemos tu perfil de entrenador</h1>
      <p className="mt-2 text-soft">Te lleva un minuto. Después lo podés cambiar cuando quieras.</p>
      <div className="card mt-8 flex flex-col gap-6 p-6">
        {demo && (
          <label className="flex items-start gap-3 rounded-xl bg-paper-2 p-3 text-sm">
            <input type="checkbox" className="mt-1 size-4" checked={bring} onChange={(e) => setBring(e.target.checked)} />
            <span>
              <b>Traer lo que armaste en la demo</b>: {[demo.exercises && `${demo.exercises} ejercicios`, demo.gym && `${demo.gym} de gimnasio`, demo.sessions && `${demo.sessions} sesiones`, demo.groups && `${demo.groups} grupos`, demo.players && `${demo.players} jugadores`].filter(Boolean).join(", ")}.
            </span>
          </label>
        )}
        <fieldset className="flex flex-col gap-3 text-sm">
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-1 size-4" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            <span>
              Acepto los{" "}
              <Link viewTransition to="/terminos" target="_blank" className="font-semibold text-rust underline">
                términos
              </Link>{" "}
              y la{" "}
              <Link viewTransition to="/privacidad" target="_blank" className="font-semibold text-rust underline">
                política de privacidad
              </Link>
              .
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-1 size-4" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} />
            <span>Si cargo a menores de edad, cuento con la autorización de sus padres o tutores, y los entrenamientos que asigno son responsabilidad mía o de mi club.</span>
          </label>
        </fieldset>
        <ProfileForm
          initial={{ fullName: guess, club: "", role: "Entrenador", bio: "", categories: [], avatarUrl: null, area: "both" }}
          submitLabel="Crear mi perfil"
          onSubmit={async (p) => {
            if (!terms || !guardian) throw new Error("Para seguir, marcá las dos casillas de arriba.");
            const store = getStore();
            await store.saveProfile(p);
            await store.acceptTerms();
            if (demo) {
              if (bring) {
                setStatus("Pasando lo de la demo a tu cuenta…");
                const skipped = await importDemoInto(store);
                if (skipped.length) window.alert?.(`No se pudieron pasar: ${skipped.join(", ")}. Por ahora hay un tope de equipos y jugadores por cuenta.`);
              } else discardDemo();
            }
            navigate("/app/empezar");
          }}
        />
        {status && (
          <p className="text-sm font-medium text-pitch" role="status">
            {status}
          </p>
        )}
      </div>
    </div>
  );
}
