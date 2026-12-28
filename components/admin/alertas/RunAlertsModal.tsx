"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Send, X } from "lucide-react";

/**
 * Modal de "Ejecutar envío ahora" (solo owner/admin).
 *
 * El CRON_SECRET nunca viaja al cliente: se le pide a la persona al momento
 * y se usa una sola vez como header Authorization contra GET /api/cron/alerts
 * (el mismo endpoint que corre el cron diario de Vercel).
 */
export default function RunAlertsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const close = () => {
    if (busy) return;
    // No retener la llave en memoria más de lo necesario.
    setSecret("");
    setResult(null);
    setSummary(null);
    setError(null);
    onClose();
  };

  const run = async () => {
    const key = secret.trim();
    if (!key || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setSummary(null);
    try {
      const r = await fetch("/api/cron/alerts", {
        headers: { Authorization: `Bearer ${key}` },
      });
      const text = await r.text();
      let pretty = text;
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(text);
        pretty = JSON.stringify(parsed, null, 2);
      } catch {
        // respuesta no-JSON: se muestra tal cual
      }
      if (r.status === 401) {
        setError("La llave no es válida (401). Verificá el CRON_SECRET de Vercel.");
        return;
      }
      if (!r.ok) {
        setError(`El servidor respondió con error ${r.status}.`);
        setResult(pretty);
        return;
      }
      if (
        parsed &&
        typeof parsed === "object" &&
        "emails_sent" in parsed &&
        typeof (parsed as { emails_sent: unknown }).emails_sent === "number"
      ) {
        const n = (parsed as { emails_sent: number }).emails_sent;
        setSummary(
          n === 0
            ? "No había propiedades nuevas que calzaran: no se envió ningún correo."
            : `Se ${n === 1 ? "envió 1 correo" : `enviaron ${n} correos`}.`
        );
      }
      setResult(pretty);
    } catch {
      setError("No se pudo contactar el servidor. Revisá la conexión e intentá de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ejecutar envío de alertas"
      onClick={close}
    >
      <div
        className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="nakma-display text-2xl text-[#163126]">
            Ejecutar envío ahora
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-[#9ba0a4] transition hover:bg-[#f7f2e8] hover:text-[#163126]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-3 flex gap-2.5 rounded-xl bg-[#fbeee0] p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b4762a]" />
          <p className="text-[13px] leading-relaxed text-[#8b6d3b]">
            Esto manda <strong>correos reales</strong> a todos los suscriptores
            activos que tengan propiedades nuevas que calcen con su búsqueda.
            Normalmente corre solo, una vez al día.
          </p>
        </div>

        <label className="mt-4 block">
          <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5d7268]">
            CRON_SECRET
          </span>
          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Pegá aquí la llave del cron"
            autoComplete="off"
            className="mt-1.5 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[13px] text-[#163126] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
          />
          <span className="mt-1 block text-[11.5px] text-[#9ba0a4]">
            La llave no se guarda: se usa solo para esta llamada. Está en las
            variables de entorno de Vercel.
          </span>
        </label>

        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">
            {error}
          </p>
        )}
        {summary && (
          <p className="mt-3 rounded-xl bg-[#e7f3ec] px-3 py-2 text-[13px] font-medium text-[#1f8a52]">
            {summary}
          </p>
        )}
        {result && (
          <pre className="mt-3 max-h-48 overflow-auto rounded-xl bg-[#132a20] p-3 text-[11.5px] leading-relaxed text-[#d7e5da]">
            {result}
          </pre>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="rounded-xl border border-[#e6ddc9] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#5d7268] transition hover:bg-[#f7f2e8] disabled:opacity-50"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => void run()}
            disabled={busy || secret.trim().length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4 text-[#d7b56d]" />
            )}
            {busy ? "Enviando…" : "Sí, enviar ahora"}
          </button>
        </div>
      </div>
    </div>
  );
}
