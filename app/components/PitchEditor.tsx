import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Pitch } from "./Pitch";
import type { Diagram, DiagramItem, DiagramLine, FieldKind, ItemKind, LineKind } from "~/lib/types";
import { PITCH_H, PITCH_W } from "~/lib/types";
import { clamp, cx, round1, uid } from "~/lib/util";

type Tool = "select" | Exclude<ItemKind, "zone"> | "zone" | LineKind;

const TOOLS: { id: Tool; name: string }[] = [
  { id: "select", name: "Mover" },
  { id: "team", name: "Jugador" },
  { id: "rival", name: "Rival" },
  { id: "keeper", name: "Arquero" },
  { id: "joker", name: "Comodín" },
  { id: "cone", name: "Cono" },
  { id: "ball", name: "Pelota" },
  { id: "goal", name: "Arco" },
  { id: "minigoal", name: "Mini arco" },
  { id: "zone", name: "Zona" },
  { id: "pass", name: "Pase" },
  { id: "run", name: "Movimiento" },
  { id: "shot", name: "Remate" },
];

const FIELDS: { id: FieldKind; name: string }[] = [
  { id: "zone", name: "Espacio reducido" },
  { id: "half", name: "Media cancha" },
  { id: "full", name: "Cancha completa" },
];

const KIND_NAME: Record<ItemKind | LineKind, string> = {
  team: "Jugador",
  rival: "Rival",
  keeper: "Arquero",
  joker: "Comodín",
  cone: "Cono",
  ball: "Pelota",
  goal: "Arco",
  minigoal: "Mini arco",
  zone: "Zona",
  pass: "Pase",
  run: "Movimiento",
  shot: "Remate",
};

const LINE_TOOLS: Tool[] = ["pass", "run", "shot"];
const isLineTool = (t: Tool): t is LineKind => LINE_TOOLS.includes(t);

function ToolIcon({ tool }: { tool: Tool }) {
  const c = { team: "#2F6FDB", rival: "#E0322B", keeper: "#151515", joker: "#FFD23F" } as Record<string, string>;
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      {tool === "select" && <path d="M6 3l12 9-5.5 1.2L16 20l-2.6 1.2-3.4-6.8L6 18z" fill="#121A2B" />}
      {c[tool] && <circle cx="12" cy="12" r="8" fill={c[tool]} stroke={tool === "joker" ? "#151515" : "#fff"} strokeWidth="2" />}
      {tool === "cone" && <path d="M12 4l7 15H5z" fill="#FF8A1F" stroke="#7a3a00" strokeWidth="1" />}
      {tool === "ball" && <circle cx="12" cy="12" r="6" fill="#fff" stroke="#121A2B" strokeWidth="2" />}
      {tool === "goal" && <rect x="3" y="9" width="18" height="6" fill="#fff" stroke="#121A2B" strokeWidth="1.5" />}
      {tool === "minigoal" && <rect x="9" y="4" width="6" height="16" fill="#fff" stroke="#121A2B" strokeWidth="1.5" />}
      {tool === "zone" && <rect x="4" y="5" width="16" height="14" fill="none" stroke="#121A2B" strokeWidth="1.8" strokeDasharray="3 2" />}
      {isLineTool(tool) && (
        <>
          <path d="M4 18L17 7" stroke={tool === "run" ? "#C9A400" : "#121A2B"} strokeWidth={tool === "shot" ? 3 : 2} strokeDasharray={tool === "pass" ? "3 2.5" : undefined} />
          <path d="M20 4l-1.6 6.4-4.8-4.8z" fill={tool === "run" ? "#C9A400" : "#121A2B"} />
        </>
      )}
    </svg>
  );
}

const DEFAULT_SIZE: Partial<Record<ItemKind, [number, number]>> = { goal: [12, 1.8], minigoal: [1.8, 10] };

export const emptyDiagram = (): Diagram => ({ field: "zone", items: [], lines: [] });

interface Drag {
  kind: "item" | "line" | "zone" | "draw";
  id?: string;
  start: [number, number];
  last: [number, number];
  moved: boolean;
  snapshot: Diagram;
}

export function PitchEditor({ value, onChange }: { value: Diagram; onChange: (d: Diagram) => void }) {
  const [diagram, setDiagram] = useState<Diagram>(value);
  const [past, setPast] = useState<Diagram[]>([]);
  const [future, setFuture] = useState<Diagram[]>([]);
  const [tool, setTool] = useState<Tool>("team");
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ kind: "zone" | LineKind; a: [number, number]; b: [number, number] } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);

  useEffect(() => onChange(diagram), [diagram, onChange]);

  const commit = useCallback(
    (next: Diagram, snapshot: Diagram = diagram) => {
      setPast((p) => [...p.slice(-49), snapshot]);
      setFuture([]);
      setDiagram(next);
    },
    [diagram],
  );

  const undo = useCallback(() => {
    if (!past.length) return;
    setFuture([diagram, ...future]);
    setDiagram(past[past.length - 1]!);
    setPast(past.slice(0, -1));
    setSelected(null);
  }, [past, future, diagram]);

  const redo = useCallback(() => {
    if (!future.length) return;
    setPast([...past, diagram]);
    setDiagram(future[0]!);
    setFuture(future.slice(1));
    setSelected(null);
  }, [past, future, diagram]);

  const removeSelected = useCallback(() => {
    if (!selected) return;
    commit({
      ...diagram,
      items: diagram.items.filter((i) => i.id !== selected),
      lines: diagram.lines.filter((l) => l.id !== selected),
    });
    setSelected(null);
  }, [selected, diagram, commit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        removeSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if (e.key === "Escape") {
        setSelected(null);
        setTool("select");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, removeSelected, undo, redo]);

  const toPoint = (e: PointerEvent): [number, number] => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [round1(clamp(p.x, 0, PITCH_W)), round1(clamp(p.y, 0, PITCH_H))];
  };

  const capture = (e: PointerEvent) => svgRef.current?.setPointerCapture(e.pointerId);

  const onItemDown = (e: PointerEvent<SVGGElement>, it: DiagramItem) => {
    if (tool !== "select") return;
    e.stopPropagation();
    capture(e);
    setSelected(it.id);
    const p = toPoint(e);
    drag.current = { kind: "item", id: it.id, start: p, last: p, moved: false, snapshot: diagram };
  };

  const onLineDown = (e: PointerEvent<SVGGElement>, l: DiagramLine) => {
    if (tool !== "select") return;
    e.stopPropagation();
    capture(e);
    setSelected(l.id);
    const p = toPoint(e);
    drag.current = { kind: "line", id: l.id, start: p, last: p, moved: false, snapshot: diagram };
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const p = toPoint(e);
    if (tool === "select") {
      setSelected(null);
      return;
    }
    if (tool === "zone" || isLineTool(tool)) {
      capture(e);
      drag.current = { kind: "draw", start: p, last: p, moved: false, snapshot: diagram };
      setDraft({ kind: tool, a: p, b: p });
      return;
    }
    const size = DEFAULT_SIZE[tool];
    const it: DiagramItem = size
      ? { id: uid(), kind: tool, x: round1(p[0] - size[0] / 2), y: round1(p[1] - size[1] / 2), w: size[0], h: size[1] }
      : { id: uid(), kind: tool, x: p[0], y: p[1] };
    commit({ ...diagram, items: [...diagram.items, it] });
    setSelected(it.id);
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toPoint(e);
    if (d.kind === "draw") {
      setDraft((dr) => (dr ? { ...dr, b: p } : dr));
      d.last = p;
      d.moved = true;
      return;
    }
    const dx = p[0] - d.last[0];
    const dy = p[1] - d.last[1];
    if (!dx && !dy) return;
    d.last = p;
    d.moved = true;
    setDiagram((cur) =>
      d.kind === "item"
        ? { ...cur, items: cur.items.map((i) => (i.id === d.id ? { ...i, x: round1(i.x + dx), y: round1(i.y + dy) } : i)) }
        : { ...cur, lines: cur.lines.map((l) => (l.id === d.id ? { ...l, points: l.points.map(([x, y]) => [round1(x + dx), round1(y + dy)] as [number, number]) } : l)) },
    );
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "draw" && draft) {
      const [a, b] = [draft.a, draft.b];
      setDraft(null);
      if (draft.kind === "zone") {
        const w = Math.abs(b[0] - a[0]);
        const h = Math.abs(b[1] - a[1]);
        if (w < 3 || h < 3) return;
        const z: DiagramItem = { id: uid(), kind: "zone", x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: round1(w), h: round1(h) };
        commit({ ...diagram, items: [...diagram.items, z] });
        setSelected(z.id);
      } else {
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return;
        const l: DiagramLine = { id: uid(), kind: draft.kind, points: [a, b] };
        commit({ ...diagram, lines: [...diagram.lines, l] });
        setSelected(l.id);
      }
      return;
    }
    if (d.moved) {
      setPast((p) => [...p.slice(-49), d.snapshot]);
      setFuture([]);
    }
  };

  const selItem = diagram.items.find((i) => i.id === selected);
  const selLine = diagram.lines.find((l) => l.id === selected);

  const updateItem = (patch: Partial<DiagramItem>) => {
    if (!selItem) return;
    commit({ ...diagram, items: diagram.items.map((i) => (i.id === selItem.id ? { ...i, ...patch } : i)) });
  };

  const duplicate = () => {
    if (selItem) {
      const c = { ...selItem, id: uid(), x: round1(clamp(selItem.x + 4, 0, PITCH_W)), y: round1(clamp(selItem.y + 4, 0, PITCH_H)) };
      commit({ ...diagram, items: [...diagram.items, c] });
      setSelected(c.id);
    } else if (selLine) {
      const c = { ...selLine, id: uid(), points: selLine.points.map(([x, y]) => [x + 4, y + 4] as [number, number]) };
      commit({ ...diagram, lines: [...diagram.lines, c] });
      setSelected(c.id);
    }
  };

  const isPlayer = selItem && ["team", "rival", "keeper", "joker"].includes(selItem.kind);
  const hasSize = selItem && ["zone", "goal", "minigoal"].includes(selItem.kind);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="toolbar" aria-label="Herramientas de la pizarra" className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTool(t.id)}
            aria-pressed={tool === t.id}
            className={cx(
              "flex min-h-16 min-w-16 flex-none flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium",
              tool === t.id ? "border-orange bg-orange/10 text-ink" : "border-sand bg-white text-soft hover:border-soft",
            )}
          >
            <ToolIcon tool={t.id} />
            {t.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de cancha">
          {FIELDS.map((f) => (
            <button key={f.id} type="button" className="chip" aria-pressed={diagram.field === f.id} onClick={() => diagram.field !== f.id && commit({ ...diagram, field: f.id })}>
              {f.name}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1.5">
          <button type="button" className="btn-icon" onClick={undo} disabled={!past.length} aria-label="Deshacer" title="Deshacer (Ctrl+Z)">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></svg>
          </button>
          <button type="button" className="btn-icon" onClick={redo} disabled={!future.length} aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 000 12h3" /></svg>
          </button>
          <button
            type="button"
            className="btn-ghost min-h-11 px-3 text-sm"
            disabled={!diagram.items.length && !diagram.lines.length}
            onClick={() => {
              commit({ ...diagram, items: [], lines: [] });
              setSelected(null);
            }}
          >
            Vaciar
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl shadow-[0_8px_24px_rgba(18,26,43,.12)]">
        <Pitch
          diagram={diagram}
          interactive
          className="block h-auto w-full"
          label="Pizarra editable"
          svgRef={svgRef}
          selectedId={selected}
          onItemDown={onItemDown}
          onLineDown={onLineDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          {draft?.kind === "zone" && (
            <rect
              x={Math.min(draft.a[0], draft.b[0])}
              y={Math.min(draft.a[1], draft.b[1])}
              width={Math.abs(draft.b[0] - draft.a[0])}
              height={Math.abs(draft.b[1] - draft.a[1])}
              fill="#fff"
              fillOpacity={0.15}
              stroke="#FF5A1F"
              strokeWidth={0.4}
              strokeDasharray="1.5 1"
            />
          )}
          {draft && draft.kind !== "zone" && <line x1={draft.a[0]} y1={draft.a[1]} x2={draft.b[0]} y2={draft.b[1]} stroke="#FF5A1F" strokeWidth={0.6} strokeDasharray="1.2 0.8" />}
        </Pitch>
      </div>

      <p className="text-sm text-soft">
        {tool === "select"
          ? "Tocá un elemento para elegirlo y arrastralo para moverlo."
          : tool === "zone"
            ? "Arrastrá sobre la cancha para marcar la zona."
            : isLineTool(tool)
              ? "Arrastrá desde el origen hasta el destino para dibujar la flecha."
              : `Tocá la cancha para poner un ${KIND_NAME[tool].toLowerCase()}.`}{" "}
        Tocá «Mover» para acomodar lo que ya pusiste.
      </p>

      {(selItem || selLine) && (
        <div className="card flex flex-wrap items-end gap-3 p-4">
          <p className="w-full text-sm font-semibold">{KIND_NAME[(selItem?.kind ?? selLine?.kind)!]} seleccionado</p>
          {isPlayer && (
            <label className="w-28">
              <span className="label">Número o letra</span>
              <input className="field" maxLength={2} value={selItem!.label ?? ""} onChange={(e) => updateItem({ label: e.target.value.toUpperCase() || undefined })} />
            </label>
          )}
          {hasSize && (
            <>
              <label className="w-36">
                <span className="label">Ancho</span>
                <input className="w-full accent-orange" type="range" min={1} max={100} step={0.5} value={selItem!.w ?? 2} onChange={(e) => updateItem({ w: Number(e.target.value) })} />
              </label>
              <label className="w-36">
                <span className="label">Alto</span>
                <input className="w-full accent-orange" type="range" min={1} max={64} step={0.5} value={selItem!.h ?? 8} onChange={(e) => updateItem({ h: Number(e.target.value) })} />
              </label>
              {selItem!.kind !== "zone" && (
                <button type="button" className="btn-ghost" onClick={() => updateItem({ w: selItem!.h, h: selItem!.w })}>
                  Girar
                </button>
              )}
            </>
          )}
          <button type="button" className="btn-ghost" onClick={duplicate}>
            Duplicar
          </button>
          <button type="button" className="btn-ghost text-rival" onClick={removeSelected}>
            Borrar
          </button>
        </div>
      )}
    </div>
  );
}
