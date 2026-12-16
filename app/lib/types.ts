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

export type Zone = "cua" | "glu" | "isq" | "adu" | "gem" | "cor" | "lum" | "esp" | "pec" | "hom" | "bra";
export type GymCategory = "fue" | "pot" | "pre" | "cor" | "sup" | "mov";

export interface GymExercise {
  id: string;
  title: string;
  category: GymCategory;
  zones: Zone[];
  sets: number;
  reps: string;
  load: string;
  /** Pausa entre series, en segundos. */
  rest: number;
  materials: string;
  steps: string[];
  keys: string[];
  /** Para qué le sirve al futbolista. */
  use: string;
  /** Solo en los ejercicios propios del entrenador. */
  ownerId?: string;
}

export interface RoutineItem {
  uid: string;
  exerciseId: string;
  sets: number;
  reps: string;
  load: string;
}

/**
 * Un entrenamiento puede tener parte de cancha, parte de gimnasio o las dos,
 * y se asigna a grupos enteros y/o a jugadores sueltos.
 */
export interface TrainingSession {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  goal: string;
  date: string | null;
  /** Parte de cancha. */
  items: SessionItem[];
  /** Parte de gimnasio. */
  gym: RoutineItem[];
  /** Momento de la temporada (para el gimnasio). */
  period: string;
  groupIds: string[];
  playerIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Group {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface Player {
  id: string;
  ownerId: string;
  name: string;
  position: string;
  notes: string;
  groupIds: string[];
  /** Secreto del link personal: el jugador entra con él, sin cuenta. */
  accessToken: string;
  /** Última vez que abrió su link. */
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Lo que el jugador registra después de entrenar. */
export interface WorkoutLog {
  id: string;
  /** El entrenador dueño del jugador. */
  ownerId: string;
  sessionId: string;
  playerId: string;
  date: string;
  done: boolean;
  /** Esfuerzo percibido, de 1 a 10. */
  rpe: number | null;
  minutes: number | null;
  notes: string;
  /** Carga real por ejercicio de gimnasio (clave: uid del ítem de la rutina). */
  loads: Record<string, string>;
  /** Series y repeticiones que hizo en cada ejercicio de gimnasio (clave: uid del ítem). */
  work: Record<string, { sets: number | null; reps: string }>;
  /** Quién lo cargó: el jugador desde su link o el entrenador (asistencia). */
  source: "player" | "coach";
  createdAt: string;
  updatedAt: string;
}

export type PlanKey = "free" | "coach" | "club";

export interface Profile {
  id: string;
  fullName: string;
  club: string;
  role: string;
  bio: string;
  categories: string[];
  avatarUrl: string | null;
  plan: PlanKey;
  /** Cuándo aceptó los términos y la responsabilidad sobre los datos de sus jugadores. */
  acceptedTermsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  id: string;
  email: string | null;
}

/** Aviso del entrenador a sus grupos ("se suspende por lluvia"). */
export interface Notice {
  id: string;
  ownerId: string;
  body: string;
  /** Vacío = para todos sus jugadores. */
  groupIds: string[];
  createdAt: string;
}
