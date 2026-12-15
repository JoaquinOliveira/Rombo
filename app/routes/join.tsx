import { Link, redirect } from "react-router";
import type { Route } from "./+types/join";
import { JoinForm } from "./athlete";
import { Wordmark } from "~/components/Logo";
import { getStore } from "~/lib/store";

export const NEXT_KEY = "rombo.next";

/** Link que el entrenador le manda al jugador: /unirme/CODIGO. */
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const code = (params.code ?? "").toUpperCase();
  if (store.mode === "demo") return { code, demo: true, error: null };
  const user = await store.getUser();
  if (!user) {
    // Después de entrar con Google o con el mail, vuelve acá.
    localStorage.setItem(NEXT_KEY, `/unirme/${code}`);
    return redirect("/entrar?jugador=1");
  }
  localStorage.removeItem(NEXT_KEY);
  try {
    await store.joinWithCode(code);
    return redirect("/jugador");
  } catch (e) {
    return { code, demo: false, error: e instanceof Error ? e.message : "No se pudo vincular." };
  }
}

export default function Join({ loaderData }: Route.ComponentProps) {
  const { code, demo, error } = loaderData;
  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-md">
        <Wordmark />
        <div className="card mt-8 p-6">
          <h1 className="text-3xl font-bold">Sumate al plan de tu entrenador</h1>
          {demo ? (
            <p className="mt-3 text-soft">
              Estás en modo demo, que no tiene cuentas de jugador. Para ver cómo lo vería un jugador, entrá a su ficha y tocá “Ver la app como…”.{" "}
              <Link to="/app" className="font-semibold text-rust">
                Volver
              </Link>
            </p>
          ) : (
            <>
              {error && (
                <p className="mt-3 rounded-xl bg-rival/10 p-3 text-sm font-medium text-rival" role="alert">
                  {error}
                </p>
              )}
              <JoinForm initial={code} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
