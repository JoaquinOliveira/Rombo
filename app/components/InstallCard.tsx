import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: PromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as PromptEvent;
  });
}

const HIDE = "rombo.install.hide";

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function ios() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * "Tenelo como app": en Android abre el cartel de instalar del navegador; en
 * iPhone explica los dos toques de Safari. Si ya está instalada no aparece.
 * compact: la versión que va en el inicio, solo en el celular y que se puede cerrar.
 */
export function InstallCard({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<"hidden" | "android" | "ios">("hidden");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (standalone()) return;
    if (compact && localStorage.getItem(HIDE)) return;
    const pick = () => setState(deferred ? "android" : ios() ? "ios" : "hidden");
    pick();
    const on = () => setState("android");
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, [compact]);

  if (state === "hidden" || done) return null;

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    if (outcome === "accepted") setDone(true);
  };
  const close = () => {
    localStorage.setItem(HIDE, "1");
    setDone(true);
  };

  return (
    <section className={compact ? "card flex items-center gap-4 p-4 md:hidden" : "card flex flex-col gap-3 p-6"} id="instalar">
      <img src="/icon-192.png" alt="" className={compact ? "size-12 flex-none rounded-xl ring-1 ring-sand" : "size-14 rounded-2xl ring-1 ring-sand"} />
      <div className="min-w-0 flex-1">
        <h2 className={compact ? "font-bold" : "text-2xl font-bold"}>Tené Rombo como app</h2>
        {state === "android" ? (
          <p className="text-sm text-soft">Queda con su ícono en el celular, abre a pantalla completa y funciona sin señal.</p>
        ) : (
          <p className="text-sm text-soft">
            En Safari tocá <b>Compartir</b> <span aria-hidden="true">(el cuadrado con la flecha)</span> y después <b>Agregar a inicio</b>.
          </p>
        )}
        {!compact && state === "android" && (
          <button type="button" className="btn-primary mt-3" onClick={install}>
            Instalar
          </button>
        )}
      </div>
      {compact && (
        <div className="flex flex-none flex-col items-end gap-1">
          {state === "android" && (
            <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={install}>
              Instalar
            </button>
          )}
          <button type="button" className="text-xs text-mute hover:text-ink" onClick={close} aria-label="No mostrar más">
            Ahora no
          </button>
        </div>
      )}
    </section>
  );
}
