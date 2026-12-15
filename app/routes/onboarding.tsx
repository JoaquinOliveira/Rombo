import { redirect, useNavigate } from "react-router";
import type { Route } from "./+types/onboarding";
import { Wordmark } from "~/components/Logo";
import { ProfileForm } from "~/components/ProfileForm";
import { getStore } from "~/lib/store";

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
