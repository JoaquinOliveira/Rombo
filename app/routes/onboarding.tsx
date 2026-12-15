import { redirect, useNavigate } from "react-router";
import type { Route } from "./+types/onboarding";
import { Wordmark } from "~/components/Logo";
import { ProfileForm } from "~/components/ProfileForm";
import { getStore } from "~/lib/store";

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const store = getStore();
  // Al volver del link del mail, Supabase tarda un instante en guardar la sesión.
  let user = await store.getUser();
  if (!user && store.mode === "supabase") {
    await new Promise((r) => setTimeout(r, 600));
    user = await store.getUser();
  }
  if (!user) return redirect("/entrar");
  // Un jugador que venía de su link de vinculación vuelve ahí.
  const next = localStorage.getItem("rombo.next");
  if (next) {
    localStorage.removeItem("rombo.next");
    return redirect(next);
  }
  const profile = await store.getProfile();
  if (profile) return redirect("/app");
  // Si ya es jugador vinculado, va a su plan (salvo que quiera armar un perfil de entrenador).
  if (store.mode === "supabase" && !new URL(request.url).searchParams.has("entrenador") && (await store.athleteHome()).length) return redirect("/jugador");
  return { email: user.email };
}

export default function Onboarding({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate();
  const guess = loaderData.email ? loaderData.email.split("@")[0]!.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Wordmark />
      <p className="eyebrow mt-10">Paso 1 de 1</p>
      <h1 className="mt-2 text-4xl font-bold">Armemos tu perfil de entrenador</h1>
      <p className="mt-2 text-soft">Te lleva un minuto. Después lo podés cambiar cuando quieras.</p>
      <div className="card mt-8 p-6">
        <ProfileForm
          initial={{ fullName: guess, club: "", role: "Entrenador", bio: "", categories: [], avatarUrl: null }}
          submitLabel="Crear mi perfil"
          onSubmit={async (p) => {
            await getStore().saveProfile(p);
            navigate("/app");
          }}
        />
      </div>
    </div>
  );
}
