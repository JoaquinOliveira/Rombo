import { PHASES } from "./catalog";
import type { Exercise, SessionItem } from "./types";
import { formatDate } from "./util";

export function sessionText(s: { title: string; category: string; goal: string; date: string | null; items: SessionItem[] }, byId: Map<string, Exercise>) {
  const total = s.items.reduce((t, i) => t + i.minutes, 0);
  const head = [
    [s.title || "Entrenamiento", formatDate(s.date)].filter(Boolean).join(" · "),
    s.category && `Categoría: ${s.category}`,
    s.goal && `Objetivo: ${s.goal}`,
    `Duración total: ${total} min`,
  ].filter(Boolean);
  const body = s.items.map((it, i) => {
    const e = byId.get(it.exerciseId);
    if (!e) return `${i + 1}. (ejercicio borrado) · ${it.minutes} min`;
    const lines = [`${i + 1}. ${e.title} · ${it.minutes} min (${PHASES[e.phase].name})`];
    if (e.steps.length) lines.push(`   ${e.steps.slice(0, 2).join(" ")}`);
    if (e.materials) lines.push(`   Materiales: ${e.materials}`);
    return lines.join("\n");
  });
  return `${head.join("\n")}\n\n${body.join("\n\n")}`;
}
