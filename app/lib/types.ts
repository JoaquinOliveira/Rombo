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

export type SessionKind = "training" | "match";
export type Venue = "" | "local" | "visitante" | "neutral";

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
  /** Entrenamiento o partido. */
  kind: SessionKind;
  /** Solo partidos. */
  rival: string;
  venue: Venue;
  /** "2-1": goles propios primero. */
  result: string;
  groupIds: string[];
  playerIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** Un horario fijo de un grupo o de un jugador. day: 1 = lunes … 7 = domingo. */
export interface ScheduleSlot {
  day: number;
  time: string;
  kind: "field" | "gym" | "both";
}

/** Tipo de semana de entrenamiento (microciclo). */
export type Microcycle = "adaptacion" | "ajuste" | "choque" | "descarga" | "competencia";

export interface Group {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  color: string;
  schedule: ScheduleSlot[];
  /** Tipo de cada semana, por el lunes: { "2026-12-14": "choque" }. */
  cycle: Partial<Record<string, Microcycle>>;
  createdAt: string;
  updatedAt: string;
}

export type PlayerStatus = "ok" | "injured" | "return";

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
  /** Disponible, lesionado o en vuelta progresiva. */
  status: PlayerStatus;
  /** "Desgarro isquio derecho". Lo ve el jugador. */
  statusNote: string;
  statusSince: string | null;
  /** Sus días fijos propios, aparte de los de su grupo (individual, recuperación). */
  schedule: ScheduleSlot[];
  createdAt: string;
  updatedAt: string;
}

/** Motivo de una falta. Lesión y enfermedad no cuentan en contra del cumplimiento. */
export type AbsenceReason = "" | "injured" | "sick" | "study" | "travel" | "notice" | "noshow";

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
  /** Goles en el partido. */
  goals: number | null;
  /** No vino porque estaba lesionado: no cuenta como falta. */
  injured: boolean;
  /** Por qué faltó (vacío si vino o no se sabe). */
  absence: AbsenceReason;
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
  /** Qué entrena por su cuenta: cancha, gimnasio o ambos. En un club manda el área del club. */
  area: "both" | "field" | "gym";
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

/** Resultado de un test físico (salto, sprint…). */
export interface FitnessTest {
  id: string;
  ownerId: string;
  playerId: string;
  date: string;
  /** Clave del test (ver lib/tests). */
  test: string;
  value: number;
  createdAt: string;
}
