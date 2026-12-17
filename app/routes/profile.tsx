import { Link, useNavigate, useRevalidator } from "react-router";
import { useAppData } from "./app-layout";
import { Avatar, PageHeader } from "~/components/bits";
import { ClubCard } from "~/components/ClubCard";
import { ProfileForm } from "~/components/ProfileForm";
import { forgetGym, getStore } from "~/lib/store";

export default function ProfilePage() {
  const { profile, user, mode, club } = useAppData();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <PageHeader eyebrow="Perfil" title="Mi perfil" />
        <div className="card flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Avatar profile={profile} size="size-20 text-3xl" />
            <div>
              <p className="font-display text-2xl font-bold leading-tight">{profile.fullName}</p>
              <p className="text-soft">{[profile.role, profile.club].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {profile.categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {profile.categories.map((c) => (
                <span key={c} className="rounded-full bg-sand px-3 py-1 font-mono text-xs font-bold">
                  {c}
                </span>
              ))}
            </div>
          )}
          {profile.bio && <p>{profile.bio}</p>}
          <p className="border-t border-sand pt-4 text-sm text-soft">{mode === "demo" ? "Modo demo: los datos quedan en este navegador." : `Cuenta: ${user.email ?? ""}`}</p>
          <button
            className="btn-ghost self-start"
            onClick={async () => {
              await getStore().signOut();
              forgetGym();
              navigate("/");
            }}
          >
            Cerrar sesión
          </button>
        </div>
        <p className="mt-4 flex gap-4 text-xs text-mute md:hidden">
          <Link viewTransition to="/app/avisos" className="font-semibold text-soft">
            Avisos
          </Link>
          <Link viewTransition to="/terminos">Términos</Link>
          <Link viewTransition to="/privacidad">Privacidad</Link>
        </p>
      </div>
      <div className="flex flex-col gap-8">
      <ClubCard club={club} me={user.id} mode={mode} suggested={profile.club} />
      <div className="card p-6">
        <h2 className="mb-4 text-2xl font-bold">Editar datos</h2>
        <ProfileForm
          key={profile.updatedAt}
          initial={{ fullName: profile.fullName, club: profile.club, role: profile.role, bio: profile.bio, categories: profile.categories, avatarUrl: profile.avatarUrl, area: profile.area }}
          showArea={!club}
          submitLabel="Guardar cambios"
          onSubmit={async (p) => {
            await getStore().saveProfile(p);
            revalidator.revalidate();
          }}
        />
      </div>
      </div>
    </div>
  );
}
