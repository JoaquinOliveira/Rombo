import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("entrar", "routes/login.tsx"),
  route("bienvenida", "routes/onboarding.tsx"),
  route("unirme/:code", "routes/join.tsx"),
  route("jugador", "routes/athlete.tsx"),
  layout("routes/app-layout.tsx", [
    route("app", "routes/dashboard.tsx"),
    route("app/ejercicios", "routes/exercises.tsx"),
    route("app/ejercicios/nuevo", "routes/exercise-edit.tsx", { id: "exercise-new" }),
    route("app/ejercicios/:id", "routes/exercise-detail.tsx"),
    route("app/ejercicios/:id/editar", "routes/exercise-edit.tsx", { id: "exercise-edit" }),
    route("app/sesiones", "routes/sessions.tsx"),
    route("app/sesiones/nueva", "routes/session-edit.tsx", { id: "session-new" }),
    route("app/sesiones/:id", "routes/session-edit.tsx", { id: "session-edit" }),
    route("app/gimnasio", "routes/gym.tsx"),
    route("app/gimnasio/:id", "routes/gym-detail.tsx"),
    route("app/grupos", "routes/teams.tsx"),
    route("app/grupos/:id", "routes/group-detail.tsx"),
    route("app/jugadores/:id", "routes/player-detail.tsx"),
    route("app/jugadores/:id/vista", "routes/player-view.tsx"),
    route("app/estadisticas", "routes/stats.tsx"),
    route("app/plan", "routes/plans.tsx"),
    route("app/perfil", "routes/profile.tsx"),
  ]),
] satisfies RouteConfig;
