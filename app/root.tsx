import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import { useEffect } from "react";
import type { Route } from "./+types/root";
import "./app.css";
import { Logo } from "./components/Logo";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500..700&display=swap",
  },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "manifest", href: "/manifest.webmanifest" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#121a2b" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Rombo" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="description" content="Planificá cancha y gimnasio, mandale a cada jugador su plan con un link y seguí quién cumple." />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Rombo" />
        <meta property="og:title" content="Rombo · para entrenadores de fútbol" />
        <meta property="og:description" content="Cancha y gimnasio, un link para cada jugador, asistencia y estadísticas." />
        <meta property="og:image" content="https://rombo-app.vercel.app/og.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function meta() {
  return [
    { title: "Rombo · Entrenamientos de fútbol" },
    {
      name: "description",
      content:
        "Planificá entrenamientos de cancha y gimnasio, creá tus propios ejercicios y mandalos al grupo.",
    },
  ];
}

export default function App() {
  // Guarda la app en el teléfono para que abra sin señal (en la cancha).
  useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return <Outlet />;
}

export function HydrateFallback() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper">
      <Logo className="size-12 animate-pulse" />
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Algo salió mal";
  let details = "Ocurrió un error inesperado.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "No encontramos esta página" : "Error";
    details = error.status === 404 ? "El link puede estar mal o la página ya no existe." : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="mx-auto max-w-2xl p-6 pt-16">
      <Logo className="mb-6 size-10" />
      <h1 className="text-4xl font-bold">{message}</h1>
      <p className="mt-2 text-soft">{details}</p>
      <a href="/" className="btn-primary mt-6">Volver al inicio</a>
      {stack && (
        <pre className="mt-6 w-full overflow-x-auto rounded-xl bg-white p-4 text-xs">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
