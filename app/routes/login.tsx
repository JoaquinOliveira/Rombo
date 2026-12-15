import { useState } from "react";
import { Link, redirect, useNavigate, useSearchParams } from "react-router";
import { Wordmark } from "~/components/Logo";
import { getStore, startDemo, supabaseConfigured } from "~/lib/store";
import { getSupabase } from "~/lib/supabase";

export async function clientLoader() {
  const store = getStore();
  const user = await store.getUser();
  if (user) {
    const next = localStorage.getItem("rombo.next");
    if (next) {
      localStorage.removeItem("rombo.next");
      return redirect(next);
    }
    return redirect((await store.getProfile()) ? "/app" : "/bienvenida");
  }
  return null;
}

/** El ingreso con Google se prende cuando está configurado en Supabase (ver README). */
const googleEnabled = import.meta.env.VITE_GOOGLE_LOGIN === "1";

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const athlete = params.get("jugador") === "1";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/bienvenida` : undefined;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
    setBusy(false);
    if (error) setError("No pudimos mandar el mail. Revisá la dirección y probá de nuevo.");
    else setSent(true);
  };

  const google = async () => {
    setError(null);
    const { error } = await getSupabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) setError("No se pudo entrar con Google.");
  };

  const demo = () => {
    startDemo();
    navigate("/bienvenida");
  };

  return (
    <div className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 inline-block">
          <Wordmark />
        </Link>
        <div className="card p-6 md:p-8">
          <h1 className="text-3xl font-bold">{athlete ? "Entrá para ver tu plan" : "Entrá a Rombo"}</h1>
          <p className="mt-2 text-soft">{athlete ? "Con tu Google o tu mail. Después quedás vinculado a tu entrenador." : "Tu biblioteca, tus sesiones y tu perfil de entrenador, en cualquier dispositivo."}</p>

          {supabaseConfigured ? (
            sent ? (
              <p className="mt-6 rounded-xl bg-pitch/10 p-4 text-pitch" role="status">
                Te mandamos un link a <b>{email}</b>. Abrilo desde este dispositivo para entrar.
              </p>
            ) : (
              <>
                {googleEnabled && <button type="button" onClick={google} className="btn-ghost mt-6 w-full">
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 01-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 010-4.6V6.6H1.3a12 12 0 000 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 001.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
                  Seguir con Google
                </button>}
                {googleEnabled && <div className="my-5 flex items-center gap-3 text-sm text-mute">
                  <span className="h-px flex-1 bg-sand" /> o con tu mail <span className="h-px flex-1 bg-sand" />
                </div>}
                <form onSubmit={sendLink} className={googleEnabled ? "flex flex-col gap-3" : "mt-6 flex flex-col gap-3"}>
                  <label>
                    <span className="label">Mail</span>
                    <input className="field" id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@ejemplo.com" />
                  </label>
                  <button className="btn-primary" disabled={busy || !email}>
                    {busy ? "Enviando…" : "Mandarme el link para entrar"}
                  </button>
                </form>
              </>
            )
          ) : (
            <p className="mt-6 rounded-xl bg-paper-2 p-4 text-sm text-soft">Las cuentas todavía no están activadas en esta instalación. Podés probar todo en modo demo: se guarda en este navegador.</p>
          )}
          {error && <p className="mt-4 text-sm font-medium text-rival" role="alert">{error}</p>}

          {!athlete && <button type="button" onClick={demo} className="mt-6 w-full text-center text-sm font-semibold text-rust underline-offset-4 hover:underline">
            Probar sin cuenta (modo demo)
          </button>}
        </div>
      </div>
    </div>
  );
}
