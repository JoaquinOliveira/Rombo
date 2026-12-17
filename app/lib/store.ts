import { BASE_EXERCISES } from "./base-exercises";
import { getSupabase, supabaseConfigured } from "./supabase";
import { registerGymExercise, registerGymExercises, unregisterGymExercise } from "./gym";
import { groupLimitMessage, PLANS, playerLimitMessage } from "./plans";
import type { AppUser, Exercise, FitnessTest, Group, GymExercise, Notice, PlanKey, Player, Profile, TrainingSession, WorkoutLog } from "./types";
import { accessToken, nowIso, uid } from "./util";

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt" | "plan" | "acceptedTermsAt">;
export type ExerciseInput = Omit<Exercise, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type SessionInput = Omit<TrainingSession, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type GroupInput = Pick<Group, "name" | "category" | "color"> & { id?: string; schedule?: Group["schedule"]; cycle?: Group["cycle"] };
export type PlayerInput = Pick<Player, "name" | "position" | "notes" | "groupIds"> & Partial<Pick<Player, "status" | "statusNote" | "statusSince" | "schedule">> & { id?: string };
export type TestInput = Pick<FitnessTest, "playerId" | "date" | "test" | "value">;
export type LogInput = Omit<WorkoutLog, "id" | "ownerId" | "createdAt" | "updatedAt" | "source"> & { id?: string };
export type NoticeInput = Pick<Notice, "body" | "groupIds">;
export type GymExerciseInput = Omit<GymExercise, "id" | "ownerId"> & { id?: string };

/** Lo que ve el jugador desde su link personal. */
export interface Portal {
  player: Player;
  coachName: string;
  club: string;
  /** Estética del club (color y escudo), si el entrenador está en uno. */
  brand?: { color: string; logo: string } | null;
  groups: { id: string; name: string; color: string; cycle?: Group["cycle"] }[];
  sessions: TrainingSession[];
  logs: WorkoutLog[];
  exercises: Exercise[];
  gymExercises: GymExercise[];
  notices: Notice[];
  tests: FitnessTest[];
}

const fillProfile = (p: Profile): Profile => ({ ...p, area: p.area ?? "both", plan: p.plan ?? "free", acceptedTermsAt: p.acceptedTermsAt ?? null });
const fillPlayer = (p: Player & { inviteCode?: string; linkedUserId?: string | null }): Player => {
  const { inviteCode: _c, linkedUserId: _l, ...rest } = p;
  return { ...rest, accessToken: p.accessToken || accessToken(), lastSeenAt: p.lastSeenAt ?? null, status: p.status ?? "ok", statusNote: p.statusNote ?? "", statusSince: p.statusSince ?? null, schedule: p.schedule ?? [] };
};
const fillLog = (l: WorkoutLog): WorkoutLog => ({ ...l, source: l.source ?? "player", work: l.work ?? {}, goals: l.goals ?? null, injured: l.injured ?? false, absence: l.absence ?? (l.injured ? "injured" : "") });

/** Completa los campos que no tenían las sesiones guardadas antes del gimnasio y los grupos. */
const fillSession = (s: TrainingSession): TrainingSession => ({
  ...s,
  gym: s.gym ?? [],
  period: s.period ?? "",
  groupIds: s.groupIds ?? [],
  playerIds: s.playerIds ?? [],
  kind: s.kind ?? "training",
  rival: s.rival ?? "",
  venue: s.venue ?? "",
  result: s.result ?? "",
});

/** Todo lo que la app necesita guardar o leer. Hay dos versiones: Supabase (real) y demo (en el navegador). */
/** Qué trabaja un entrenador en el club: cancha, gimnasio o las dos cosas. */
export type Area = "both" | "field" | "gym";
export const AREAS: Record<Area, string> = { both: "Cancha y gimnasio", field: "Cancha", gym: "Gimnasio" };
export interface ClubMember {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  role: "admin" | "coach";
  area: Area;
  joinedAt: string;
}
export interface Club {
  id: string;
  name: string;
  inviteCode: string;
  color: string;
  logo: string;
  role: "admin" | "coach";
  /** Mi área en el club. */
  area: Area;
  /** La base ya guarda áreas (si no, no se ofrece elegirlas). */
  areasReady: boolean;
  members: ClubMember[];
}

export interface Store {
  mode: "supabase" | "demo";
  getUser(): Promise<AppUser | null>;
  signOut(): Promise<void>;
  getProfile(): Promise<Profile | null>;
  saveProfile(p: ProfileInput): Promise<Profile>;
  listMyExercises(): Promise<Exercise[]>;
  getExercise(id: string): Promise<Exercise | null>;
  saveExercise(e: ExerciseInput): Promise<Exercise>;
  deleteExercise(id: string): Promise<void>;
  listSessions(): Promise<TrainingSession[]>;
  getSession(id: string): Promise<TrainingSession | null>;
  saveSession(s: SessionInput): Promise<TrainingSession>;
  deleteSession(id: string): Promise<void>;
  listGroups(): Promise<Group[]>;
  saveGroup(g: GroupInput): Promise<Group>;
  deleteGroup(id: string): Promise<void>;
  listPlayers(): Promise<Player[]>;
  savePlayer(p: PlayerInput): Promise<Player>;
  deletePlayer(id: string): Promise<void>;
  /** Registros de entrenamiento de todos mis jugadores. */
  listLogs(): Promise<WorkoutLog[]>;
  saveLog(l: LogInput): Promise<WorkoutLog>;
  /** Asistencia: guarda varios registros de una vez. Sin conexión quedan en el teléfono ("queued") y se suben solos. */
  saveLogs(l: LogInput[]): Promise<"saved" | "queued">;
  deleteLog(id: string): Promise<void>;
  /** Cambia el link personal (el anterior deja de andar). */
  renewAccessToken(id: string): Promise<Player>;
  /** Solo demo: cambia de plan sin pagar, para probar. */
  setPlan(plan: PlanKey): Promise<void>;
  /** Acepta los términos (se guarda la fecha). */
  acceptTerms(): Promise<void>;
  listNotices(): Promise<Notice[]>;
  saveNotice(n: NoticeInput): Promise<Notice>;
  deleteNotice(id: string): Promise<void>;
  /** Ejercicios de gimnasio propios. También los suma a la biblioteca en memoria. */
  listGymExercises(): Promise<GymExercise[]>;
  saveGymExercise(e: GymExerciseInput): Promise<GymExercise>;
  deleteGymExercise(id: string): Promise<void>;
  /** Tests físicos de todos mis jugadores. */
  listTests(): Promise<FitnessTest[]>;
  saveTests(list: TestInput[]): Promise<void>;
  deleteTest(id: string): Promise<void>;
  /** Lado jugador, sin cuenta y solo lectura: lo que ve con su link. null si el link no existe. */
  playerPortal(token: string): Promise<Portal | null>;
  /** El club del entrenador (null si no está en ninguno). */
  getClub(): Promise<Club | null>;
  createClub(name: string): Promise<void>;
  joinClub(code: string): Promise<void>;
  leaveClub(): Promise<void>;
  removeClubMember(userId: string): Promise<void>;
  setMemberArea(userId: string, area: Area): Promise<void>;
  renewClubCode(): Promise<void>;
  updateClub(c: { name: string; color: string; logo: string }): Promise<void>;
}

const baseById = new Map(BASE_EXERCISES.map((e) => [e.id, e]));

/* ---------------------------------------------------------------- demo --- */

const DEMO_KEY = "rombo.demo.v1";
const MODE_KEY = "rombo.mode";

interface DemoData {
  user: AppUser | null;
  profile: Profile | null;
  exercises: Exercise[];
  sessions: TrainingSession[];
  groups: Group[];
  players: Player[];
  logs: WorkoutLog[];
  notices: Notice[];
  gymExercises: GymExercise[];
  tests: FitnessTest[];
}

function readDemo(): DemoData {
  try {
    const d = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null");
    if (d && Array.isArray(d.exercises))
      return {
        groups: [],
        notices: [],
        gymExercises: [],
        tests: [],
        ...d,
        logs: (d.logs ?? []).map(fillLog),
        profile: d.profile ? fillProfile(d.profile) : null,
        sessions: (d.sessions ?? []).map(fillSession),
        players: (d.players ?? []).map(fillPlayer),
      };
  } catch {}
  return { user: null, profile: null, exercises: [], sessions: [], groups: [], players: [], logs: [], notices: [], gymExercises: [], tests: [] };
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "es");
function writeDemo(d: DemoData) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(d));
}

const NO_CLUB = "Los clubes andan con cuenta: en el modo demo no se pueden compartir datos.";
const demoStore: Store = {
  mode: "demo",
  async getClub() {
    return null;
  },
  async createClub() {
    throw new Error(NO_CLUB);
  },
  async joinClub() {
    throw new Error(NO_CLUB);
  },
  async leaveClub() {},
  async removeClubMember() {
    throw new Error(NO_CLUB);
  },
  async setMemberArea() {
    throw new Error(NO_CLUB);
  },
  async renewClubCode() {
    throw new Error(NO_CLUB);
  },
  async updateClub() {
    throw new Error(NO_CLUB);
  },
  async getUser() {
    return readDemo().user;
  },
  async signOut() {
    const d = readDemo();
    d.user = null;
    writeDemo(d);
    localStorage.removeItem(MODE_KEY);
  },
  async getProfile() {
    return readDemo().profile;
  },
  async saveProfile(p) {
    const d = readDemo();
    if (!d.user) throw new Error("No hay sesión iniciada.");
    const now = nowIso();
    clubChanged();
    d.profile = { ...p, plan: d.profile?.plan ?? "free", acceptedTermsAt: d.profile?.acceptedTermsAt ?? null, id: d.user.id, createdAt: d.profile?.createdAt ?? now, updatedAt: now };
    writeDemo(d);
    return d.profile;
  },
  async listMyExercises() {
    return [...readDemo().exercises].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async getExercise(id) {
    return baseById.get(id) ?? readDemo().exercises.find((e) => e.id === id) ?? null;
  },
  async saveExercise(e) {
    const d = readDemo();
    const now = nowIso();
    const prev = e.id ? d.exercises.find((x) => x.id === e.id) : undefined;
    const saved: Exercise = { ...e, id: prev?.id ?? uid(), ownerId: d.user?.id ?? null, createdAt: prev?.createdAt ?? now, updatedAt: now };
    d.exercises = [saved, ...d.exercises.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async deleteExercise(id) {
    const d = readDemo();
    d.exercises = d.exercises.filter((x) => x.id !== id);
    writeDemo(d);
  },
  async listSessions() {
    return [...readDemo().sessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async getSession(id) {
    return readDemo().sessions.find((s) => s.id === id) ?? null;
  },
  async saveSession(s) {
    const d = readDemo();
    const now = nowIso();
    const prev = s.id ? d.sessions.find((x) => x.id === s.id) : undefined;
    const saved: TrainingSession = fillSession({ ...s, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", createdAt: prev?.createdAt ?? now, updatedAt: now });
    d.sessions = [saved, ...d.sessions.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async deleteSession(id) {
    const d = readDemo();
    d.sessions = d.sessions.filter((x) => x.id !== id);
    d.logs = d.logs.filter((x) => x.sessionId !== id);
    writeDemo(d);
  },
  async listGroups() {
    return readDemo().groups.map((g) => ({ ...g, schedule: g.schedule ?? [], cycle: g.cycle ?? {} })).sort(byName);
  },
  async saveGroup(g) {
    const d = readDemo();
    const now = nowIso();
    const prev = g.id ? d.groups.find((x) => x.id === g.id) : undefined;
    const plan = d.profile?.plan ?? "free";
    const cap = PLANS[plan].groups;
    if (!prev && cap !== null && d.groups.length >= cap) throw new Error(groupLimitMessage(plan));
    const saved: Group = { name: g.name, category: g.category, color: g.color, schedule: g.schedule ?? prev?.schedule ?? [], cycle: g.cycle ?? prev?.cycle ?? {}, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", createdAt: prev?.createdAt ?? now, updatedAt: now };
    d.groups = [saved, ...d.groups.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async deleteGroup(id) {
    const d = readDemo();
    d.groups = d.groups.filter((x) => x.id !== id);
    d.players = d.players.map((p) => ({ ...p, groupIds: p.groupIds.filter((g) => g !== id) }));
    d.sessions = d.sessions.map((s) => ({ ...s, groupIds: s.groupIds.filter((g) => g !== id) }));
    d.notices = d.notices.filter((n) => !(n.groupIds.length === 1 && n.groupIds[0] === id)).map((n) => ({ ...n, groupIds: n.groupIds.filter((g) => g !== id) }));
    writeDemo(d);
  },
  async listPlayers() {
    return [...readDemo().players].sort(byName);
  },
  async savePlayer(p) {
    const d = readDemo();
    const now = nowIso();
    const prev = p.id ? d.players.find((x) => x.id === p.id) : undefined;
    const plan = d.profile?.plan ?? "free";
    const cap = PLANS[plan].players;
    if (!prev && cap !== null && d.players.length >= cap) throw new Error(playerLimitMessage(plan));
    const saved: Player = {
      name: p.name,
      position: p.position,
      notes: p.notes,
      groupIds: p.groupIds,
      accessToken: prev?.accessToken ?? accessToken(),
      lastSeenAt: prev?.lastSeenAt ?? null,
      status: p.status ?? prev?.status ?? "ok",
      statusNote: p.statusNote ?? prev?.statusNote ?? "",
      statusSince: p.statusSince !== undefined ? p.statusSince : (prev?.statusSince ?? null),
      schedule: p.schedule ?? prev?.schedule ?? [],
      id: prev?.id ?? uid(),
      ownerId: d.user?.id ?? "",
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };
    d.players = [saved, ...d.players.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async deletePlayer(id) {
    const d = readDemo();
    d.players = d.players.filter((x) => x.id !== id);
    d.sessions = d.sessions.map((s) => ({ ...s, playerIds: s.playerIds.filter((p) => p !== id) }));
    d.logs = d.logs.filter((x) => x.playerId !== id);
    d.tests = d.tests.filter((x) => x.playerId !== id);
    writeDemo(d);
  },
  async listLogs() {
    return [...readDemo().logs].sort((a, b) => b.date.localeCompare(a.date));
  },
  async saveLog(l) {
    const d = readDemo();
    return demoPutLog(d, l, "coach");
  },
  async saveLogs(list) {
    const d = readDemo();
    for (const l of list) demoPutLog(d, l, "coach");
    return "saved";
  },
  async deleteLog(id) {
    const d = readDemo();
    d.logs = d.logs.filter((x) => x.id !== id);
    writeDemo(d);
  },
  async renewAccessToken(id) {
    const d = readDemo();
    d.players = d.players.map((p) => (p.id === id ? { ...p, accessToken: accessToken() } : p));
    writeDemo(d);
    return d.players.find((p) => p.id === id)!;
  },
  async setPlan(plan) {
    const d = readDemo();
    if (d.profile) d.profile = { ...d.profile, plan };
    writeDemo(d);
  },
  async acceptTerms() {
    const d = readDemo();
    if (d.profile) d.profile = { ...d.profile, acceptedTermsAt: nowIso() };
    writeDemo(d);
  },
  async listNotices() {
    return [...readDemo().notices].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async saveNotice(n) {
    const d = readDemo();
    const saved: Notice = { id: uid(), ownerId: d.user?.id ?? "", body: n.body, groupIds: n.groupIds, createdAt: nowIso() };
    d.notices = [saved, ...d.notices];
    writeDemo(d);
    return saved;
  },
  async deleteNotice(id) {
    const d = readDemo();
    d.notices = d.notices.filter((n) => n.id !== id);
    writeDemo(d);
  },
  async listGymExercises() {
    const list = readDemo().gymExercises;
    registerGymExercises(list);
    return list;
  },
  async saveGymExercise(e) {
    const d = readDemo();
    const saved: GymExercise = { ...e, id: e.id ?? uid(), ownerId: d.user?.id ?? "" };
    d.gymExercises = [saved, ...d.gymExercises.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    registerGymExercise(saved);
    return saved;
  },
  async deleteGymExercise(id) {
    const d = readDemo();
    d.gymExercises = d.gymExercises.filter((x) => x.id !== id);
    writeDemo(d);
    unregisterGymExercise(id);
  },
  async listTests() {
    return [...readDemo().tests].sort((a, b) => a.date.localeCompare(b.date));
  },
  async saveTests(list) {
    const d = readDemo();
    const now = nowIso();
    d.tests = [...d.tests, ...list.map((t) => ({ ...t, id: uid(), ownerId: d.user?.id ?? "", createdAt: now }))];
    writeDemo(d);
  },
  async deleteTest(id) {
    const d = readDemo();
    d.tests = d.tests.filter((t) => t.id !== id);
    writeDemo(d);
  },
  async playerPortal(token) {
    const d = readDemo();
    const player = d.players.find((p) => p.accessToken === token);
    if (!player) return null;
    d.players = d.players.map((p) => (p.id === player.id ? { ...p, lastSeenAt: nowIso() } : p));
    writeDemo(d);
    const sessions = d.sessions.filter((s) => s.playerIds.includes(player.id) || s.groupIds.some((g) => player.groupIds.includes(g)));
    const exIds = new Set(sessions.flatMap((s) => s.items.map((i) => i.exerciseId)));
    const gymIds = new Set(sessions.flatMap((s) => s.gym.map((i) => i.exerciseId)));
    const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
    return {
      player: { ...player, notes: "" },
      coachName: d.profile?.fullName ?? "Tu entrenador",
      club: d.profile?.club ?? "",
      groups: d.groups.filter((g) => player.groupIds.includes(g.id)).map(({ id, name, color, cycle }) => ({ id, name, color, cycle })),
      sessions,
      logs: d.logs.filter((l) => l.playerId === player.id),
      exercises: d.exercises.filter((e) => exIds.has(e.id)),
      gymExercises: d.gymExercises.filter((e) => gymIds.has(e.id)),
      tests: d.tests.filter((t) => t.playerId === player.id),
      notices: d.notices.filter((n) => n.createdAt > monthAgo && (!n.groupIds.length || n.groupIds.some((g) => player.groupIds.includes(g)))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  },
};

/** Un registro por jugador y entrenamiento. */
function demoPutLog(d: DemoData, l: LogInput, source: WorkoutLog["source"]) {
  const now = nowIso();
  const prev = d.logs.find((x) => (l.id ? x.id === l.id : x.sessionId === l.sessionId && x.playerId === l.playerId));
  // Si el entrenador edita un registro del jugador, sigue siendo del jugador.
  const saved: WorkoutLog = { ...l, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", source: source === "coach" && prev ? prev.source : source, createdAt: prev?.createdAt ?? now, updatedAt: now };
  d.logs = [saved, ...d.logs.filter((x) => x.id !== saved.id)];
  writeDemo(d);
  return saved;
}

/** Entra en modo demo: todo se guarda solo en este navegador. */
export function startDemo(): AppUser {
  const d = readDemo();
  d.user ??= { id: "demo-" + uid(), email: null };
  writeDemo(d);
  localStorage.setItem(MODE_KEY, "demo");
  return d.user;
}

/* ------------------------------------------------------------ supabase --- */

type Row = Record<string, any>;

const toProfile = (r: Row): Profile => ({
  id: r.id,
  fullName: r.full_name ?? "",
  club: r.club ?? "",
  role: r.role ?? "",
  bio: r.bio ?? "",
  categories: r.categories ?? [],
  avatarUrl: r.avatar_url ?? null,
  area: r.area === "field" || r.area === "gym" ? r.area : "both",
  plan: r.plan ?? "free",
  acceptedTermsAt: r.accepted_terms_at ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toExercise = (r: Row): Exercise => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title,
  phase: r.phase,
  minutes: r.minutes,
  players: r.players ?? "",
  ages: r.ages ?? [],
  materials: r.materials ?? "",
  steps: r.steps ?? [],
  keys: r.keys ?? [],
  variant: r.variant ?? "",
  diagram: r.diagram,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toSession = (r: Row): TrainingSession => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title ?? "",
  category: r.category ?? "",
  goal: r.goal ?? "",
  date: r.date ?? null,
  items: r.items ?? [],
  gym: r.gym ?? [],
  period: r.period ?? "",
  groupIds: r.group_ids ?? [],
  playerIds: r.player_ids ?? [],
  kind: r.kind ?? "training",
  rival: r.rival ?? "",
  venue: r.venue ?? "",
  result: r.result ?? "",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toGroup = (r: Row): Group => ({ id: r.id, ownerId: r.owner_id, name: r.name, category: r.category ?? "", color: r.color ?? "#2F6FDB", schedule: Array.isArray(r.schedule) ? r.schedule : [], cycle: r.cycle && typeof r.cycle === "object" && !Array.isArray(r.cycle) ? r.cycle : {}, createdAt: r.created_at, updatedAt: r.updated_at });

const toPlayer = (r: Row): Player => ({
  id: r.id,
  ownerId: r.owner_id,
  name: r.name,
  position: r.position ?? "",
  notes: r.notes ?? "",
  groupIds: r.group_ids ?? [],
  accessToken: r.access_token ?? "",
  lastSeenAt: r.last_seen_at ?? null,
  status: r.status ?? "ok",
  statusNote: r.status_note ?? "",
  statusSince: r.status_since ?? null,
  schedule: Array.isArray(r.schedule) ? r.schedule : [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toLog = (r: Row): WorkoutLog => ({
  id: r.id,
  ownerId: r.owner_id,
  sessionId: r.session_id,
  playerId: r.player_id,
  date: r.date,
  done: r.done,
  rpe: r.rpe ?? null,
  minutes: r.minutes ?? null,
  notes: r.notes ?? "",
  loads: r.loads ?? {},
  work: r.work ?? {},
  goals: r.goals ?? null,
  injured: r.injured ?? false,
  absence: r.absence ?? (r.injured ? "injured" : ""),
  source: r.source ?? "player",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const logRow = (l: LogInput) => ({
  ...(l.id ? { id: l.id } : {}),
  session_id: l.sessionId,
  player_id: l.playerId,
  date: l.date,
  done: l.done,
  rpe: l.rpe,
  minutes: l.minutes,
  notes: l.notes,
  loads: l.loads,
  work: l.work,
  goals: l.goals,
  injured: l.injured,
  absence: l.absence ?? "",
});

/**
 * Sube registros de asistencia. Si la base todavía no tiene la columna del motivo de la falta
 * (migración sin aplicar), los sube sin ella en vez de fallar.
 */
async function upsertLogs(rows: ReturnType<typeof logRow>[], one = false) {
  const send = (rs: object[]) => {
    const q = getSupabase().from("workout_logs").upsert(rs, { onConflict: "session_id,player_id" });
    return one ? q.select().single() : q;
  };
  let res = await send(rows);
  if (res.error && /absence/.test(res.error.message)) res = await send(rows.map(({ absence: _, ...r }) => r));
  return check(res);
}

const toTest = (r: Row): FitnessTest => ({ id: r.id, ownerId: r.owner_id, playerId: r.player_id, date: r.date, test: r.test, value: Number(r.value), createdAt: r.created_at });

const toNotice = (r: Row): Notice => ({ id: r.id, ownerId: r.owner_id, body: r.body, groupIds: r.group_ids ?? [], createdAt: r.created_at });

const toGym = (r: Row): GymExercise => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title,
  category: r.category,
  zones: r.zones ?? [],
  sets: r.sets,
  reps: r.reps ?? "",
  load: r.load ?? "",
  rest: r.rest ?? 60,
  materials: r.materials ?? "",
  steps: r.steps ?? [],
  keys: r.keys ?? [],
  use: r.purpose ?? "",
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/* Sin conexión: lo último leído queda guardado en el teléfono y la asistencia espera para subirse. */
const CACHE = "rombo.cache.";
const LAST_USER = "rombo.lastUser";
const OUTBOX = "rombo.outbox.";

const isOffline = (e: unknown) => (typeof navigator !== "undefined" && navigator.onLine === false) || /fetch|network|load failed/i.test(e instanceof Error ? e.message : String(e));

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

async function sessionUser(): Promise<AppUser | null> {
  const { data } = await getSupabase().auth.getSession();
  const u = data.session?.user;
  if (u) {
    const user = { id: u.id, email: u.email ?? null };
    writeJson(LAST_USER, user);
    return user;
  }
  // Sin señal el token no se puede renovar: seguimos con el último usuario para mostrar lo guardado.
  return typeof navigator !== "undefined" && navigator.onLine === false ? readJson<AppUser>(LAST_USER) : null;
}

async function requireUserId() {
  const u = await sessionUser();
  if (!u) throw new Error("No hay sesión iniciada.");
  return u.id;
}

// Yo y mis compañeros de club: sus datos se ven como propios. Se guarda un rato para no preguntar en cada lista.
let team: { uid: string; ids: string[]; at: number } | null = null;
function clubChanged() {
  team = null;
  area = null;
}

const toArea = (a: unknown): Area => (a === "field" || a === "gym" ? a : "both");
const AREA_KEY = "rombo.area";
let area: { value: Area; at: number } | null = null;
function rememberArea(a: unknown) {
  area = { value: toArea(a), at: Date.now() };
  try {
    localStorage.setItem(AREA_KEY, area.value);
  } catch {}
}
/** Mi área: la que me puso el club, o la que elegí en mi perfil si entreno por mi cuenta. */
export async function myArea(): Promise<Area> {
  if (area && Date.now() - area.at < 60_000) return area.value;
  const s = getStore();
  try {
    const club = s.mode === "supabase" ? await s.getClub() : null;
    const a = club ? club.area : toArea((await s.getProfile())?.area);
    rememberArea(a);
    return a;
  } catch {
    try {
      return toArea(localStorage.getItem(AREA_KEY));
    } catch {
      return "both";
    }
  }
}
async function teamIds(uid: string) {
  if (team && team.uid === uid && Date.now() - team.at < 60_000) return team.ids;
  const r = check(await getSupabase().rpc("teammates")) as unknown;
  const ids = Array.isArray(r) ? r.map((x) => (typeof x === "string" ? x : (x as Row).teammates)).filter(Boolean) : [];
  team = { uid, ids: ids.length ? ids : [uid], at: Date.now() };
  return team.ids;
}

/** ¿El entrenador comparte datos con otros (está en un club con más gente)? */
export async function inClub() {
  if (getStore().mode !== "supabase") return false;
  const u = await sessionUser().catch(() => null);
  if (!u) return false;
  try {
    return (await teamIds(u.id)).length > 1;
  } catch {
    return team?.uid === u.id && team.ids.length > 1;
  }
}

async function cacheKey(name: string) {
  return CACHE + ((await sessionUser())?.id ?? "anon") + "." + name;
}

async function cached<T>(name: string, run: () => Promise<T>): Promise<T> {
  const key = await cacheKey(name);
  try {
    const v = await run();
    writeJson(key, v);
    return v;
  } catch (e) {
    const saved = isOffline(e) ? readJson<T>(key) : null;
    if (saved !== null) return saved;
    throw e;
  }
}

/** Asistencias que esperan conexión para subirse. */
export async function pendingUploads(): Promise<number> {
  const u = await sessionUser().catch(() => null);
  return u ? (readJson<LogInput[][]>(OUTBOX + u.id) ?? []).length : 0;
}

const outboxChanged = () => typeof window !== "undefined" && window.dispatchEvent(new Event("rombo-outbox"));

/** Intenta subir lo que quedó guardado sin conexión. Devuelve cuántas asistencias subió. */
export async function flushOutbox(): Promise<number> {
  const u = await sessionUser().catch(() => null);
  if (!u) return 0;
  const key = OUTBOX + u.id;
  const queue = readJson<LogInput[][]>(key) ?? [];
  let sent = 0;
  while (queue.length) {
    try {
      await upsertLogs(queue[0]!.map(logRow));
    } catch {
      break;
    }
    queue.shift();
    sent++;
    writeJson(key, queue);
  }
  if (sent) {
    forgetMemo();
    outboxChanged();
  }
  return sent;
}

async function queueLogs(list: LogInput[]) {
  const u = await requireUserId();
  writeJson(OUTBOX + u, [...(readJson<LogInput[][]>(OUTBOX + u) ?? []), list]);
  // Que lo guardado se vea enseguida en la app, aunque todavía no haya subido.
  const key = await cacheKey("listLogs");
  const logs = readJson<WorkoutLog[]>(key) ?? [];
  const now = nowIso();
  const fresh = list.map((l): WorkoutLog => {
    const prev = logs.find((x) => x.sessionId === l.sessionId && x.playerId === l.playerId);
    return { ...l, id: prev?.id ?? "pendiente-" + uid(), ownerId: u, source: prev?.source ?? "coach", createdAt: prev?.createdAt ?? now, updatedAt: now };
  });
  const keys = new Set(list.map((l) => l.sessionId + l.playerId));
  writeJson(key, [...fresh, ...logs.filter((x) => !keys.has(x.sessionId + x.playerId))]);
  outboxChanged();
}

const supabaseStore: Store = {
  mode: "supabase",
  async getUser() {
    return sessionUser();
  },
  async getClub() {
    const r = check(await getSupabase().rpc("club_overview")) as Row | null;
    rememberArea(r?.area);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      inviteCode: r.invite_code,
      color: r.color ?? "",
      logo: r.logo ?? "",
      role: r.role,
      area: toArea(r.area),
      areasReady: r.area != null,
      members: (r.members ?? []).map((m: Row) => ({ userId: m.user_id, fullName: m.full_name || "Entrenador", avatarUrl: m.avatar_url ?? null, role: m.role, area: toArea(m.area), joinedAt: m.joined_at })),
    };
  },
  async createClub(name) {
    check(await getSupabase().rpc("create_club", { p_name: name }));
    clubChanged();
  },
  async joinClub(code) {
    check(await getSupabase().rpc("join_club", { p_code: code }));
    clubChanged();
  },
  async leaveClub() {
    check(await getSupabase().rpc("leave_club"));
    clubChanged();
  },
  async removeClubMember(userId) {
    check(await getSupabase().rpc("remove_club_member", { p_user: userId }));
    clubChanged();
  },
  async setMemberArea(userId, area) {
    check(await getSupabase().rpc("set_member_area", { p_user: userId, p_area: area }));
    clubChanged();
  },
  async renewClubCode() {
    check(await getSupabase().rpc("renew_club_code"));
  },
  async updateClub(c) {
    check(await getSupabase().rpc("update_club", { p_name: c.name, p_color: c.color, p_logo: c.logo }));
  },
  async signOut() {
    clubChanged();
    const u = await sessionUser().catch(() => null);
    await getSupabase().auth.signOut();
    try {
      localStorage.removeItem(LAST_USER);
      for (const k of Object.keys(localStorage)) if (u && k.startsWith(CACHE + u.id)) localStorage.removeItem(k);
    } catch {}
  },
  async getProfile() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("profiles").select("*").eq("id", id).maybeSingle());
    return r ? toProfile(r) : null;
  },
  async saveProfile(p) {
    const id = await requireUserId();
    const r = check(
      await getSupabase()
        .from("profiles")
        .upsert({ id, full_name: p.fullName, club: p.club, role: p.role, bio: p.bio, categories: p.categories, avatar_url: p.avatarUrl, ...(p.area ? { area: p.area } : {}) })
        .select()
        .single(),
    );
    return toProfile(r);
  },
  async listMyExercises() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("exercises").select("*").in("owner_id", await teamIds(id)).order("updated_at", { ascending: false }));
    return (r ?? []).map(toExercise);
  },
  async getExercise(id) {
    if (baseById.has(id)) return baseById.get(id)!;
    const r = check(await getSupabase().from("exercises").select("*").eq("id", id).maybeSingle());
    return r ? toExercise(r) : null;
  },
  async saveExercise(e) {
    const owner = await requireUserId();
    const row = {
      ...(e.id ? { id: e.id } : {}),
      owner_id: owner,
      title: e.title,
      phase: e.phase,
      minutes: e.minutes,
      players: e.players,
      ages: e.ages,
      materials: e.materials,
      steps: e.steps,
      keys: e.keys,
      variant: e.variant,
      diagram: e.diagram,
    };
    const r = check(await getSupabase().from("exercises").upsert(row).select().single());
    return toExercise(r);
  },
  async deleteExercise(id) {
    check(await getSupabase().from("exercises").delete().eq("id", id));
  },
  async listSessions() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("sessions").select("*").in("owner_id", await teamIds(id)).order("updated_at", { ascending: false }));
    return (r ?? []).map(toSession);
  },
  async getSession(id) {
    try {
      const r = check(await getSupabase().from("sessions").select("*").eq("id", id).maybeSingle());
      return r ? toSession(r) : null;
    } catch (e) {
      const list = isOffline(e) ? readJson<TrainingSession[]>(await cacheKey("listSessions")) : null;
      if (list) return list.find((s) => s.id === id) ?? null;
      throw e;
    }
  },
  async saveSession(s) {
    const owner = await requireUserId();
    const row = {
      ...(s.id ? { id: s.id } : {}),
      owner_id: owner,
      title: s.title,
      category: s.category,
      goal: s.goal,
      date: s.date,
      items: s.items,
      gym: s.gym,
      period: s.period,
      group_ids: s.groupIds,
      player_ids: s.playerIds,
      kind: s.kind,
      rival: s.rival,
      venue: s.venue,
      result: s.result,
    };
    const r = check(await getSupabase().from("sessions").upsert(row).select().single());
    return toSession(r);
  },
  async deleteSession(id) {
    check(await getSupabase().from("sessions").delete().eq("id", id));
  },
  async listGroups() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("groups").select("*").in("owner_id", await teamIds(id)).order("name"));
    return (r ?? []).map(toGroup);
  },
  async saveGroup(g) {
    const owner = await requireUserId();
    const r = check(await getSupabase().from("groups").upsert({ ...(g.id ? { id: g.id } : {}), owner_id: owner, name: g.name, category: g.category, color: g.color, ...(g.schedule ? { schedule: g.schedule } : {}), ...(g.cycle ? { cycle: g.cycle } : {}) }).select().single());
    return toGroup(r);
  },
  async deleteGroup(id) {
    // Las referencias en jugadores y sesiones las limpia un trigger de la base.
    check(await getSupabase().from("groups").delete().eq("id", id));
  },
  async listPlayers() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("players").select("*").in("owner_id", await teamIds(id)).order("name"));
    return (r ?? []).map(toPlayer);
  },
  async savePlayer(p) {
    const owner = await requireUserId();
    const r = check(
      await getSupabase()
        .from("players")
        .upsert({
          ...(p.id ? { id: p.id } : {}),
          owner_id: owner,
          name: p.name,
          position: p.position,
          notes: p.notes,
          group_ids: p.groupIds,
          ...(p.status !== undefined ? { status: p.status } : {}),
          ...(p.statusNote !== undefined ? { status_note: p.statusNote } : {}),
          ...(p.statusSince !== undefined ? { status_since: p.statusSince } : {}),
          ...(p.schedule !== undefined ? { schedule: p.schedule } : {}),
        })
        .select()
        .single(),
    );
    return toPlayer(r);
  },
  async deletePlayer(id) {
    check(await getSupabase().from("players").delete().eq("id", id));
  },
  async listLogs() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("workout_logs").select("*").in("owner_id", await teamIds(id)).order("date", { ascending: false }));
    return (r ?? []).map(toLog);
  },
  async saveLog(l) {
    // El dueño (entrenador) lo completa la base a partir del jugador.
    const r = await upsertLogs([logRow(l)], true);
    return toLog(r);
  },
  async saveLogs(list) {
    if (!list.length) return "saved";
    try {
      await upsertLogs(list.map(logRow));
      return "saved";
    } catch (e) {
      if (!isOffline(e)) throw e;
      await queueLogs(list);
      return "queued";
    }
  },
  async deleteLog(id) {
    check(await getSupabase().from("workout_logs").delete().eq("id", id));
  },
  async renewAccessToken(id) {
    return toPlayer(check(await getSupabase().rpc("renew_access_token", { p_player: id })) as Row);
  },
  async setPlan() {
    throw new Error("El plan se cambia al pagar la suscripción.");
  },
  async acceptTerms() {
    const id = await requireUserId();
    check(await getSupabase().from("profiles").update({ accepted_terms_at: nowIso() }).eq("id", id));
  },
  async listNotices() {
    const id = await requireUserId();
    return (check(await getSupabase().from("notices").select("*").in("owner_id", await teamIds(id)).order("created_at", { ascending: false }).limit(50)) ?? []).map(toNotice);
  },
  async saveNotice(n) {
    const owner = await requireUserId();
    return toNotice(check(await getSupabase().from("notices").insert({ owner_id: owner, body: n.body, group_ids: n.groupIds }).select().single()) as Row);
  },
  async deleteNotice(id) {
    check(await getSupabase().from("notices").delete().eq("id", id));
  },
  async listGymExercises() {
    const id = await requireUserId();
    const list = (check(await getSupabase().from("gym_exercises").select("*").in("owner_id", await teamIds(id)).order("updated_at", { ascending: false })) ?? []).map(toGym);
    registerGymExercises(list);
    return list;
  },
  async saveGymExercise(e) {
    const owner = await requireUserId();
    const row = {
      ...(e.id ? { id: e.id } : {}),
      owner_id: owner,
      title: e.title,
      category: e.category,
      zones: e.zones,
      sets: e.sets,
      reps: e.reps,
      load: e.load,
      rest: e.rest,
      materials: e.materials,
      steps: e.steps,
      keys: e.keys,
      purpose: e.use,
    };
    const saved = toGym(check(await getSupabase().from("gym_exercises").upsert(row).select().single()) as Row);
    registerGymExercise(saved);
    return saved;
  },
  async deleteGymExercise(id) {
    check(await getSupabase().from("gym_exercises").delete().eq("id", id));
    unregisterGymExercise(id);
  },
  async listTests() {
    const id = await requireUserId();
    return (check(await getSupabase().from("fitness_tests").select("*").in("owner_id", await teamIds(id)).order("date")) ?? []).map(toTest);
  },
  async saveTests(list) {
    if (!list.length) return;
    const owner = await requireUserId();
    check(await getSupabase().from("fitness_tests").insert(list.map((t) => ({ owner_id: owner, player_id: t.playerId, date: t.date, test: t.test, value: t.value }))));
  },
  async deleteTest(id) {
    check(await getSupabase().from("fitness_tests").delete().eq("id", id));
  },
  async playerPortal(token) {
    const r = check(await getSupabase().rpc("player_portal", { p_token: token })) as Row | null;
    if (!r) return null;
    const player: Player = { ...toPlayer({ ...r.player, notes: "", access_token: token }) };
    return {
      player,
      coachName: r.coach?.full_name || "Tu entrenador",
      club: r.coach?.club ?? "",
      brand: r.brand ? { color: r.brand.color ?? "", logo: r.brand.logo ?? "" } : null,
      groups: r.groups ?? [],
      // La base ya manda solo lo asignado a este jugador.
      sessions: (r.sessions ?? []).map((x: Row) => ({ ...toSession(x), playerIds: [player.id] })),
      logs: (r.logs ?? []).map(toLog),
      exercises: (r.exercises ?? []).map(toExercise),
      gymExercises: (r.gym_exercises ?? []).map(toGym),
      notices: (r.notices ?? []).map(toNotice),
      tests: (r.tests ?? []).map(toTest),
    };
  },
};

/*
 * Memoria de lo leído, para que cambiar de pestaña sea instantáneo como en una
 * app: lo recién leído se reusa tal cual; lo de hace un rato se muestra al toque
 * y se vuelve a pedir por atrás (si cambió algo, la pantalla se actualiza sola).
 * Cualquier cambio que haga el entrenador borra la memoria.
 */
const FRESH = 15_000;
const STALE = 10 * 60_000;
const memo = new Map<string, { v: unknown; at: number }>();
const inflight = new Map<string, Promise<unknown>>();
let memoGen = 0;
export function forgetMemo() {
  area = null;
  memo.clear();
  inflight.clear();
  memoGen++;
}
function fetchMemo(k: string, run: () => Promise<unknown>) {
  let p = inflight.get(k);
  if (!p) {
    const gen = memoGen;
    p = run()
      .then((v) => {
        if (gen === memoGen) memo.set(k, { v, at: Date.now() });
        return v;
      })
      .finally(() => {
        if (inflight.get(k) === p) inflight.delete(k);
      });
    inflight.set(k, p);
  }
  return p;
}
async function memoRead(k: string, run: () => Promise<unknown>) {
  const m = memo.get(k);
  const age = m ? Date.now() - m.at : Infinity;
  if (m && age < FRESH) return m.v;
  if (m && age < STALE) {
    const before = JSON.stringify(m.v);
    fetchMemo(k, run)
      .then((v) => {
        if (JSON.stringify(v) !== before) window.dispatchEvent(new Event("rombo:data"));
      })
      .catch(() => {});
    return m.v;
  }
  return fetchMemo(k, run);
}

// Lo que se lee queda guardado para abrir la app sin señal (en la cancha).
const READS = ["getProfile", "listMyExercises", "listSessions", "listGroups", "listPlayers", "listLogs", "listNotices", "listGymExercises", "listTests"] as const;
for (const k of READS) {
  const run = (supabaseStore[k] as () => Promise<unknown>).bind(supabaseStore);
  const read = async () => {
    const v = await cached(k, run);
    if (k === "listGymExercises") registerGymExercises(v as GymExercise[]);
    return v;
  };
  (supabaseStore as unknown as Record<string, () => Promise<unknown>>)[k] = () => memoRead(k, read);
}
{
  const run = supabaseStore.getClub.bind(supabaseStore);
  supabaseStore.getClub = () => memoRead("getClub", run) as ReturnType<Store["getClub"]>;
}
// Todo lo que escribe borra la memoria (antes y después, por si algo leía en el medio).
for (const k of Object.keys(supabaseStore) as (keyof Store)[]) {
  if (!/^(save|delete|set|create|join|leave|remove|renew|update|accept|signOut)/.test(k)) continue;
  const run = (supabaseStore[k] as (...a: unknown[]) => Promise<unknown>).bind(supabaseStore);
  (supabaseStore as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[k] = async (...a: unknown[]) => {
    forgetMemo();
    try {
      return await run(...a);
    } finally {
      forgetMemo();
    }
  };
}

/** Lee por adelantado lo que usan las otras pestañas, para que abran al instante. */
export function warmUp() {
  const s = getStore();
  if (s.mode !== "supabase") return;
  for (const k of READS) void (s[k] as () => Promise<unknown>)().catch(() => {});
}

/** Devuelve la versión del almacenamiento que corresponde a este navegador. */
export function getStore(): Store {
  if (!supabaseConfigured) return demoStore;
  try {
    if (localStorage.getItem(MODE_KEY) === "demo") return demoStore;
  } catch {}
  return supabaseStore;
}

export { supabaseConfigured };

/* ------------------------------------------------- pasar la demo a real --- */

/** Lo que quedó armado en el modo demo de este navegador. */
export function demoLeftovers() {
  try {
    const d = readDemo();
    const n = d.exercises.length + d.sessions.length + d.groups.length + d.players.length + d.gymExercises.length;
    return n ? { exercises: d.exercises.length, sessions: d.sessions.length, groups: d.groups.length, players: d.players.length, gym: d.gymExercises.length } : null;
  } catch {
    return null;
  }
}

/** Copia lo armado en la demo a la cuenta real. Lo que el plan no admite se saltea y se avisa. */
export async function importDemoInto(store: Store): Promise<string[]> {
  const d = readDemo();
  const skipped: string[] = [];
  const ex = new Map<string, string>();
  const gym = new Map<string, string>();
  const groups = new Map<string, string>();
  const players = new Map<string, string>();
  for (const e of [...d.exercises].reverse()) {
    const { id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = e;
    ex.set(id, (await store.saveExercise(rest)).id);
  }
  for (const e of d.gymExercises) {
    const { id, ownerId: _o, ...rest } = e;
    gym.set(id, (await store.saveGymExercise(rest)).id);
  }
  for (const g of d.groups) {
    try {
      groups.set(g.id, (await store.saveGroup({ name: g.name, category: g.category, color: g.color })).id);
    } catch {
      skipped.push(`el grupo ${g.name}`);
    }
  }
  for (const p of d.players) {
    try {
      const groupIds = p.groupIds.map((g) => groups.get(g)).filter((g): g is string => !!g);
      players.set(p.id, (await store.savePlayer({ name: p.name, position: p.position, notes: p.notes, groupIds })).id);
    } catch {
      skipped.push(p.name);
    }
  }
  for (const s of [...d.sessions].reverse()) {
    const { id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = s;
    await store.saveSession({
      ...rest,
      items: s.items.map((it) => ({ ...it, exerciseId: ex.get(it.exerciseId) ?? it.exerciseId })),
      gym: s.gym.map((it) => ({ ...it, exerciseId: gym.get(it.exerciseId) ?? it.exerciseId })),
      groupIds: s.groupIds.map((g) => groups.get(g)).filter((g): g is string => !!g),
      playerIds: s.playerIds.map((p) => players.get(p)).filter((p): p is string => !!p),
    });
  }
  localStorage.removeItem(DEMO_KEY);
  return skipped;
}

/** Descarta lo armado en la demo. */
export function discardDemo() {
  localStorage.removeItem(DEMO_KEY);
}

let gymLoad: Promise<unknown> | null = null;
/** Carga una sola vez los ejercicios de gimnasio propios (para que la biblioteca los conozca). */
export function ensureGym() {
  gymLoad ??= getStore()
    .listGymExercises()
    .catch(() => {
      gymLoad = null;
    });
  return gymLoad;
}
/** Al salir o cambiar de cuenta, se vuelven a cargar. */
export function forgetGym() {
  gymLoad = null;
  registerGymExercises([]);
}
