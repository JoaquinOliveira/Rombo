import { BASE_EXERCISES } from "./base-exercises";
import { getSupabase, supabaseConfigured } from "./supabase";
import { registerGymExercise, registerGymExercises, unregisterGymExercise } from "./gym";
import { groupLimitMessage, PLANS, playerLimitMessage } from "./plans";
import type { AppUser, Exercise, Group, GymExercise, Notice, PlanKey, Player, Profile, TrainingSession, WorkoutLog } from "./types";
import { accessToken, nowIso, uid } from "./util";

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt" | "plan" | "acceptedTermsAt">;
export type ExerciseInput = Omit<Exercise, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type SessionInput = Omit<TrainingSession, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type GroupInput = Pick<Group, "name" | "category" | "color"> & { id?: string };
export type PlayerInput = Pick<Player, "name" | "position" | "notes" | "groupIds"> & { id?: string };
export type LogInput = Omit<WorkoutLog, "id" | "ownerId" | "createdAt" | "updatedAt" | "source"> & { id?: string };
export type NoticeInput = Pick<Notice, "body" | "groupIds">;
export type GymExerciseInput = Omit<GymExercise, "id" | "ownerId"> & { id?: string };

/** Lo que ve el jugador desde su link personal. */
export interface Portal {
  player: Player;
  coachName: string;
  club: string;
  groups: { id: string; name: string; color: string }[];
  sessions: TrainingSession[];
  logs: WorkoutLog[];
  exercises: Exercise[];
  gymExercises: GymExercise[];
  notices: Notice[];
}

const fillProfile = (p: Profile): Profile => ({ ...p, plan: p.plan ?? "free", acceptedTermsAt: p.acceptedTermsAt ?? null });
const fillPlayer = (p: Player & { inviteCode?: string; linkedUserId?: string | null }): Player => {
  const { inviteCode: _c, linkedUserId: _l, ...rest } = p;
  return { ...rest, accessToken: p.accessToken || accessToken(), lastSeenAt: p.lastSeenAt ?? null };
};
const fillLog = (l: WorkoutLog): WorkoutLog => ({ ...l, source: l.source ?? "player" });

/** Completa los campos que no tenían las sesiones guardadas antes del gimnasio y los grupos. */
const fillSession = (s: TrainingSession): TrainingSession => ({ ...s, gym: s.gym ?? [], period: s.period ?? "", groupIds: s.groupIds ?? [], playerIds: s.playerIds ?? [] });

/** Todo lo que la app necesita guardar o leer. Hay dos versiones: Supabase (real) y demo (en el navegador). */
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
  /** Asistencia: guarda varios registros de una vez. */
  saveLogs(l: LogInput[]): Promise<void>;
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
  /** Lado jugador, sin cuenta: lo que ve con su link. null si el link no existe. */
  playerPortal(token: string): Promise<Portal | null>;
  playerSaveLog(token: string, l: LogInput): Promise<void>;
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
}

function readDemo(): DemoData {
  try {
    const d = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null");
    if (d && Array.isArray(d.exercises))
      return {
        groups: [],
        notices: [],
        gymExercises: [],
        ...d,
        logs: (d.logs ?? []).map(fillLog),
        profile: d.profile ? fillProfile(d.profile) : null,
        sessions: (d.sessions ?? []).map(fillSession),
        players: (d.players ?? []).map(fillPlayer),
      };
  } catch {}
  return { user: null, profile: null, exercises: [], sessions: [], groups: [], players: [], logs: [], notices: [], gymExercises: [] };
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "es");
function writeDemo(d: DemoData) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(d));
}

const demoStore: Store = {
  mode: "demo",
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
    return [...readDemo().groups].sort(byName);
  },
  async saveGroup(g) {
    const d = readDemo();
    const now = nowIso();
    const prev = g.id ? d.groups.find((x) => x.id === g.id) : undefined;
    const plan = d.profile?.plan ?? "free";
    const cap = PLANS[plan].groups;
    if (!prev && cap !== null && d.groups.length >= cap) throw new Error(groupLimitMessage(plan));
    const saved: Group = { name: g.name, category: g.category, color: g.color, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", createdAt: prev?.createdAt ?? now, updatedAt: now };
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
  async playerPortal(token) {
    const d = readDemo();
    const player = d.players.find((p) => p.accessToken === token);
    if (!player) return null;
    const sessions = d.sessions.filter((s) => s.playerIds.includes(player.id) || s.groupIds.some((g) => player.groupIds.includes(g)));
    const exIds = new Set(sessions.flatMap((s) => s.items.map((i) => i.exerciseId)));
    const gymIds = new Set(sessions.flatMap((s) => s.gym.map((i) => i.exerciseId)));
    const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
    return {
      player: { ...player, notes: "" },
      coachName: d.profile?.fullName ?? "Tu entrenador",
      club: d.profile?.club ?? "",
      groups: d.groups.filter((g) => player.groupIds.includes(g.id)).map(({ id, name, color }) => ({ id, name, color })),
      sessions,
      logs: d.logs.filter((l) => l.playerId === player.id),
      exercises: d.exercises.filter((e) => exIds.has(e.id)),
      gymExercises: d.gymExercises.filter((e) => gymIds.has(e.id)),
      notices: d.notices.filter((n) => n.createdAt > monthAgo && (!n.groupIds.length || n.groupIds.some((g) => player.groupIds.includes(g)))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  },
  async playerSaveLog(token, l) {
    const d = readDemo();
    const player = d.players.find((p) => p.accessToken === token);
    if (!player) throw new Error("Link inválido. Pedile uno nuevo a tu entrenador.");
    demoPutLog(d, { ...l, playerId: player.id }, "player");
    d.players = d.players.map((p) => (p.id === player.id ? { ...p, lastSeenAt: nowIso() } : p));
    writeDemo(d);
  },
};

/** Un registro por jugador y entrenamiento. */
function demoPutLog(d: DemoData, l: LogInput, source: WorkoutLog["source"]) {
  const now = nowIso();
  const prev = d.logs.find((x) => (l.id ? x.id === l.id : x.sessionId === l.sessionId && x.playerId === l.playerId));
  const saved: WorkoutLog = { ...l, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", source, createdAt: prev?.createdAt ?? now, updatedAt: now };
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
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toGroup = (r: Row): Group => ({ id: r.id, ownerId: r.owner_id, name: r.name, category: r.category ?? "", color: r.color ?? "#2F6FDB", createdAt: r.created_at, updatedAt: r.updated_at });

const toPlayer = (r: Row): Player => ({
  id: r.id,
  ownerId: r.owner_id,
  name: r.name,
  position: r.position ?? "",
  notes: r.notes ?? "",
  groupIds: r.group_ids ?? [],
  accessToken: r.access_token ?? "",
  lastSeenAt: r.last_seen_at ?? null,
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
});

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

async function requireUserId() {
  const { data } = await getSupabase().auth.getUser();
  if (!data.user) throw new Error("No hay sesión iniciada.");
  return data.user.id;
}

const supabaseStore: Store = {
  mode: "supabase",
  async getUser() {
    const { data } = await getSupabase().auth.getSession();
    const u = data.session?.user;
    return u ? { id: u.id, email: u.email ?? null } : null;
  },
  async signOut() {
    await getSupabase().auth.signOut();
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
        .upsert({ id, full_name: p.fullName, club: p.club, role: p.role, bio: p.bio, categories: p.categories, avatar_url: p.avatarUrl })
        .select()
        .single(),
    );
    return toProfile(r);
  },
  async listMyExercises() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("exercises").select("*").eq("owner_id", id).order("updated_at", { ascending: false }));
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
    const r = check(await getSupabase().from("sessions").select("*").eq("owner_id", id).order("updated_at", { ascending: false }));
    return (r ?? []).map(toSession);
  },
  async getSession(id) {
    const r = check(await getSupabase().from("sessions").select("*").eq("id", id).maybeSingle());
    return r ? toSession(r) : null;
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
    };
    const r = check(await getSupabase().from("sessions").upsert(row).select().single());
    return toSession(r);
  },
  async deleteSession(id) {
    check(await getSupabase().from("sessions").delete().eq("id", id));
  },
  async listGroups() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("groups").select("*").eq("owner_id", id).order("name"));
    return (r ?? []).map(toGroup);
  },
  async saveGroup(g) {
    const owner = await requireUserId();
    const r = check(await getSupabase().from("groups").upsert({ ...(g.id ? { id: g.id } : {}), owner_id: owner, name: g.name, category: g.category, color: g.color }).select().single());
    return toGroup(r);
  },
  async deleteGroup(id) {
    // Las referencias en jugadores y sesiones las limpia un trigger de la base.
    check(await getSupabase().from("groups").delete().eq("id", id));
  },
  async listPlayers() {
    const id = await requireUserId();
    const r = check(await getSupabase().from("players").select("*").eq("owner_id", id).order("name"));
    return (r ?? []).map(toPlayer);
  },
  async savePlayer(p) {
    const owner = await requireUserId();
    const r = check(
      await getSupabase()
        .from("players")
        .upsert({ ...(p.id ? { id: p.id } : {}), owner_id: owner, name: p.name, position: p.position, notes: p.notes, group_ids: p.groupIds })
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
    const r = check(await getSupabase().from("workout_logs").select("*").eq("owner_id", id).order("date", { ascending: false }));
    return (r ?? []).map(toLog);
  },
  async saveLog(l) {
    // El dueño (entrenador) lo completa la base a partir del jugador.
    const r = check(await getSupabase().from("workout_logs").upsert(logRow(l), { onConflict: "session_id,player_id" }).select().single());
    return toLog(r);
  },
  async saveLogs(list) {
    if (!list.length) return;
    check(await getSupabase().from("workout_logs").upsert(list.map(logRow), { onConflict: "session_id,player_id" }));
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
    return (check(await getSupabase().from("notices").select("*").eq("owner_id", id).order("created_at", { ascending: false }).limit(50)) ?? []).map(toNotice);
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
    const list = (check(await getSupabase().from("gym_exercises").select("*").eq("owner_id", id).order("updated_at", { ascending: false })) ?? []).map(toGym);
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
  async playerPortal(token) {
    const r = check(await getSupabase().rpc("player_portal", { p_token: token })) as Row | null;
    if (!r) return null;
    const player: Player = { ...toPlayer({ ...r.player, notes: "", access_token: token }) };
    return {
      player,
      coachName: r.coach?.full_name || "Tu entrenador",
      club: r.coach?.club ?? "",
      groups: r.groups ?? [],
      // La base ya manda solo lo asignado a este jugador.
      sessions: (r.sessions ?? []).map((x: Row) => ({ ...toSession(x), playerIds: [player.id] })),
      logs: (r.logs ?? []).map(toLog),
      exercises: (r.exercises ?? []).map(toExercise),
      gymExercises: (r.gym_exercises ?? []).map(toGym),
      notices: (r.notices ?? []).map(toNotice),
    };
  },
  async playerSaveLog(token, l) {
    check(
      await getSupabase().rpc("player_save_log", {
        p_token: token,
        p_session: l.sessionId,
        p_done: l.done,
        p_rpe: l.rpe,
        p_minutes: l.minutes,
        p_notes: l.notes,
        p_loads: l.loads,
        p_date: l.date,
      }),
    );
  },
};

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
