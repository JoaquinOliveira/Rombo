import { useState } from "react";
import { useRevalidator, useSearchParams } from "react-router";
import type { Route } from "./+types/notices";
import { Empty, PageHeader } from "~/components/bits";
import { getStore } from "~/lib/store";
import { cx, formatDate } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [notices, groups] = await Promise.all([store.listNotices(), store.listGroups()]);
  return { notices, groups };
}

const QUICK = ["Se suspende la práctica de hoy por lluvia.", "Mañana entrenamos en otro horario: ", "Traer ropa de gimnasio y botella de agua.", "Partido el sábado: "];

/** Avisos a los grupos: aparecen en el link de cada jugador y se mandan por WhatsApp. */
export default function Notices({ loaderData }: Route.ComponentProps) {
  const { notices, groups } = loaderData;
  const [sp] = useSearchParams();
  const { revalidate } = useRevalidator();
  const [body, setBody] = useState("");
  const [to, setTo] = useState<string[]>(() => (sp.get("grupo") ? [sp.get("grupo")!] : []));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const gName = new Map(groups.map((g) => [g.id, g]));
  const toggle = (id: string) => setTo(to.includes(id) ? to.filter((x) => x !== id) : [...to, id]);
  const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <PageHeader eyebrow="Comunicación" title="Avisos" />
      <form
        className="card flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const text = body.trim();
          if (!text) return setMsg("Escribí el aviso.");
          setBusy(true);
          setMsg(null);
          try {
            await getStore().saveNotice({ body: text, groupIds: to });
            setSent(text);
            setBody("");
            await revalidate();
          } catch (err) {
            setMsg(err instanceof Error ? err.message : "No se pudo publicar.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          <span className="label">Aviso</span>
          <textarea className="field min-h-24" id="notice-body" maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ej.: El jueves entrenamos 19 h en la cancha 2." />
        </label>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button key={q} type="button" className="chip" onClick={() => setBody(q)}>
              {q.replace(/: $/, "…")}
            </button>
          ))}
        </div>
        {groups.length > 0 && (
          <div>
            <p className="label">Para</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Destinatarios">
              <button type="button" className="chip" aria-pressed={!to.length} onClick={() => setTo([])}>
                Todos
              </button>
              {groups.map((g) => (
                <button key={g.id} type="button" className="chip" aria-pressed={to.includes(g.id)} onClick={() => toggle(g.id)}>
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {msg && (
          <p className="text-sm font-medium text-rival" role="alert">
            {msg}
          </p>
        )}
        <button className="btn-accent self-start" disabled={busy}>
          {busy ? "Publicando…" : "Publicar aviso"}
        </button>
        {sent && (
          <p className="flex flex-wrap items-center gap-3 rounded-xl bg-pitch/10 p-3 text-sm" role="status">
            Publicado: ya aparece en el link de cada jugador.
            <a className="btn-primary" href={whatsapp(sent)} target="_blank" rel="noreferrer">
              Mandarlo también por WhatsApp
            </a>
          </p>
        )}
      </form>

      <section>
        <h2 className="mb-3 text-2xl font-bold">Publicados</h2>
        {notices.length ? (
          <ul className="flex flex-col gap-3">
            {notices.map((n) => {
              const old = Date.now() - new Date(n.createdAt).getTime() > 30 * 864e5;
              return (
                <li key={n.id} className={cx("card flex flex-wrap items-start justify-between gap-3 p-4", old && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="mt-1 text-sm text-soft">
                      {formatDate(n.createdAt.slice(0, 10))} · {n.groupIds.length ? n.groupIds.map((g) => gName.get(g)?.name ?? "Grupo").join(", ") : "Todos"}
                      {old && " · ya no se muestra (más de 30 días)"}
                    </p>
                  </div>
                  <div className="flex gap-3 text-sm">
                    <a className="font-semibold text-rust" href={whatsapp(n.body)} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                    <button
                      className="font-semibold text-soft hover:text-rival"
                      onClick={async () => {
                        if (!window.confirm?.("¿Borrar el aviso?")) return;
                        await getStore().deleteNotice(n.id);
                        await revalidate();
                      }}
                    >
                      Borrar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="Sin avisos todavía">Lo que publiques aparece arriba de todo en el link de tus jugadores durante 30 días.</Empty>
        )}
      </section>
    </div>
  );
}
