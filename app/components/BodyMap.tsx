import { ZONES } from "~/lib/gym";
import type { Zone } from "~/lib/types";

type Part = [Zone | "", "c" | "e" | "r", ...number[]];

const FRONT: Part[] = [
  ["", "c", 60, 20, 13], ["", "r", 54, 32, 12, 10, 3], ["hom", "e", 37, 54, 11, 9], ["hom", "e", 83, 54, 11, 9],
  ["pec", "r", 42, 46, 17, 28, 6], ["pec", "r", 61, 46, 17, 28, 6], ["bra", "r", 19, 58, 13, 66, 6], ["bra", "r", 88, 58, 13, 66, 6],
  ["cor", "r", 43, 76, 34, 42, 7], ["", "r", 41, 119, 38, 18, 7], ["cua", "r", 38, 136, 19, 64, 9], ["cua", "r", 63, 136, 19, 64, 9],
  ["adu", "r", 55, 139, 10, 44, 5], ["", "r", 40, 203, 15, 48, 7], ["", "r", 65, 203, 15, 48, 7],
];
const BACK: Part[] = [
  ["", "c", 60, 20, 13], ["", "r", 54, 32, 12, 10, 3], ["hom", "e", 37, 54, 11, 9], ["hom", "e", 83, 54, 11, 9],
  ["esp", "r", 42, 46, 36, 46, 8], ["bra", "r", 19, 58, 13, 66, 6], ["bra", "r", 88, 58, 13, 66, 6], ["lum", "r", 45, 93, 30, 24, 6],
  ["glu", "e", 50, 130, 11, 13], ["glu", "e", 70, 130, 11, 13], ["isq", "r", 39, 145, 19, 56, 9], ["isq", "r", 62, 145, 19, 56, 9],
  ["gem", "e", 48, 222, 8, 19], ["gem", "e", 72, 222, 8, 19],
];

export const heat = (n: number) => (n >= 3 ? "#E0322B" : n === 2 ? "#FF8A1F" : "#FFD23F");

/** Silueta de frente y de espalda; cada zona se pinta según cuántos ejercicios la trabajan. */
export function BodyMap({ counts, className, label }: { counts: Partial<Record<Zone, number>>; className?: string; label?: string }) {
  const shape = (p: Part, ox: number, i: number) => {
    const [z, t, ...v] = p;
    const n = z ? (counts[z] ?? 0) : 0;
    const fill = n ? heat(n) : z ? "#C9CCC2" : "#DCDDD5";
    const title = z ? <title>{`${ZONES[z]}${n ? `: ${n}` : ""}`}</title> : null;
    if (t === "c") return <circle key={i} cx={v[0]! + ox} cy={v[1]} r={v[2]} fill={fill}>{title}</circle>;
    if (t === "e") return <ellipse key={i} cx={v[0]! + ox} cy={v[1]} rx={v[2]} ry={v[3]} fill={fill}>{title}</ellipse>;
    return <rect key={i} x={v[0]! + ox} y={v[1]} width={v[2]} height={v[3]} rx={v[4]} fill={fill}>{title}</rect>;
  };
  return (
    <svg viewBox="0 0 260 272" className={className} role="img" aria-label={label ?? "Mapa del cuerpo"}>
      {FRONT.map((p, i) => shape(p, 0, i))}
      {BACK.map((p, i) => shape(p, 140, 100 + i))}
      <text x={60} y={268} textAnchor="middle" fontSize={11} fontWeight={600} fill="#4A5263" fontFamily="Inter, sans-serif">Frente</text>
      <text x={200} y={268} textAnchor="middle" fontSize={11} fontWeight={600} fill="#4A5263" fontFamily="Inter, sans-serif">Espalda</text>
    </svg>
  );
}
