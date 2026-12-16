import type { Age, Phase } from "./types";

export const PHASES: Record<Phase, { name: string; color: string; text: string }> = {
  cal: { name: "Entrada en calor", color: "#F2A623", text: "#231800" },
  tec: { name: "Técnica", color: "#2F6FDB", text: "#FFFFFF" },
  tac: { name: "Táctica", color: "#7B45C9", text: "#FFFFFF" },
  jue: { name: "Juego", color: "#E0322B", text: "#FFFFFF" },
  fis: { name: "Físico", color: "#0F9F8F", text: "#FFFFFF" },
  vca: { name: "Vuelta a la calma", color: "#8A9AA6", text: "#111111" },
};

export const PHASE_KEYS = Object.keys(PHASES) as Phase[];

export const AGES: Record<Age, string> = {
  i: "Infantiles",
  j: "Juveniles",
  a: "Adultos",
};

export const AGE_KEYS = Object.keys(AGES) as Age[];

export const CATEGORIES = [
  "Sub-6",
  "Sub-8",
  "Sub-10",
  "Sub-12",
  "Sub-14",
  "Sub-16",
  "Reserva",
  "Primera",
  "Femenino",
  "Veteranos",
  "Amateur",
  "Senior",
  "Recreativo",
  "Escuelita",
  "Individual",
];

export const ROLES = ["Entrenador", "Ayudante de campo", "Preparador físico", "Coordinador"];

/** Colores para distinguir grupos (todos legibles con texto blanco). */
export const GROUP_COLORS = ["#2F6FDB", "#1F6B45", "#B83A0C", "#7A3FC4", "#121A2B", "#C2185B", "#00796B", "#8D6E00"];
