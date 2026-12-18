"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, Share, Check } from "lucide-react";
import { isIos, isStandalone } from "@/lib/push";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Tarjeta "Instalar como app": usa el prompt nativo de Chrome/Edge/Android
 * cuando está disponible; en iPhone muestra los 2 pasos de Safari.
 */
export default function InstallAppCard() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[#e6ddc9] bg-white p-5">
        <Check className="h-5 w-5 text-[#2e7d4f]" />
        <p className="nakma-body text-[13.5px] text-[#163126]">
          El panel está instalado como app en este dispositivo.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5">
      <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b]">
        App del panel
      </p>
      <h3 className="nakma-display mt-1.5 text-xl text-[#163126]">
        Instalar NAKMA Panel en el celular
      </h3>
      <p className="nakma-body mt-1.5 text-[13px] leading-relaxed text-[#5d7268]">
        El panel se instala como una app (con ícono propio y notificaciones) —
        sin App Store ni Play Store.
      </p>

      {deferred ? (
        <button
          type="button"
          onClick={async () => {
            await deferred.prompt();
            const choice = await deferred.userChoice;
            if (choice.outcome === "accepted") setInstalled(true);
            setDeferred(null);
          }}
          className="mt-4 flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:opacity-90"
        >
          <Download className="h-4 w-4" /> Instalar app
        </button>
      ) : isIos() ? (
        <ol className="nakma-body mt-4 space-y-2 text-[13px] text-[#163126]">
          <li className="flex items-center gap-2.5">
            <Share className="h-4 w-4 shrink-0 text-[#8b6d3b]" />
            1. En Safari, tocá el botón <strong>Compartir</strong>.
          </li>
          <li className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 shrink-0 text-[#8b6d3b]" />
            2. Elegí <strong>“Agregar a pantalla de inicio”</strong>.
          </li>
        </ol>
      ) : (
        <p className="nakma-body mt-4 text-[13px] text-[#163126]">
          En Chrome (Android/PC): menú <strong>⋮</strong> →{" "}
          <strong>“Instalar app”</strong> (o “Agregar a pantalla principal”).
        </p>
      )}
    </div>
  );
}
