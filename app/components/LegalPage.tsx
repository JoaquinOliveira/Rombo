import { Link } from "react-router";
import { Wordmark } from "./Logo";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <Link viewTransition to="/">
        <Wordmark />
      </Link>
      <h1 className="mt-10 text-4xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-soft">Última actualización: {updated}</p>
      <div className="mt-8 flex flex-col gap-4 leading-relaxed [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </div>
  );
}
