/**
 * De dónde vino el entrenador, como el "‹ Atrás" de una app: cada pantalla del
 * historial guarda su nombre, y el botón de volver muestra el de la anterior.
 */
type Crumb = { path: string; title: string };
const KEY = "rombo.crumbs";

const TOP: Record<string, string> = {
  "/app": "Hoy",
  "/app/calendario": "Calendario",
  "/app/grupos": "Plantel",
  "/app/ejercicios": "Biblioteca",
  "/app/gimnasio": "Biblioteca",
  "/app/mas": "Más",
  "/app/sesiones": "Sesiones",
};

function read(): Record<string, Crumb> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

const idx = (): number | null => {
  const i = typeof window === "undefined" ? null : window.history.state?.idx;
  return typeof i === "number" ? i : null;
};

/** Anota la pantalla que se está viendo (se llama después de que se dibuja). */
export function rememberScreen(path: string) {
  const i = idx();
  if (i === null) return;
  const h1 = document.querySelector("main h1")?.textContent?.trim() ?? "";
  const title = TOP[path.split("?")[0]!] ?? (h1.length > 26 ? h1.slice(0, 24) + "…" : h1);
  if (!title) return;
  const all = read();
  all[i] = { path, title };
  // Lo que quedó adelante ya no sirve.
  for (const k of Object.keys(all)) if (+k > i + 20 || +k < i - 50) delete all[k];
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

/** La pantalla anterior dentro de la app, si la hay y no es esta misma. */
export function previousScreen(current: string): Crumb | null {
  const i = idx();
  if (!i) return null;
  const c = read()[i - 1];
  if (!c || c.path.split("?")[0] === current.split("?")[0]) return null;
  return c;
}
