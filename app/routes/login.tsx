import { useState } from "react";
import { Link, redirect, useNavigate } from "react-router";
import { Wordmark } from "~/components/Logo";
import { getStore, startDemo, supabaseConfigured } from "~/lib/store";
import { getSupabase } from "~/lib/supabase";
import { cx } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const user = await store.getUser();
  if (user) {
    return redirect((await store.getProfile()) ? "/app" : "/bienvenida");
  }
  return null;
}

/** El ingreso con Google se prende cuando está configurado en Supabase (ver README). */
const googleEnabled = import.meta.env.VITE_GOOGLE_LOGIN === "1";

export default function Login() {
  const navigate = useNavigate();
  // "Empezar" en la portada abre directo en "Crear cuenta".
  const [mode, setMode] = useState<"in" | "up">(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("crear") ? "up" : "in"));
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<"" | "link" | "confirm">("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/bienvenida` : undefined;
  const pick = (m: "in" | "up") => {
    setMode(m);
    setError(null);
  };

  const sendLink = async () => {
    if (!email.trim()) return setError("Escribí tu mail y te mandamos un link para entrar.");
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
    setBusy(false);
    if (error) setError("No pudimos mandar el mail. Revisá la dirección y probá de nuevo en un rato.");
    else setSent("link");
  };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) return navigate("/bienvenida");
    setError(/confirm/i.test(error.message) ? "Todavía no confirmaste tu mail: buscá el mail de Rombo (mirá en spam)." : "Mail o contraseña incorrectos.");
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("La contraseña tiene que tener al menos 8 caracteres.");
    setBusy(true);
    setError(null);
    const { data, error } = await getSupabase().auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo } });
    setBusy(false);
    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        setMode("in");
        return setError("Ya hay una cuenta con ese mail: entrá con tu contraseña.");
      }
      return setError(/password/i.test(error.message) ? "Esa contraseña es muy débil: probá con una más larga." : "No pudimos crear la cuenta. Probá de nuevo en un rato.");
    }
    // Sin confirmación de mail entra directo; si la piden, le avisamos.
    if (data.session) navigate("/bienvenida");
    else if (data.user && !data.user.identities?.length) {
      setMode("in");
      setError("Ya hay una cuenta con ese mail: entrá con tu contraseña.");
    } else setSent("confirm");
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
        <Link viewTransition to="/" className="mb-8 inline-block">
          <Wordmark />
        </Link>
        <div className="card p-6 md:p-8">
          <h1 className="text-3xl font-bold">{mode === "up" ? "Creá tu cuenta" : "Entrá a Rombo"}</h1>
          <p className="mt-2 text-soft">Para entrenadores. Tus jugadores no necesitan cuenta: les mandás su link personal.</p>

          {supabaseConfigured ? (
            sent ? (
              <p className="mt-6 rounded-xl bg-pitch/10 p-4 text-pitch" role="status">
                {sent === "link" ? (
                  <>
                    Te mandamos un link a <b>{email}</b>. Abrilo desde este dispositivo para entrar.
                  </>
                ) : (
                  <>
                    Te mandamos un mail a <b>{email}</b> para confirmar tu cuenta. Tocá el link y listo (si no llega, mirá en spam).
                  </>
                )}
              </p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-2 rounded-xl bg-paper-2 p-1" role="tablist" aria-label="Entrar o crear cuenta">
                  {(
                    [
                      ["in", "Entrar"],
                      ["up", "Crear cuenta"],
                    ] as const
                  ).map(([m, l]) => (
                    <button key={m} type="button" role="tab" aria-selected={mode === m} className={cx("tap min-h-10 rounded-lg text-sm font-semibold", mode === m ? "seg-on shadow-sm" : "text-soft")} onClick={() => pick(m)}>
                      {l}
                    </button>
                  ))}
                </div>
                {googleEnabled && <button type="button" onClick={google} className="btn-ghost mt-5 w-full">
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 01-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 010-4.6V6.6H1.3a12 12 0 000 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 001.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
                  Seguir con Google
                </button>}
                {googleEnabled && <div className="my-5 flex items-center gap-3 text-sm text-mute">
                  <span className="h-px flex-1 bg-sand" /> o con tu mail <span className="h-px flex-1 bg-sand" />
                </div>}
                <form onSubmit={mode === "in" ? signIn : signUp} className="mt-5 flex flex-col gap-3">
                  <label>
                    <span className="label">Mail</span>
                    <input className="field" id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@ejemplo.com" />
                  </label>
                  <label>
                    <span className="label">{mode === "in" ? "Contraseña" : "Elegí una contraseña"}</span>
                    <input className="field" id="login-password" type="password" required autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "up" ? "Al menos 8 caracteres" : undefined} />
                  </label>
                  <button className="btn-primary" disabled={busy || !email || !password}>
                    {busy ? (mode === "in" ? "Entrando…" : "Creando…") : mode === "in" ? "Entrar" : "Crear mi cuenta"}
                  </button>
                  {mode === "in" && (
                    <button type="button" className="text-sm font-semibold text-soft hover:text-ink" onClick={sendLink} disabled={busy}>
                      Me olvidé la contraseña: mandame un link
                    </button>
                  )}
                </form>
              </>
            )
          ) : (
            <p className="mt-6 rounded-xl bg-paper-2 p-4 text-sm text-soft">Las cuentas todavía no están activadas en esta instalación. Podés probar todo en modo demo: se guarda en este navegador.</p>
          )}
          {error && <p className="mt-4 text-sm font-medium text-rival" role="alert">{error}</p>}

          <button type="button" onClick={demo} className="mt-6 w-full text-center text-sm font-semibold text-rust underline-offset-4 hover:underline">
            Probar sin cuenta (modo demo)
          </button>
          <p className="mt-4 text-center text-xs text-mute">
            Al entrar aceptás los <Link viewTransition to="/terminos" className="underline">términos</Link> y la <Link viewTransition to="/privacidad" className="underline">política de privacidad</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
