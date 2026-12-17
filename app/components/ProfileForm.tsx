import { useState } from "react";
import { cx } from "~/lib/util";
import { CATEGORIES, ROLES } from "~/lib/catalog";
import type { ProfileInput } from "~/lib/store";
import { Avatar } from "./bits";

const AREA_OPTIONS = [
  ["both", "Cancha y gimnasio"],
  ["field", "Solo cancha"],
  ["gym", "Solo gimnasio"],
] as const;

export function ProfileForm({ initial, submitLabel, onSubmit, showArea = true }: { initial: ProfileInput; submitLabel: string; onSubmit: (p: ProfileInput) => Promise<void>; showArea?: boolean }) {
  const [p, setP] = useState<ProfileInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof ProfileInput>(k: K, v: ProfileInput[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggleCat = (c: string) => set("categories", p.categories.includes(c) ? p.categories.filter((x) => x !== c) : [...p.categories, c]);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!p.fullName.trim()) {
          setError("Poné tu nombre para seguir.");
          return;
        }
        setBusy(true);
        setError(null);
        try {
          await onSubmit({ ...p, fullName: p.fullName.trim(), club: p.club.trim(), bio: p.bio.trim() });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo guardar.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex items-center gap-4">
        <Avatar profile={p} size="size-16 text-2xl" />
        <p className="text-sm text-soft">Así te van a ver en tus sesiones y en tu perfil.</p>
      </div>
      <label>
        <span className="label">Nombre y apellido</span>
        <input className="field" id="pf-name" autoComplete="name" value={p.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Ej.: Martín Gómez" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Club o escuelita</span>
          <input className="field" id="pf-club" value={p.club} onChange={(e) => set("club", e.target.value)} placeholder="Ej.: Club Social Villa Norte" />
        </label>
        <label>
          <span className="label">Rol</span>
          <select className="field" id="pf-role" value={p.role} onChange={(e) => set("role", e.target.value)}>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      {showArea && (
        <fieldset>
          <legend className="label">¿Qué entrenás?</legend>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper-2 p-1" role="radiogroup" aria-label="Qué entrenás">
            {AREA_OPTIONS.map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={p.area === k} className={cx("tap min-h-11 rounded-lg px-2 text-sm font-semibold leading-tight", p.area === k ? "seg-on shadow-sm" : "text-soft")} onClick={() => set("area", k)}>
                {l}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-soft">Te mostramos solo lo tuyo: {p.area === "gym" ? "rutinas, cargas y ejercicios de gimnasio" : p.area === "field" ? "sesiones de cancha, ejercicios y partidos" : "cancha, gimnasio y partidos"}.</p>
        </fieldset>
      )}
      <fieldset>
        <legend className="label">Categorías que entrenás</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={p.categories.includes(c)} onClick={() => toggleCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        <span className="label">Sobre vos (opcional)</span>
        <textarea className="field min-h-24 py-2" id="pf-bio" value={p.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Experiencia, cursos, forma de trabajar…" maxLength={400} />
      </label>
      {error && <p className="text-sm font-medium text-rival" role="alert">{error}</p>}
      <button className="btn-primary self-start" disabled={busy}>
        {busy ? "Guardando…" : submitLabel}
      </button>
    </form>
  );
}
