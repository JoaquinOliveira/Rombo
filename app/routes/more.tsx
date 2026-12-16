import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAppData } from "./app-layout";
import { Avatar } from "~/components/bits";
import { forgetGym, getStore } from "~/lib/store";

type Item = { to: string; title: string; hint: string; icon: string };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Seguimiento",
    items: [
      { to: "/app/estadisticas", title: "Estadísticas del plantel", hint: "Carga semanal, cumplimiento y a quién mirar", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
      { to: "/app/tests", title: "Tomar un test", hint: "Salto, sprint, Yo-Yo: cargado en tanda", icon: "M5 20l5-14 4 9 2-4 3 9" },
      { to: "/app/sesiones?vista=lista", title: "Todas las sesiones", hint: "La lista completa, con filtros", icon: "M5 4h14v17H5zM8 9h8M8 13h8M8 17h5" },
    ],
  },
  {
    title: "Comunicación",
    items: [{ to: "/app/avisos", title: "Avisos", hint: "Mensajes que ven los jugadores en su link", icon: "M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 010 6M19 6a8 8 0 010 12" }],
  },
];

/** Lo que no entra en la barra de abajo: perfil, club, estadísticas, avisos. */
export default function More() {
  const { profile, user, mode, club } = useAppData();
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <h1 className="sr-only">Más</h1>
      <Link viewTransition to="/app/perfil" className="card tap flex items-center gap-4 p-4">
        <Avatar profile={profile} size="size-14 text-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl font-bold">{profile.fullName}</span>
          <span className="block truncate text-sm text-soft">{mode === "demo" ? "Modo demo" : (user.email ?? "")}</span>
        </span>
        <Chevron />
      </Link>

      <section className="flex flex-col gap-2">
        <h2 className="eyebrow">Club o lugar de entrenamiento</h2>
        <Link viewTransition to="/app/perfil#club" className="card tap flex items-center gap-4 p-4">
          {club?.logo ? (
            <img src={club.logo} alt="" className="h-10 max-w-20 flex-none object-contain" />
          ) : (
            <span className="grid size-10 flex-none place-items-center rounded-xl bg-paper-2 font-display font-bold">{club ? club.name.slice(0, 1) : "+"}</span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{club ? club.name : "Sumarte a un club"}</span>
            <span className="block truncate text-sm text-soft">{club ? `${club.members.length} entrenadores · nombre, color y escudo` : "Compartir jugadores con otros entrenadores"}</span>
          </span>
          <Chevron />
        </Link>
      </section>

      {GROUPS.map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h2 className="eyebrow">{g.title}</h2>
          <ul className="card divide-y divide-sand p-0">
            {g.items.map((it) => (
              <li key={it.to}>
                <Link viewTransition to={it.to} className="tap flex items-center gap-4 p-4">
                  <span className="grid size-10 flex-none place-items-center rounded-xl bg-paper-2 text-ink">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                      <path d={it.icon} />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{it.title}</span>
                    <span className="block text-sm text-soft">{it.hint}</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ThemePicker />

      <section className="flex flex-col items-start gap-3">
        <button
          type="button"
          className="btn-ghost"
          onClick={async () => {
            await getStore().signOut();
            forgetGym();
            navigate("/");
          }}
        >
          Cerrar sesión
        </button>
        <p className="flex gap-4 text-xs text-mute md:hidden">
          <Link viewTransition to="/terminos">Términos</Link>
          <Link viewTransition to="/privacidad">Privacidad</Link>
        </p>
      </section>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 flex-none text-mute" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

type Theme = "auto" | "light" | "dark";

/** Claro, oscuro o como esté el teléfono. Se guarda en este dispositivo. */
function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(() => {
    const t = typeof localStorage !== "undefined" ? localStorage.getItem("rombo.theme") : null;
    return t === "light" || t === "dark" ? t : "auto";
  });
  const pick = (t: Theme) => {
    setTheme(t);
    const root = document.documentElement;
    if (t === "auto") {
      localStorage.removeItem("rombo.theme");
      delete root.dataset.theme;
    } else {
      localStorage.setItem("rombo.theme", t);
      root.dataset.theme = t;
    }
  };
  return (
    <section>
      <h2 className="eyebrow mb-2">Apariencia</h2>
      <div className="grid grid-cols-3 rounded-xl bg-paper-2 p-1" role="radiogroup" aria-label="Apariencia">
        {(
          [
            ["auto", "Automático"],
            ["light", "Claro"],
            ["dark", "Oscuro"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={theme === k} onClick={() => pick(k)} className={`tap rounded-lg px-3 py-2 text-sm font-semibold ${theme === k ? "seg-on shadow-sm" : "text-soft"}`}>
            {l}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-soft">Automático sigue el modo de tu teléfono.</p>
    </section>
  );
}
