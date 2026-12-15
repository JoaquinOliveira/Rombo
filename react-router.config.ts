import type { Config } from "@react-router/dev/config";

// Rombo corre como app de una sola página (SPA): se puede publicar en cualquier
// hosting estático y los datos viven en Supabase (o en el navegador en modo demo).
export default {
  ssr: false,
} satisfies Config;
