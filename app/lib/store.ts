import { BASE_EXERCISES } from "./base-exercises";
import { getSupabase, supabaseConfigured } from "./supabase";
import { PLANS } from "./plans";
import type { AppUser, Exercise, Group, PlanKey, Player, Profile, TrainingSession, WorkoutLog } from "./types";
import { inviteCode, nowIso, uid } from "./util";

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt" | "plan">;
export type ExerciseInput = Omit<Exercise, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type SessionInput = Omit<TrainingSession, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type GroupInput = Pick<Group, "name" | "category" | "color"> & { id?: string };
export type PlayerInput = Pick<Player, "name" | "position" | "notes" | "groupIds"> & { id?: string };
export type LogInput = Omit<WorkoutLog, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };

/** Lo que ve un jugador vinculado: su ficha en cada entrenador, lo que tiene asignado y lo que registró. */
export interface AthleteLink {
  player: Player;
  coachName: string;
  sessions: TrainingSession[];
  logs: WorkoutLog[];
}

const fillProfile = (p: Profile): Profile => ({ ...p, plan: p.plan ?? "free" });
const fillPlayer = (p: Player): Player => ({ ...p, inviteCode: p.inviteCode || inviteCode(), linkedUserId: p.linkedUserId ?? null });

/** Error cuando el plan del entrenador no admite más jugadores vinculados. */
export const limitMessage = (plan: PlanKey) => `Llegaste al tope de ${PLANS[plan].linked} jugadores vinculados del plan ${PLANS[plan].name}. Pasate a un plan más grande para sumar más.`;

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
  /** Corta la vinculación: el jugador deja de ver el plan (sus registros quedan). */
  unlinkPlayer(id: string): Promise<void>;
  /** Cambia el código de vinculación (por si el anterior circuló de más). */
  renewInviteCode(id: string): Promise<Player>;
  /** Solo demo: simula que el jugador se vinculó con su código. */
  simulateLink(id: string): Promise<void>;
  /** Solo demo: cambia de plan sin pagar, para probar. */
  setPlan(plan: PlanKey): Promise<void>;
  /** Lado jugador: se une al entrenador con el código. Devuelve el id de su ficha. */
  joinWithCode(code: string): Promise<string>;
  /** Lado jugador: todo lo que le asignaron sus entrenadores. */
  athleteHome(): Promise<AthleteLink[]>;
  /** Lado jugador: guarda un registro propio. */
  saveMyLog(l: LogInput): Promise<WorkoutLog>;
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
}

function readDemo(): DemoData {
  try {
    const d = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null");
    if (d && Array.isArray(d.exercises))
      return {
        groups: [],
        logs: [],
        ...d,
        profile: d.profile ? fillProfile(d.profile) : null,
        sessions: (d.sessions ?? []).map(fillSession),
        players: (d.players ?? []).map(fillPlayer),
      };
  } catch {}
  return { user: null, profile: null, exercises: [], sessions: [], groups: [], players: [], logs: [] };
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
    d.profile = { ...p, plan: d.profile?.plan ?? "free", id: d.user.id, createdAt: d.profile?.createdAt ?? now, updatedAt: now };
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
    writeDemo(d);
  },
  async listPlayers() {
    return [...readDemo().players].sort(byName);
  },
  async savePlayer(p) {
    const d = readDemo();
    const now = nowIso();
    const prev = p.id ? d.players.find((x) => x.id === p.id) : undefined;
    const saved: Player = {
      name: p.name,
      position: p.position,
      notes: p.notes,
      groupIds: p.groupIds,
      inviteCode: prev?.inviteCode ?? inviteCode(),
      linkedUserId: prev?.linkedUserId ?? null,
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
    const now = nowIso();
    // Un registro por jugador y entrenamiento.
    const prev = d.logs.find((x) => (l.id ? x.id === l.id : x.sessionId === l.sessionId && x.playerId === l.playerId));
    const saved: WorkoutLog = { ...l, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", createdAt: prev?.createdAt ?? now, updatedAt: now };
    d.logs = [saved, ...d.logs.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async unlinkPlayer(id) {
    const d = readDemo();
    d.players = d.players.map((p) => (p.id === id ? { ...p, linkedUserId: null } : p));
    writeDemo(d);
  },
  async renewInviteCode(id) {
    const d = readDemo();
    d.players = d.players.map((p) => (p.id === id ? { ...p, inviteCode: inviteCode() } : p));
    writeDemo(d);
    return d.players.find((p) => p.id === id)!;
  },
  async simulateLink(id) {
    const d = readDemo();
    const plan = d.profile?.plan ?? "free";
    const limit = PLANS[plan].linked;
    const linked = d.players.filter((p) => p.linkedUserId && p.id !== id).length;
    if (limit !== null && linked >= limit) throw new Error(limitMessage(plan));
    d.players = d.players.map((p) => (p.id === id ? { ...p, linkedUserId: "demo-jugador-" + p.id } : p));
    writeDemo(d);
  },
  async setPlan(plan) {
    const d = readDemo();
    if (d.profile) d.profile = { ...d.profile, plan };
    writeDemo(d);
  },
  async joinWithCode() {
    throw new Error("En modo demo no hay cuentas de jugador. Usá “Ver como el jugador” desde su ficha.");
  },
  async athleteHome() {
    return [];
  },
  async saveMyLog(l) {
    return this.saveLog(l);
  },
};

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
  inviteCode: r.invite_code ?? "",
  linkedUserId: r.linked_user_id ?? null,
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
  async unlinkPlayer(id) {
    check(await getSupabase().from("players").update({ linked_user_id: null }).eq("id", id));
  },
  async renewInviteCode(id) {
    const r = check(await getSupabase().rpc("renew_invite_code", { p_player: id }));
    return toPlayer(r);
  },
  async simulateLink() {
    throw new Error("Con cuenta real, el jugador se vincula con su código.");
  },
  async setPlan() {
    throw new Error("El plan se cambia al pagar la suscripción.");
  },
  async joinWithCode(code) {
    return check(await getSupabase().rpc("join_coach", { p_code: code.trim().toUpperCase() })) as string;
  },
  async athleteHome() {
    const me = await requireUserId();
    const players = (check(await getSupabase().from("players").select("*").eq("linked_user_id", me)) ?? []).map(toPlayer);
    if (!players.length) return [];
    const owners = [...new Set(players.map((p) => p.ownerId))];
    const [sessions, logs, coaches] = await Promise.all([
      getSupabase().from("sessions").select("*").in("owner_id", owners).order("date", { ascending: false }),
      getSupabase().from("workout_logs").select("*").in("player_id", players.map((p) => p.id)),
      getSupabase().from("profiles").select("id, full_name").in("id", owners),
    ]);
    const allSessions = (check(sessions) ?? []).map(toSession);
    const allLogs = (check(logs) ?? []).map(toLog);
    const names = new Map((check(coaches) ?? []).map((c: Row) => [c.id, c.full_name as string]));
    return players.map((player) => ({
      player,
      coachName: names.get(player.ownerId) ?? "Tu entrenador",
      // La base ya filtra: solo llegan los entrenamientos asignados a él o a sus grupos.
      sessions: allSessions.filter((s) => s.ownerId === player.ownerId && (s.playerIds.includes(player.id) || s.groupIds.some((g) => player.groupIds.includes(g)))),
      logs: allLogs.filter((l) => l.playerId === player.id),
    }));
  },
  async saveMyLog(l) {
    return this.saveLog(l);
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
