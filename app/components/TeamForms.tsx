import { useState } from "react";
import { CATEGORIES, GROUP_COLORS } from "~/lib/catalog";
import type { GroupInput, PlayerInput } from "~/lib/store";
import type { Group } from "~/lib/types";
import { cx } from "~/lib/util";

export const POSITIONS = ["Arquero", "Defensor", "Lateral", "Volante", "Enganche", "Extremo", "Delantero"];

export function GroupForm({ initial, categories, onSave, onCancel, submit = "Guardar grupo" }: { initial?: GroupInput; categories: string[]; onSave: (g: GroupInput) => Promise<void>; onCancel?: () => void; submit?: string }) {
  const [g, setG] = useState<GroupInput>(initial ?? { name: "", category: "", color: GROUP_COLORS[0]! });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cats = [...new Set([...categories, ...CATEGORIES])];
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!g.name.trim()) return;
        setBusy(true);
        setError(null);
        try {
          await onSave({ ...g, name: g.name.trim() });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo guardar.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Nombre del grupo</span>
          <input className="field" id="group-name" required value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} placeholder="Ej.: Sub-14 A, Defensores, Lesionados" />
        </label>
        <label>
          <span className="label">Categoría</span>
          <input className="field" id="group-cat" list="group-cats" maxLength={40} value={g.category} onChange={(e) => setG({ ...g, category: e.target.value })} placeholder="Ej.: Amateur, Sub-14, Veteranos" autoComplete="off" />
          <datalist id="group-cats">
            {cats.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <span className="mt-2 flex flex-wrap gap-1.5" aria-label="Categorías sugeridas">
            {["Amateur", "Recreativo", "Individual", "Veteranos", "Femenino", "Primera", "Sub-14"].map((c) => (
              <button key={c} type="button" className="chip min-h-8 px-2.5 text-xs" aria-pressed={g.category === c} onClick={() => setG({ ...g, category: g.category === c ? "" : c })}>
                {c}
              </button>
            ))}
          </span>
        </label>
      </div>
      <div>
        <span className="label">Color</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color del grupo">
          {GROUP_COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={g.color === c} aria-label={`Color ${c}`} onClick={() => setG({ ...g, color: c })} className={cx("size-9 rounded-full ring-offset-2", g.color === c && "ring-2 ring-ink")} style={{ background: c }} />
          ))}
        </div>
      </div>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || !g.name.trim()}>
          {busy ? "Guardando…" : submit}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

export function PlayerForm({ initial, groups, onSave, onCancel, submit = "Guardar jugador" }: { initial?: PlayerInput; groups: Group[]; onSave: (p: PlayerInput) => Promise<void>; onCancel?: () => void; submit?: string }) {
  const [p, setP] = useState<PlayerInput>(initial ?? { name: "", position: "", notes: "", groupIds: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!p.name.trim()) return;
        setBusy(true);
        setError(null);
        try {
          await onSave({ ...p, name: p.name.trim() });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo guardar.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Nombre</span>
          <input className="field" id="player-name" required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Nombre y apellido" />
        </label>
        <label>
          <span className="label">Posición</span>
          <select className="field" id="player-pos" value={p.position} onChange={(e) => setP({ ...p, position: e.target.value })}>
            <option value="">Sin definir</option>
            {POSITIONS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      {groups.length > 0 && (
        <div>
          <span className="label">Grupos</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Grupos del jugador">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                className="chip gap-2"
                aria-pressed={p.groupIds.includes(g.id)}
                onClick={() => setP({ ...p, groupIds: p.groupIds.includes(g.id) ? p.groupIds.filter((x) => x !== g.id) : [...p.groupIds, g.id] })}
              >
                <span className="size-2.5 rounded-full" style={{ background: g.color }} />
                {g.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <label>
        <span className="label">Notas</span>
        <input className="field" id="player-notes" value={p.notes} onChange={(e) => setP({ ...p, notes: e.target.value })} placeholder="Ej.: vuelve de lesión en isquios" />
      </label>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || !p.name.trim()}>
          {busy ? "Guardando…" : submit}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
