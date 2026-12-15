import type { PlanKey } from "./types";

/**
 * Paga el entrenador. Lo que cambia entre planes es cuántos jugadores pueden
 * vincularse (tener su cuenta y ver su plan). Cargar jugadores sin cuenta es libre.
 */
export const PLANS: Record<PlanKey, { name: string; price: string; linked: number | null; who: string; features: string[] }> = {
  free: {
    name: "Gratis",
    price: "$0",
    linked: 5,
    who: "Para probar",
    features: ["Ejercicios, sesiones y rutinas sin límite", "Grupos y jugadores sin límite", "Compartir por WhatsApp", "Hasta 5 jugadores vinculados"],
  },
  coach: {
    name: "Entrenador",
    price: "A definir",
    linked: 30,
    who: "Profe de una categoría o escuelita",
    features: ["Todo lo del plan Gratis", "Hasta 30 jugadores vinculados", "Estadísticas completas y alertas de carga", "Progreso de cargas en el gimnasio"],
  },
  club: {
    name: "Club",
    price: "A definir",
    linked: null,
    who: "Clubes con varias categorías",
    features: ["Todo lo del plan Entrenador", "Jugadores vinculados sin tope", "Varios entrenadores en una cuenta (próximamente)", "Soporte directo"],
  },
};
export const PLAN_KEYS = Object.keys(PLANS) as PlanKey[];

export const linkLimitText = (plan: PlanKey) => {
  const n = PLANS[plan].linked;
  return n === null ? "sin tope" : `hasta ${n}`;
};
