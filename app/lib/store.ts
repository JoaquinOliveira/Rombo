import { BASE_EXERCISES } from "./base-exercises";
import { getSupabase, supabaseConfigured } from "./supabase";
import type { AppUser, Exercise, Profile, TrainingSession } from "./types";
import { nowIso, uid } from "./util";

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt">;
export type ExerciseInput = Omit<Exercise, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };
export type SessionInput = Omit<TrainingSession, "id" | "ownerId" | "createdAt" | "updatedAt"> & { id?: string };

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
}

function readDemo(): DemoData {
  try {
    const d = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null");
    if (d && Array.isArray(d.exercises)) return d;
  } catch {}
  return { user: null, profile: null, exercises: [], sessions: [] };
}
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
    d.profile = { ...p, id: d.user.id, createdAt: d.profile?.createdAt ?? now, updatedAt: now };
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
    const saved: TrainingSession = { ...s, id: prev?.id ?? uid(), ownerId: d.user?.id ?? "", createdAt: prev?.createdAt ?? now, updatedAt: now };
    d.sessions = [saved, ...d.sessions.filter((x) => x.id !== saved.id)];
    writeDemo(d);
    return saved;
  },
  async deleteSession(id) {
    const d = readDemo();
    d.sessions = d.sessions.filter((x) => x.id !== id);
    writeDemo(d);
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
  createdAt: r.created_at,
  updatedAt: r.updated_at,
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
    };
    const r = check(await getSupabase().from("sessions").upsert(row).select().single());
    return toSession(r);
  },
  async deleteSession(id) {
    check(await getSupabase().from("sessions").delete().eq("id", id));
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
