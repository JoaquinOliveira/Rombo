import type { PlanKey } from "./types";

/**
 * Paga el entrenador, según cuántos equipos y jugadores maneja.
 * Que los jugadores abran su link y registren es libre en todos los planes.
 */
export const PLANS: Record<PlanKey, { name: string; price: string; groups: number | null; players: number | null; who: string; features: string[] }> = {
  free: {
    name: "Gratis",
    price: "$0",
    groups: 1,
    players: 25,
    who: "Para un equipo",
    features: ["1 equipo y hasta 25 jugadores", "Ejercicios, sesiones y rutinas sin límite", "Link personal para cada jugador", "Asistencia, avisos y estadísticas"],
  },
  coach: {
    name: "Entrenador",
    price: "A definir",
    groups: 5,
    players: 150,
    who: "Profe con varias categorías o escuelita",
    features: ["Hasta 5 equipos y 150 jugadores", "Todo lo del plan Gratis", "Alertas de carga y progreso en el gimnasio", "Exportar datos"],
  },
  club: {
    name: "Club",
    price: "A definir",
    groups: null,
    players: null,
    who: "Clubes con muchas categorías",
    features: ["Equipos y jugadores sin tope", "Todo lo del plan Entrenador", "Varios entrenadores en una cuenta (próximamente)", "Soporte directo"],
  },
};
export const PLAN_KEYS = Object.keys(PLANS) as PlanKey[];

export const capText = (n: number | null, one: string, many: string) => (n === null ? `${many} sin tope` : n === 1 ? `1 ${one}` : `hasta ${n} ${many}`);

export const groupLimitMessage = (plan: PlanKey) => `Tu plan ${PLANS[plan].name} admite ${capText(PLANS[plan].groups, "equipo", "equipos")}. Pasate a un plan más grande para sumar otro.`;
export const playerLimitMessage = (plan: PlanKey) => `Tu plan ${PLANS[plan].name} admite ${capText(PLANS[plan].players, "jugador", "jugadores")}. Pasate a un plan más grande para sumar más.`;
