import { redirect } from "react-router";
import type { Route } from "./+types/club-invite";
import { PENDING_CLUB } from "~/components/ClubCard";

// Link de invitación a un club: guarda el código y lleva al perfil (pasando por el ingreso si hace falta).
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  try {
    localStorage.setItem(PENDING_CLUB, params.code.toUpperCase().slice(0, 12));
  } catch {}
  return redirect("/app/perfil#club");
}

export default function ClubInvite() {
  return null;
}
