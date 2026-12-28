"use client";

// Modal "Mensaje sugerido": genera el texto de primer contacto desde
// message_templates (key 'first_contact', es/en) con respaldo hardcodeado.

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ModalShell } from "./ActionModals";
import {
  FALLBACK_FIRST_CONTACT,
  fmtUSD,
  num,
  renderTemplate,
  zoneLabel,
  type ProspectProperty,
} from "./types";

type Lang = "es" | "en";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Respaldo para navegadores sin Clipboard API (o sin permiso).
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export default function MessageModal({
  prospect,
  onClose,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
}) {
  const [lang, setLang] = useState<Lang>("es");
  const [texts, setTexts] = useState<Record<Lang, string> | null>(null);
  const [copied, setCopied] = useState(false);
  const [medianMissing, setMedianMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      // 1) Plantillas desde la base (con respaldo si la tabla no responde).
      const bodies: Record<Lang, string> = { ...FALLBACK_FIRST_CONTACT };
      if (supabase) {
        try {
          const { data } = await supabase
            .from("message_templates")
            .select("lang, body")
            .eq("key", "first_contact")
            .in("lang", ["es", "en"]);
          for (const row of data ?? []) {
            const l = row.lang as Lang;
            if ((l === "es" || l === "en") && typeof row.body === "string" && row.body) {
              bodies[l] = row.body;
            }
          }
        } catch {
          /* respaldo hardcodeado */
        }
      }

      // 2) Mediana por m²: de la fila, o de market_stats como respaldo.
      let median = num(prospect.zone_median_price_per_m2);
      if (median === null && supabase && prospect.zone) {
        try {
          let q = supabase
            .from("market_stats")
            .select("median_price_per_m2")
            .eq("zone", prospect.zone)
            .order("month", { ascending: false })
            .limit(1);
          if (prospect.property_type) {
            q = q.eq("property_type", prospect.property_type);
          }
          const { data } = await q.maybeSingle();
          median = num(
            (data as { median_price_per_m2: number | string | null } | null)
              ?.median_price_per_m2 ?? null
          );
        } catch {
          /* sin dato */
        }
      }
      if (median === null) median = num(prospect.price_per_m2);

      const vars = {
        titulo: prospect.title ?? "su propiedad",
        zona: zoneLabel(prospect.zone),
        mediana_m2: median !== null ? fmtUSD(median) : "$N/D",
        nombre_opt: prospect.advertiser_name ? ` ${prospect.advertiser_name}` : "",
      };

      if (!alive) return;
      setMedianMissing(median === null);
      setTexts({
        es: renderTemplate(bodies.es, vars),
        en: renderTemplate(bodies.en, vars),
      });
    })();
    return () => {
      alive = false;
    };
  }, [prospect]);

  async function handleCopy() {
    if (!texts) return;
    const ok = await copyText(texts[lang]);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const tabCls = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-[12px] font-semibold transition ${
      active
        ? "border-[#163126] bg-[#163126] text-white"
        : "border-[#e6ddc9] bg-white text-[#5d7268] hover:border-[#163126]/40"
    }`;

  return (
    <ModalShell
      title="Mensaje de primer contacto"
      prospect={prospect}
      saving={false}
      onClose={onClose}
      wide
    >
      <div className="mt-5 space-y-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setLang("es")} className={tabCls(lang === "es")}>
            Español
          </button>
          <button type="button" onClick={() => setLang("en")} className={tabCls(lang === "en")}>
            English
          </button>
        </div>

        {texts === null ? (
          <p className="rounded-xl bg-[#f7f2e8] px-4 py-8 text-center text-[13px] text-[#5d7268]">
            Generando mensaje…
          </p>
        ) : (
          <textarea
            value={texts[lang]}
            onChange={(e) =>
              setTexts((prev) => (prev ? { ...prev, [lang]: e.target.value } : prev))
            }
            rows={8}
            aria-label="Mensaje sugerido"
            className="w-full resize-y rounded-xl border border-[#e6ddc9] bg-[#f7f2e8]/50 px-3.5 py-3 text-[14px] leading-relaxed text-[#132a20] outline-none transition focus:border-[#8b6d3b]"
          />
        )}

        {medianMissing && texts !== null && (
          <p className="rounded-xl bg-[#f6e7e2] px-3.5 py-2.5 text-[12px] text-[#9c3d2e]">
            No hay mediana de precio por m² para esta zona todavía: revisá el
            dato &ldquo;$N/D&rdquo; antes de enviar el mensaje.
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#e6ddc9] px-4 py-2.5 text-[13px] font-semibold text-[#5d7268] transition hover:bg-[#f7f2e8]"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={texts === null}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" /> Copiado
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copiar
              </>
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
