import { useId, type PointerEvent, type ReactNode, type Ref } from "react";
import type { Diagram, DiagramItem, DiagramLine, FieldKind, ItemKind } from "~/lib/types";
import { PITCH_H, PITCH_W } from "~/lib/types";

const LINE_STYLE = {
  pass: { stroke: "#FFFFFF", width: 0.5, dash: "1.4 1", head: "#FFFFFF" },
  run: { stroke: "#FFE14D", width: 0.6, dash: undefined, head: "#FFE14D" },
  shot: { stroke: "#FFFFFF", width: 0.9, dash: undefined, head: "#FFFFFF" },
} as const;

const PLAYER: Partial<Record<ItemKind, [string, string]>> = {
  team: ["#2F6FDB", "#FFFFFF"],
  rival: ["#E0322B", "#FFFFFF"],
  keeper: ["#151515", "#FFD23F"],
  joker: ["#FFD23F", "#151515"],
};

const ORDER: Record<ItemKind, number> = { zone: 0, goal: 1, minigoal: 1, cone: 3, team: 4, rival: 4, keeper: 4, joker: 4, ball: 5 };

export function FieldMarkings({ field }: { field: FieldKind }) {
  const L = { fill: "none", stroke: "#fff", strokeOpacity: 0.85, strokeWidth: 0.45 } as const;
  return (
    <g pointerEvents="none">
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 10} y={0} width={10.2} height={PITCH_H} fill={i % 2 ? "#2c8446" : "#31904c"} />
      ))}
      {field !== "zone" && <rect x={2} y={2} width={96} height={60} {...L} />}
      {field === "full" && (
        <>
          <line x1={50} y1={2} x2={50} y2={62} {...L} />
          <circle cx={50} cy={32} r={8} {...L} />
          <circle cx={50} cy={32} r={0.55} fill="#fff" />
          <rect x={2} y={19} width={13} height={26} {...L} />
          <rect x={85} y={19} width={13} height={26} {...L} />
          <rect x={0.4} y={27} width={1.6} height={10} fill="#fff" />
          <rect x={98} y={27} width={1.6} height={10} fill="#fff" />
        </>
      )}
      {field === "half" && (
        <>
          <rect x={24} y={2} width={52} height={17} {...L} />
          <rect x={38} y={2} width={24} height={6} {...L} />
          <circle cx={50} cy={13} r={0.55} fill="#fff" />
          <path d="M42 19 A10 10 0 0 0 58 19" {...L} />
          <rect x={44} y={0.4} width={12} height={1.6} fill="#fff" />
        </>
      )}
    </g>
  );
}

/** Acorta el último tramo para que la flecha no tape al jugador. */
function linePoints(l: DiagramLine) {
  const p = l.points.map((q) => [...q] as [number, number]);
  if (p.length < 2) return p;
  const a = p[p.length - 2]!;
  const b = p[p.length - 1]!;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const k = l.kind === "shot" ? 0.8 : 2.6;
  if (len > k + 2) {
    const r = (len - k) / len;
    p[p.length - 1] = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  }
  return p;
}

function ItemShape({ it }: { it: DiagramItem }) {
  const { x, y } = it;
  if (it.kind === "zone")
    return (
      <rect x={x} y={y} width={it.w ?? 20} height={it.h ?? 20} fill="#fff" fillOpacity={0.1} stroke="#fff" strokeOpacity={0.65} strokeWidth={0.35} strokeDasharray="1.5 1" />
    );
  if (it.kind === "goal" || it.kind === "minigoal")
    return <rect x={x} y={y} width={it.w ?? 2} height={it.h ?? 8} fill="#fff" stroke="#1a1a1a" strokeWidth={0.2} />;
  if (it.kind === "cone")
    return <path d={`M${x} ${y - 1.7}L${x + 1.5} ${y + 1.1}L${x - 1.5} ${y + 1.1}Z`} fill="#FF8A1F" stroke="#7a3a00" strokeWidth={0.25} />;
  if (it.kind === "ball") return <circle cx={x} cy={y} r={1.05} fill="#fff" stroke="#1a1a1a" strokeWidth={0.3} />;
  const c = PLAYER[it.kind]!;
  return (
    <>
      <circle cx={x} cy={y + 0.6} r={2.4} fill="#000" opacity={0.22} />
      <circle cx={x} cy={y} r={2.4} fill={c[0]} stroke={c[1]} strokeWidth={0.5} />
      {it.label ? (
        <text x={x} y={y + 0.95} textAnchor="middle" fontSize={2.6} fontWeight={700} fill={c[1]} fontFamily="Inter, sans-serif">
          {it.label}
        </text>
      ) : null}
    </>
  );
}

/** Caja que rodea a un elemento, para marcarlo como seleccionado. */
export function itemBox(it: DiagramItem) {
  if (it.kind === "zone" || it.kind === "goal" || it.kind === "minigoal") return { x: it.x, y: it.y, w: it.w ?? 2, h: it.h ?? 8 };
  const r = it.kind === "ball" ? 1.4 : it.kind === "cone" ? 2 : 2.9;
  return { x: it.x - r, y: it.y - r, w: r * 2, h: r * 2 };
}

export interface PitchProps {
  diagram: Diagram;
  className?: string;
  label?: string;
  selectedId?: string | null;
  interactive?: boolean;
  svgRef?: Ref<SVGSVGElement>;
  onItemDown?: (e: PointerEvent<SVGGElement>, it: DiagramItem) => void;
  onLineDown?: (e: PointerEvent<SVGGElement>, l: DiagramLine) => void;
  onPointerDown?: (e: PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: PointerEvent<SVGSVGElement>) => void;
  children?: ReactNode;
}

export function Pitch({ diagram, className, label, selectedId, interactive, svgRef, onItemDown, onLineDown, onPointerDown, onPointerMove, onPointerUp, children }: PitchProps) {
  const uid = useId().replace(/:/g, "");
  const items = [...diagram.items].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  const back = items.filter((i) => ORDER[i.kind] <= 1);
  const front = items.filter((i) => ORDER[i.kind] > 1);
  const cursor = interactive ? "cursor-pointer" : undefined;

  const renderItem = (it: DiagramItem) => {
    const sel = it.id === selectedId;
    const b = sel ? itemBox(it) : null;
    return (
      <g key={it.id} className={cursor} onPointerDown={onItemDown ? (e) => onItemDown(e, it) : undefined}>
        <ItemShape it={it} />
        {b && <rect x={b.x - 0.8} y={b.y - 0.8} width={b.w + 1.6} height={b.h + 1.6} rx={1} fill="none" stroke="#FF5A1F" strokeWidth={0.45} strokeDasharray="1 0.7" />}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${PITCH_W} ${PITCH_H}`}
      className={className}
      role="img"
      aria-label={label ?? "Diagrama de cancha"}
      style={interactive ? { touchAction: "none", userSelect: "none" } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <defs>
        {(Object.keys(LINE_STYLE) as (keyof typeof LINE_STYLE)[]).map((k) => (
          <marker key={k} id={`${uid}-${k}`} viewBox="0 0 10 10" refX={6} refY={5} markerWidth={5} markerHeight={5} orient="auto">
            <path d="M0 0L10 5L0 10z" fill={LINE_STYLE[k].head} />
          </marker>
        ))}
      </defs>
      <FieldMarkings field={diagram.field} />
      {back.map(renderItem)}
      {diagram.lines.map((l) => {
        const s = LINE_STYLE[l.kind];
        const pts = linePoints(l).map((q) => q.join(",")).join(" ");
        const raw = l.points.map((q) => q.join(",")).join(" ");
        return (
          <g key={l.id} className={cursor} onPointerDown={onLineDown ? (e) => onLineDown(e, l) : undefined}>
            {l.id === selectedId && <polyline points={raw} fill="none" stroke="#FF5A1F" strokeOpacity={0.55} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />}
            <polyline points={pts} fill="none" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#${uid}-${l.kind})`} />
            {interactive && <polyline points={raw} fill="none" stroke="transparent" strokeWidth={3} pointerEvents="stroke" />}
          </g>
        );
      })}
      {front.map(renderItem)}
      {children}
    </svg>
  );
}
