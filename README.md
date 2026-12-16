# Rombo

App para entrenadores de fútbol, de cancha y de gimnasio:

- Biblioteca de ejercicios de cancha (con pizarra para crear los propios) y de gimnasio (con editor para los propios).
- Sesiones de cancha, gimnasio o las dos, con vista semanal, asignadas a grupos o jugadores sueltos.
- **Link personal para cada jugador** (`/p/…`): sin cuenta ni descarga, ve su plan, los avisos, su historial y su progreso (solo lectura).
- **Asistencia**: el entrenador confirma quién vino, cuánto costó y cuánto levantó cada uno. Es el único que registra.
- **Partidos**: rival, condición y resultado; convocados con minutos, esfuerzo y goles.
- **Lesionados**: estado por jugador (disponible, lesionado, vuelta progresiva). No cuenta como falta ni dispara alertas.
- **Tests físicos** (salto, sprints, 5-0-5, Yo-Yo, 1RM) con evolución por jugador.
- Exportar a Excel (CSV) y PDF. Funciona **sin señal**: abre con lo último cargado y la asistencia se sube al volver la conexión.
- **Horarios fijos por grupo**: el inicio muestra qué sesión toca hoy y cuáles faltan armar en la semana.
- **Club o lugar de entrenamiento**: varios entrenadores comparten jugadores, sesiones, asistencias y tests. Cada uno ve lo suyo por defecto y, con "Club", lo de los demás (para cubrir una sesión). Se invita con un link `/club/CÓDIGO`.
- Avisos a los grupos, estadísticas de cumplimiento y carga. Por ahora es gratis (hasta 5 equipos y 150 jugadores por cuenta).

## Tecnología

- **TypeScript + React** con [React Router](https://reactrouter.com) (modo framework, como app de una sola página).
- **Tailwind CSS** para los estilos. La identidad de Rombo (colores y tipografías) está en `app/app.css`.
- **Supabase** para cuentas, base de datos y seguridad. Sin Supabase configurado, la app funciona en **modo demo** y guarda todo en el navegador.

## Empezar

```bash
npm install
npm run dev        # http://localhost:5173
```

Para usar cuentas reales:

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. Corré la migración de `supabase/migrations/` (con la CLI de Supabase o pegándola en el editor SQL).
3. Copiá `.env.example` como `.env` y completá la URL y la clave pública del proyecto.
4. En Supabase → Authentication → URL Configuration, agregá `http://localhost:5173/bienvenida` (y la URL de producción) a las direcciones de redirección. Para entrar con Google, activá el proveedor en Authentication → Providers.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila la app en `build/client` (se publica como sitio estático) |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm run e2e` | Prueba de punta a punta en modo demo (con `npm run dev` corriendo; necesita Playwright) |

## Estructura

```
app/
  components/   Pizarra (Pitch, PitchEditor), formularios y piezas de interfaz
  lib/          Tipos, catálogo, biblioteca base y acceso a datos (store.ts)
  routes/       Pantallas (portal.tsx es el link del jugador)
supabase/migrations/  Esquema de la base de datos con seguridad por filas
supabase/setup.sql    Todas las migraciones juntas, para un proyecto nuevo
scripts/e2e-demo.cjs  Prueba de punta a punta
.github/workflows/    CI (tipos y build) y un ping cada 3 días para que Supabase no se pause
```


## Base de datos (Supabase)

La app ya está conectada al proyecto `rombo` (São Paulo). Los datos de conexión están en `.env.production`; son públicos, la seguridad la dan las reglas de la base.

- Las migraciones están en `supabase/migrations/`. `supabase/setup.sql` las junta todas para crear la base desde cero.
- Ingreso: por **mail** (link mágico) ya funciona.
- **Google**: falta crear la credencial. En Google Cloud Console → APIs y servicios → Credenciales → ID de cliente OAuth (aplicación web), con la URL de redirección `https://ofbtcwxnqungpboqvkja.supabase.co/auth/v1/callback`. Después, en Supabase → Authentication → Sign In / Providers → Google, pegar el Client ID y el Secret, y poner `VITE_GOOGLE_LOGIN=1` en `.env.production`.
- Cuando la app esté publicada, cargar su dirección en Supabase → Authentication → URL Configuration (Site URL y Redirect URLs), para que el link del mail lleve ahí.
