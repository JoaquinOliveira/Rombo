export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const nowIso = () => new Date().toISOString();

/** Quita tildes y pasa a minúsculas, para buscar. */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export const round1 = (v: number) => Math.round(v * 10) / 10;

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Fecha local de hoy en formato AAAA-MM-DD. */
export function todayLocal() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function formatDate(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Secreto del link personal del jugador (32 caracteres hexadecimales). */
export function accessToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Enter en un campo de carga pasa al siguiente campo marcado con data-next (planillas largas sin mouse). */
export function enterNext(e: { key: string; currentTarget: HTMLElement; preventDefault: () => void }) {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const all = [...document.querySelectorAll<HTMLInputElement>("input[data-next]")];
  const next = all[all.indexOf(e.currentTarget as HTMLInputElement) + 1];
  if (next) {
    next.focus();
    next.select();
  } else e.currentTarget.blur();
}
