/** Coordenadas de la pizarra: la cancha mide 100 x 64 unidades. */
export const PITCH_W = 100;
export const PITCH_H = 64;

export type FieldKind = "full" | "half" | "zone";

export type ItemKind =
  | "team" // jugador propio (azul)
  | "rival" // rival (rojo)
  | "keeper" // arquero
  | "joker" // comodín
  | "cone"
  | "ball"
  | "goal" // arco grande
  | "minigoal"
  | "zone"; // rectángulo delimitado

export type LineKind = "pass" | "run" | "shot";

export interface DiagramItem {
  id: string;
  kind: ItemKind;
  x: number;
  y: number;
  /** Ancho y alto: solo para zonas y arcos. */
  w?: number;
  h?: number;
  /** Número o letra opcional dentro del jugador. */
  label?: string;
}

export interface DiagramLine {
  id: string;
  kind: LineKind;
  points: [number, number][];
}

export interface Diagram {
  field: FieldKind;
  items: DiagramItem[];
  lines: DiagramLine[];
}

export type Phase = "cal" | "tec" | "tac" | "jue" | "fis" | "vca";
export type Age = "i" | "j" | "a";

export interface Exercise {
  id: string;
  /** null = ejercicio de la biblioteca base de Rombo. */
  ownerId: string | null;
  title: string;
  phase: Phase;
  minutes: number;
  players: string;
  ages: Age[];
  materials: string;
  steps: string[];
  keys: string[];
  variant: string;
  diagram: Diagram;
  createdAt: string;
  updatedAt: string;
}

export interface SessionItem {
  uid: string;
  exerciseId: string;
  minutes: number;
}

export interface TrainingSession {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  goal: string;
  date: string | null;
  items: SessionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  id: string;
  fullName: string;
  club: string;
  role: string;
  bio: string;
  categories: string[];
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  id: string;
  email: string | null;
}
