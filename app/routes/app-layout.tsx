import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, redirect, useLocation, useNavigate, useNavigation, useRevalidator, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/app-layout";
import { Avatar } from "~/components/bits";
import { ClubMark, Wordmark } from "~/components/Logo";
import { ensureGym, flushOutbox, getStore, pendingUploads, warmUp, type Club } from "~/lib/store";
import type { AppUser, Profile } from "~/lib/types";
import { getScope, setScope, type Scope } from "~/lib/scope";
import { cx, initials } from "~/lib/util";
import { rememberScreen } from "~/lib/crumbs";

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

const NAV: { to: string; label: string; end: boolean; icon: string; also?: string[] }[] = [
  { to: "/app", label: "Hoy", end: true, icon: "M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z" },
  { to: "/app/calendario", label: "Calendario", end: false, icon: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2", also: ["/app/sesiones", "/app/partidos"] },
  { to: "/app/grupos", label: "Plantel", end: false, icon: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 010 6.5M18 14.8c2.4.6 4 2.4 4 5.2", also: ["/app/jugadores"] },
  { to: "/app/ejercicios", label: "Biblioteca", end: false, icon: "M12 2l10 10-10 10L2 12z", also: ["/app/gimnasio"] },
  { to: "/app/mas", label: "Más", end: false, icon: "M3.5 12a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0zM10.5 12a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0zM17.5 12a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0z", also: ["/app/perfil", "/app/avisos", "/app/estadisticas", "/app/tests"] },
];

function Icon({ d, small }: { d: string; small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? "size-5" : "size-6"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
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
function ScopeToggle({ club, me }: { club: string; me: string }) {
  const { revalidate } = useRevalidator();
  const [scope, set] = useState<Scope>(getScope);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 2600);
    return () => clearTimeout(t);
  }, [note]);
  const pick = (s: Scope) => {
    if (s === scope) return;
    setScope(s);
    set(s);
    setNote(s === "mine" ? "Ves solo tus grupos, jugadores y sesiones" : `Ves todo ${club}: los grupos y sesiones de todos los entrenadores`);
    void revalidate();
  };
  const opts = [
    ["mine", initials(me), "Solo lo mío"],
    ["club", "Club", `Todo ${club}`],
  ] as const;
  return (
    <>
      <div className="ml-auto flex flex-none items-center rounded-full bg-paper-2 p-0.5 text-sm font-semibold" role="group" aria-label={`Qué ver de ${club}`}>
        {opts.map(([k, l, t]) => (
          <button key={k} type="button" aria-pressed={scope === k} aria-label={t} title={t} onClick={() => pick(k)} className={cx("rounded-full px-2.5 py-1.5 sm:px-3", scope === k ? "bg-ink text-paper" : "text-soft hover:text-ink", k === "mine" && "min-w-9 font-mono tracking-tight")}>
            {l}
          </button>
        ))}
      </div>
      {note && (
        <p role="status" className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+4.5rem)] z-50 mx-auto max-w-sm rounded-2xl bg-ink px-4 py-3 text-center text-sm font-medium text-paper shadow-lg">
          {note}
        </p>
      )}
    </>
  );
}

/**
 * Lo que hace que en el celular se sienta app: hacia dónde se desliza la
 * pantalla (adelante, atrás o cambio de pestaña) y deslizar desde el borde
 * izquierdo para volver, que en la app instalada en iPhone no viene solo.
 */
/**
 * Gestos de app: deslizar a los costados cambia de sección (o de mes en el
 * calendario, o de pestaña de abajo) y desde el borde izquierdo vuelve atrás.
 */
function useAppGestures(tabs: string[]) {
  const navigate = useNavigate();
  const tabsKey = tabs.join("|");
  useEffect(() => {
    const root = document.documentElement;
    const tabList = tabsKey.split("|");
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a,button");
      root.dataset.nav = a?.getAttribute("data-nav") ?? "forward";
    };
    const pop = () => (root.dataset.nav = "back");
    // Si el dedo arranca sobre algo que ya se mueve de costado, el gesto es de eso.
    const ownsSwipe = (el: Element | null) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (n.matches("input,textarea,select,[contenteditable],.sheet,[data-no-swipe]")) return true;
        if (n.scrollWidth > n.clientWidth + 2) {
          const ox = getComputedStyle(n).overflowX;
          if (ox === "auto" || ox === "scroll") return true;
        }
      }
      return false;
    };
    let start: { x: number; y: number; t: number; zone: boolean } | null = null;
    const down = (e: TouchEvent) => {
      const t = e.touches[0]!;
      const el = e.target as Element;
      // Sobre la grilla del calendario el gesto pasa de mes; en el resto de la pantalla, de pestaña.
      start = e.touches.length === 1 && !ownsSwipe(el) ? { x: t.clientX, y: t.clientY, t: Date.now(), zone: !!el.closest?.("[data-swipe-zone]") } : null;
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const t = e.changedTouches[0]!;
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      const edge = start.x < 24;
      const zone = start.zone;
      const fast = Date.now() - start.t < 600;
      start = null;
      // Bien horizontal: más del doble de lo que bajó, y un trecho razonable.
      if (Math.abs(dx) < (fast ? 60 : 90) || dy * 2 > Math.abs(dx)) return;
      const dir = dx < 0 ? "next" : "prev";
      const back = document.querySelector<HTMLAnchorElement>("#mobile-back a");
      if (edge && dir === "prev" && back) {
        root.dataset.nav = "back";
        back.click();
        return;
      }
      // 1) Sobre una zona propia (la grilla del calendario): lo que la pantalla diga, por ejemplo pasar de mes.
      const own = zone ? document.querySelector<HTMLElement>(`main [data-swipe="${dir}"]`) : null;
      if (own) return own.click();
      // 2) Las secciones de arriba de la página.
      const sec = document.querySelector('main nav[aria-label^="Secciones"]');
      if (sec) {
        const links = [...sec.querySelectorAll<HTMLAnchorElement>("a")];
        const i = links.findIndex((l) => l.getAttribute("aria-current") === "page");
        const to = links[i + (dir === "next" ? 1 : -1)];
        to?.click();
        return;
      }
      // 3) En una pantalla de adentro, deslizar a la derecha es volver.
      const i = tabList.indexOf(window.location.pathname.replace(/\/$/, ""));
      if (i < 0) {
        if (dir === "prev" && back) {
          root.dataset.nav = "back";
          back.click();
        }
        return;
      }
      // 4) En las pantallas principales, pasa a la pestaña de al lado.
      const to = tabList[i + (dir === "next" ? 1 : -1)];
      if (!to) return;
      root.dataset.nav = dir === "next" ? "forward" : "back";
      navigate(to, { viewTransition: true });
    };
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop);
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    document.addEventListener("touchcancel", () => (start = null), { passive: true });
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop);
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
    };
  }, [navigate, tabsKey]);
}

/** Datos al día y las otras pestañas listas para abrir al instante. */
function useFreshData() {
  const { revalidate } = useRevalidator();
  useEffect(() => {
    const t = setTimeout(warmUp, 600);
    const fresh = () => void revalidate();
    window.addEventListener("rombo:data", fresh);
    return () => {
      clearTimeout(t);
      window.removeEventListener("rombo:data", fresh);
    };
  }, [revalidate]);
}

/** Una línea finita arriba mientras carga una pantalla que tarda (no aparece si es al toque). */
function RouteProgress() {
  const busy = useNavigation().state === "loading";
  return <div aria-hidden="true" className="route-progress" data-on={busy || undefined} />;
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const { profile, mode, club } = loaderData;
  // El de gimnasio entra directo a su biblioteca.
  const myArea = club ? club.area : profile.area;
  const nav = NAV.map((n) => (n.to === "/app/ejercicios" && myArea === "gym" ? { ...n, to: "/app/gimnasio", also: ["/app/ejercicios"] } : n));
  const branded = !!club && (!!club.logo || !!club.color);
  const { pathname } = useLocation();
  // La pestaña a la que vas se marca al tocarla, aunque la pantalla todavía esté cargando.
  const going = useNavigation().location?.pathname ?? pathname;
  const active = (n: (typeof NAV)[number]) => (n.end ? going === n.to : going.startsWith(n.to)) || !!n.also?.some((a) => going.startsWith(a));
  useAppGestures(nav.map((n) => n.to));
  useFreshData();
  const { search } = useLocation();
  const navState = useNavigation().state;
  useEffect(() => {
    if (navState !== "idle") return;
    const t = setTimeout(() => rememberScreen(pathname + search), 50);
    return () => clearTimeout(t);
  }, [pathname, search, navState]);
  const navigate = useNavigate();
  const exitDemo = async () => {
    await getStore().signOut();
    navigate("/entrar");
  };
  return (
    <div className="min-h-dvh pb-[calc(var(--tabbar-h)+5.5rem)] md:pb-0 print:pb-0">
      {mode === "demo" && (
        <div className="flex items-center justify-center gap-3 bg-gold px-4 py-1.5 text-sm font-medium text-ink print:hidden">
          <span>Modo demo: se guarda solo en este navegador.</span>
          <button type="button" className="tap flex-none rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper" onClick={exitDemo}>
            Salir
          </button>
        </div>
      )}
      <RouteProgress />
      {mode === "supabase" && <ConnectionBar />}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] border-b border-sand bg-paper/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:gap-6">
          <div id="mobile-back" className="flex min-w-0 flex-1 md:hidden" />
          <NavLink to="/app" aria-label="Inicio" className="brand min-w-0" viewTransition data-nav="tab">
            {branded ? <ClubMark name={club!.name} logo={club!.logo} /> : <Wordmark />}
          </NavLink>
          <nav className="ml-4 hidden gap-1 md:flex" aria-label="Principal">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} viewTransition data-nav="tab" className={() => cx("rounded-lg px-3 py-2 font-medium transition-colors", active(n) ? "bg-ink text-paper" : "text-soft hover:text-ink")}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          {loaderData.club && <ScopeToggle club={loaderData.club.name} me={loaderData.profile.fullName} />}
          <NavLink viewTransition to="/app/perfil" className={cx("flex flex-none items-center gap-3 rounded-full p-1 hover:bg-white lg:pr-3", loaderData.club ? "max-md:hidden" : "ml-auto")} aria-label="Mi perfil">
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
      <nav className="app-tabbar fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-sand bg-white/95 backdrop-blur md:hidden print:hidden" aria-label="Principal">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} viewTransition data-nav="tab" className={() => cx("tap group flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold leading-none", active(n) ? "text-ink" : "text-mute")}>
            {() => (
              <>
                <span className={cx("grid h-7 w-11 place-items-center rounded-full transition-colors", active(n) && "bg-ink/10 text-orange")}>
                  <Icon d={n.icon} small />
                </span>
                {n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
