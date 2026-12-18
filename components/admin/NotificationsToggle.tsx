"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import {
  enablePush,
  disablePush,
  getPushStatus,
  isIos,
  isStandalone,
  type PushStatus,
} from "@/lib/push";

/**
 * Botón para activar/desactivar las notificaciones push en ESTE dispositivo.
 * `compact` = versión para la barra lateral; sin compact = tarjeta completa.
 */
export default function NotificationsToggle({
  userId,
  compact = false,
}: {
  userId: string;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<PushStatus | "loading">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushStatus().then(setStatus);
  }, []);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      if (status === "enabled") {
        setStatus(await disablePush());
      } else {
        setStatus(await enablePush(userId));
      }
    } finally {
      setBusy(false);
    }
  }

  // iPhone sin instalar: el push de iOS solo funciona con la app instalada.
  const iosNeedsInstall =
    status === "unsupported" && isIos() && !isStandalone();

  if (compact) {
    if (status === "loading") return null;
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={busy || status === "unsupported" || status === "denied"}
        title={
          status === "enabled"
            ? "Notificaciones activas en este dispositivo"
            : iosNeedsInstall
              ? "En iPhone: primero instalá el panel como app (Compartir → Agregar a inicio)"
              : status === "denied"
                ? "Notificaciones bloqueadas en el navegador"
                : "Activar notificaciones en este dispositivo"
        }
        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition ${
          status === "enabled"
            ? "text-[#d7b56d] hover:bg-white/6"
            : "text-white/55 hover:bg-white/6 hover:text-white"
        } disabled:cursor-not-allowed disabled:opacity-40`}
      >
        {status === "enabled" ? (
          <BellRing className="h-[18px] w-[18px]" />
        ) : (
          <Bell className="h-[18px] w-[18px]" />
        )}
        {status === "enabled" ? "Notificaciones ✓" : "Activar notificaciones"}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b]">
            Notificaciones
          </p>
          <h3 className="nakma-display mt-1.5 text-xl text-[#163126]">
            Alertas en este dispositivo
          </h3>
          <p className="nakma-body mt-1.5 text-[13px] leading-relaxed text-[#5d7268]">
            {status === "enabled"
              ? "Este dispositivo recibe alertas de nuevos leads de WhatsApp y tareas asignadas."
              : iosNeedsInstall
                ? "En iPhone, primero instalá el panel como app (Compartir → Agregar a pantalla de inicio) y activá las notificaciones desde la app."
                : status === "denied"
                  ? "Las notificaciones están bloqueadas para este sitio. Habilitalas en la configuración del navegador y volvé a intentar."
                  : status === "unsupported"
                    ? "Este navegador no soporta notificaciones push."
                    : "Recibí una alerta al instante cuando un cliente escriba por WhatsApp o te asignen una tarea."}
          </p>
        </div>
        {status === "enabled" ? (
          <BellRing className="h-6 w-6 shrink-0 text-[#8b6d3b]" />
        ) : (
          <BellOff className="h-6 w-6 shrink-0 text-[#b9c4bd]" />
        )}
      </div>
      {(status === "disabled" || status === "enabled") && (
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={`mt-4 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition disabled:opacity-50 ${
            status === "enabled"
              ? "border border-[#dfe5e0] text-[#5d7268] hover:bg-[#f7f2e8]"
              : "bg-[#163126] text-white hover:opacity-90"
          }`}
        >
          {busy
            ? "Un momento…"
            : status === "enabled"
              ? "Desactivar en este dispositivo"
              : "Activar notificaciones"}
        </button>
      )}
    </div>
  );
}
