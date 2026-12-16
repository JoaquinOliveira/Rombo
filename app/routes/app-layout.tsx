import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, redirect, useLocation, useNavigate, useRevalidator, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/app-layout";
import { Avatar } from "~/components/bits";
import { ClubMark, Wordmark } from "~/components/Logo";
import { brandVars } from "~/lib/brand";
import { ensureGym, flushOutbox, getStore, pendingUploads, type Club } from "~/lib/store";
import type { AppUser, Profile } from "~/lib/types";
import { getScope, setScope, type Scope } from "~/lib/scope";
import { cx } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const user = await store.getUser();
  if (!user) throw redirect("/entrar");
  const profile = await store.getProfile();
  if (!profile) throw redirect("/bienvenida");
  await ensureGym();
  const club = await store.getClub().catch(() => null);
  return { user, profile, mode: store.mode, club };
}

export function useAppData() {
  return useRouteLoaderData("routes/app-layout") as { user: AppUser; profile: Profile; mode: "supabase" | "demo"; club: Club | null };
}

/** Nombre del compañero de club que armó algo (null si es mío o no hay club). */
export function useOwnerName() {
  // Fuera de la app del entrenador (por ejemplo, en el link del jugador) no hay club.
  const { user, club } = useAppData() ?? { user: null, club: null };
  return (ownerId: string | undefined) => {
    if (!club || !user || !ownerId || ownerId === user.id) return null;
    return club.members.find((m) => m.userId === ownerId)?.fullName.split(" ")[0] ?? null;
  };
}

const NAV = [
  { to: "/app", label: "Inicio", end: true, icon: "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { to: "/app/ejercicios", label: "Biblioteca", end: false, icon: "M12 2l10 10-10 10L2 12z", also: "/app/gimnasio" },
  { to: "/app/sesiones", label: "Sesiones", end: false, icon: "M5 4h14v17H5zM8 9h8M8 13h8M8 17h5" },
  { to: "/app/estadisticas", label: "Estadísticas", end: false, icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { to: "/app/avisos", label: "Avisos", end: false, icon: "M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 010 6M19 6a8 8 0 010 12" },
  { to: "/app/grupos", label: "Grupos", end: false, icon: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 010 6.5M18 14.8c2.4.6 4 2.4 4 5.2" },
  { to: "/app/perfil", label: "Perfil", end: false, icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Sin señal: avisa que se ve lo último guardado y cuántas asistencias faltan subir. Al volver la señal, las sube. */
function ConnectionBar() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const { revalidate } = useRevalidator();
  useEffect(() => {
    const count = () => void pendingUploads().then(setPending);
    const sync = async () => {
      setOnline(navigator.onLine);
      if (navigator.onLine && (await flushOutbox())) revalidate();
      count();
    };
    void sync();
    const off = () => setOnline(false);
    window.addEventListener("online", sync);
    window.addEventListener("offline", off);
    window.addEventListener("rombo-outbox", count);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", off);
      window.removeEventListener("rombo-outbox", count);
    };
  }, [revalidate]);
  if (online && !pending) return null;
  return (
    <div className={cx("px-4 py-1.5 text-center text-sm font-medium print:hidden", online ? "bg-gold text-ink" : "bg-ink text-paper")} role="status">
      {online
        ? `Subiendo ${pending === 1 ? "1 asistencia guardada" : `${pending} asistencias guardadas`} sin señal…`
        : `Sin señal: ves lo último que cargaste. La asistencia se guarda en el teléfono y se sube sola${pending ? ` (${pending} por subir)` : ""}.`}
    </div>
  );
}

/** En un club: ver lo mío (por defecto) o todo el club, por ejemplo para cubrir la sesión de otro entrenador. */
function ScopeToggle({ club }: { club: string }) {
  const { revalidate } = useRevalidator();
  const [scope, set] = useState<Scope>(getScope);
  const pick = (s: Scope) => {
    setScope(s);
    set(s);
    void revalidate();
  };
  return (
    <div className="ml-auto flex flex-none rounded-full bg-paper-2 p-0.5 text-sm font-semibold" role="group" aria-label={`Qué ver de ${club}`}>
      {(
        [
          ["mine", "Míos"],
          ["club", "Club"],
        ] as const
      ).map(([k, l]) => (
        <button key={k} aria-pressed={scope === k} title={k === "club" ? `Todo ${club}` : "Mis jugadores y sesiones"} onClick={() => pick(k)} className={cx("rounded-full px-2.5 py-1.5 sm:px-3", scope === k ? "bg-ink text-paper" : "text-soft hover:text-ink")}>
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Lo que hace que en el celular se sienta app: hacia dónde se desliza la
 * pantalla (adelante, atrás o cambio de pestaña) y deslizar desde el borde
 * izquierdo para volver, que en la app instalada en iPhone no viene solo.
 */
function useAppGestures() {
  const navigate = useNavigate();
  useEffect(() => {
    const root = document.documentElement;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a,button");
      root.dataset.nav = a?.getAttribute("data-nav") ?? "forward";
    };
    const pop = () => (root.dataset.nav = "back");
    let start: { x: number; y: number } | null = null;
    const down = (e: TouchEvent) => {
      const t = e.touches[0]!;
      start = t.clientX < 24 ? { x: t.clientX, y: t.clientY } : null;
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const t = e.changedTouches[0]!;
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      start = null;
      if (dx < 70 || dy > 60) return;
      const back = document.querySelector<HTMLAnchorElement>("#mobile-back a");
      root.dataset.nav = "back";
      if (back) back.click();
      else if (window.history.state?.idx > 0) navigate(-1);
    };
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop);
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop);
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
    };
  }, [navigate]);
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const { profile, mode, club } = loaderData;
  const branded = !!club && (!!club.logo || !!club.color);
  const { pathname } = useLocation();
  const active = (n: (typeof NAV)[number], isActive: boolean) => isActive || (!!n.also && pathname.startsWith(n.also));
  useAppGestures();
  const navigate = useNavigate();
  const exitDemo = async () => {
    await getStore().signOut();
    navigate("/entrar");
  };
  return (
    <div className="min-h-dvh pb-36 md:pb-0 print:pb-0" style={brandVars(club?.color) as React.CSSProperties}>
      {mode === "demo" && (
        <div className="flex items-center justify-center gap-3 bg-gold px-4 py-1.5 text-sm font-medium text-ink print:hidden">
          <span>Modo demo: se guarda solo en este navegador.</span>
          <button type="button" className="tap flex-none rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper" onClick={exitDemo}>
            Salir
          </button>
        </div>
      )}
      {mode === "supabase" && <ConnectionBar />}
      <header className="sticky top-0 z-20 border-b border-sand bg-paper/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:gap-6">
          <div id="mobile-back" className="flex min-w-0 flex-1 md:hidden" />
          <NavLink to="/app" aria-label="Inicio" className="brand min-w-0" viewTransition data-nav="tab">
            {branded ? <ClubMark name={club!.name} logo={club!.logo} /> : <Wordmark />}
          </NavLink>
          <nav className="ml-4 hidden gap-1 md:flex" aria-label="Principal">
            {NAV.filter((n) => n.to !== "/app/perfil").map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} viewTransition data-nav="tab" className={({ isActive }) => cx("rounded-lg px-3 py-2 font-medium", active(n, isActive) ? "bg-ink text-paper" : "text-soft hover:text-ink")}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          {loaderData.club && <ScopeToggle club={loaderData.club.name} />}
          <NavLink viewTransition to="/app/perfil" className={cx("flex flex-none items-center gap-3 rounded-full p-1 hover:bg-white lg:pr-3", !loaderData.club && "ml-auto")} aria-label="Mi perfil">
            <Avatar profile={profile} size="size-9 text-sm" />
            <span className="hidden text-sm font-semibold lg:inline">{profile.fullName}</span>
          </NavLink>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto hidden max-w-6xl md:flex flex-wrap gap-x-4 gap-y-1 px-4 pb-8 text-xs text-mute print:hidden">
        <Link viewTransition to="/terminos" className="hover:text-ink">
          Términos
        </Link>
        <Link viewTransition to="/privacidad" className="hover:text-ink">
          Privacidad
        </Link>
      </footer>
      <nav className="app-tabbar fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-sand bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden" aria-label="Principal">
        {NAV.filter((n) => n.to !== "/app/perfil" && n.to !== "/app/avisos").map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} viewTransition data-nav="tab" className={({ isActive }) => cx("tap group flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active(n, isActive) ? "text-ink" : "text-mute")}>
            {({ isActive }) => (
              <>
                <span className={cx("grid h-8 w-14 place-items-center rounded-full transition-colors", active(n, isActive) && "bg-orange/20")}>
                  <Icon d={n.icon} />
                </span>
                {n.to === "/app/estadisticas" ? "Datos" : n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
