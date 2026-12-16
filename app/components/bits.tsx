import { PHASES } from "~/lib/catalog";
import type { Phase, Profile } from "~/lib/types";
import { initials } from "~/lib/util";

export function PhaseTag({ phase }: { phase: Phase }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-soft">
      <span className="size-2.5 rounded-full" style={{ background: PHASES[phase].color }} />
      {PHASES[phase].name}
    </span>
  );
}

export function Avatar({ profile, size = "size-12" }: { profile: Pick<Profile, "fullName" | "avatarUrl">; size?: string }) {
  if (profile.avatarUrl) return <img src={profile.avatarUrl} alt="" className={`${size} flex-none rounded-full object-cover`} />;
  return (
    <span className={`${size} grid flex-none place-items-center rounded-full bg-orange font-display font-bold text-[var(--color-on-accent,var(--color-ink))]`} aria-hidden="true">
      {initials(profile.fullName)}
    </span>
  );
}

export function PageHeader({ eyebrow, title, children, fab = false }: { eyebrow?: string; title: string; children?: React.ReactNode; /** En el celular las acciones van en el "+" flotante. */ fab?: boolean }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-4xl font-bold leading-none md:text-5xl">{title}</h1>
      </div>
      {children && <div className={`actions w-full sm:w-auto ${fab ? "max-md:hidden" : ""}`}>{children}</div>}
    </header>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-sand p-8 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      {children && <div className="mt-2 text-soft">{children}</div>}
    </div>
  );
}
