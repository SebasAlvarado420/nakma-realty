"use client";

// Panel de conversión de la ficha: tarjeta sticky en escritorio (lg+) y barra
// inferior fija en móvil. Tres acciones: Enviar consulta (primaria), WhatsApp
// y Agendar visita. El lead debe lograrse en máximo 2 clics.

import Image from "next/image";
import { CalendarDays, Send } from "lucide-react";
import type { Property } from "@/types/property";
import { localizedRole, type TeamMember } from "@/data/team";
import { useLang } from "@/lib/i18n";
import { useSiteSettings } from "@/lib/site-settings-context";
import { track, trackLead } from "@/lib/track";
import WhatsAppIcon from "@/components/ui/WhatsAppIcon";
import {
  digitsOnly,
  FALLBACK_WA,
  leadCopy,
  leadLang,
  localTitle,
  priceText,
  waListingHref,
} from "./leadShared";

const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL;

export default function LeadPanel({
  property,
  agent,
  variant,
  onInquiry,
  onSchedule,
}: {
  property: Property;
  /** Solo se muestra cuando la propiedad tiene agente asignado. */
  agent: TeamMember | null;
  variant: "sidebar" | "bottombar";
  onInquiry: () => void;
  onSchedule: () => void;
}) {
  const { lang } = useLang();
  const { settings } = useSiteSettings();
  const L = leadLang(lang);
  const c = leadCopy(lang);

  const waNumber =
    digitsOnly(settings.whatsappNumber) || digitsOnly(FALLBACK_WA) || FALLBACK_WA;
  const waHref = waListingHref(waNumber, property, L);
  const price = priceText(property, L);

  function onWaClick() {
    // trackLead registra el clic Y crea el lead ligero (push al equipo).
    trackLead({
      prop_code: property.code,
      prop_title: property.title,
      prop_slug: property.slug,
      lang,
      origin: "lead-panel",
    });
  }

  function handleSchedule() {
    if (BOOKING_URL) {
      // Agenda externa: abrimos en pestaña nueva con la propiedad como nota.
      track({
        type: "cta_click",
        prop_code: property.code,
        prop_title: property.title,
        lang,
        meta: { cta: "booking", origin: "lead-panel" },
      });
      const sep = BOOKING_URL.includes("?") ? "&" : "?";
      const note = encodeURIComponent(
        `${property.code} — ${localTitle(property, L)}`
      );
      window.open(`${BOOKING_URL}${sep}notes=${note}`, "_blank", "noopener,noreferrer");
      return;
    }
    onSchedule();
  }

  if (variant === "bottombar") {
    return (
      <>
        {/* El botón flotante global de WhatsApp (bottom-6 right-6) chocaría con
            la barra; en la ficha, en móvil, lo ocultamos — la barra ya trae su
            propio botón de WhatsApp. En escritorio el flotante sigue visible. */}
        <style>{`@media (max-width: 1023.98px){a[aria-label="Chat with us on WhatsApp"]{display:none !important}}`}</style>

        <div className="fixed inset-x-0 bottom-0 z-[9500] border-t border-[var(--nakma-dark)]/10 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(22,49,38,0.10)] backdrop-blur-md lg:hidden">
          <div className="nakma-body flex items-baseline justify-between gap-3 px-4 pt-2 text-[11px] text-[var(--nakma-dark)]/55">
            <span className="nakma-display truncate text-[15px] font-semibold text-[var(--nakma-dark)]">
              {price}
            </span>
            <span className="shrink-0">{c.priceNote}</span>
          </div>
          <div className="flex items-stretch gap-2 px-3 pb-3 pt-2">
            <button
              type="button"
              onClick={onInquiry}
              className="nakma-body inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--nakma-olive)] px-3 text-[12px] uppercase tracking-[0.14em] text-white transition hover:opacity-90"
            >
              <Send className="h-4 w-4" /> {c.sendInquiry}
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              onClick={onWaClick}
              aria-label={`WhatsApp — ${property.code}`}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1FA855] text-white shadow-sm transition hover:bg-[#1c994d]"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            <button
              type="button"
              onClick={handleSchedule}
              aria-label={c.scheduleLong}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--nakma-dark)]/18 bg-white text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
            >
              <CalendarDays className="h-5 w-5" />
            </button>
          </div>
        </div>
      </>
    );
  }

  // ── Sidebar (lg+) ──────────────────────────────────────────────
  return (
    <div className="rounded-[18px] border border-[var(--nakma-dark)]/8 bg-[#f7f2e8] p-6 shadow-[0_14px_40px_rgba(22,49,38,0.08)]">
      <p className="nakma-display text-[26px] leading-tight text-[var(--nakma-dark)]">
        {price}
      </p>
      <p className="nakma-body mt-1 text-[12px] text-[var(--nakma-dark)]/55">
        {c.priceNote}
      </p>

      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onInquiry}
          className="nakma-body inline-flex h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--nakma-olive)] text-[12px] uppercase tracking-[0.18em] text-white transition hover:opacity-90"
        >
          <Send className="h-4 w-4" /> {c.sendInquiry}
        </button>
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          onClick={onWaClick}
          className="nakma-body inline-flex h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[#1FA855] text-[13px] font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#1c994d]"
        >
          <WhatsAppIcon className="h-[18px] w-[18px]" /> {c.whatsapp}
        </a>
        <button
          type="button"
          onClick={handleSchedule}
          className="nakma-body inline-flex h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--nakma-dark)]/18 bg-white text-[12px] uppercase tracking-[0.16em] text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
        >
          <CalendarDays className="h-4 w-4" /> {c.scheduleLong}
        </button>
      </div>

      <p className="nakma-body mt-4 text-center text-[12px] text-[var(--nakma-dark)]/50">
        {c.replyFast}
      </p>

      {agent && (
        <div className="mt-5 flex items-center gap-3 border-t border-[var(--nakma-dark)]/10 pt-5">
          <Image
            src={agent.image}
            alt={agent.name}
            width={44}
            height={44}
            className="h-11 w-11 rounded-full object-cover object-top ring-1 ring-[var(--nakma-dark)]/10"
          />
          <div className="min-w-0">
            <p className="nakma-body text-[10px] uppercase tracking-[0.22em] text-[var(--nakma-olive)]">
              {c.yourAdvisor}
            </p>
            <p className="nakma-display truncate text-[15px] leading-snug text-[var(--nakma-dark)]">
              {agent.name}
            </p>
            <p className="nakma-body truncate text-[11px] text-[var(--nakma-dark)]/55">
              {localizedRole(agent, lang)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
