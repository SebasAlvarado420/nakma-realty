"use client";

// Fase 5 — bloque de confianza "Compra segura en Costa Rica".
// Reutilizable: se usa en la ficha de propiedad (con prop_code) y en las
// páginas de zona (sin código). El CTA abre WhatsApp y registra el lead
// con origin "trust-block".
import { ShieldCheck, Landmark, Scale } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { trackLead } from "@/lib/track";
import WhatsAppIcon from "@/components/ui/WhatsAppIcon";

const WA_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "50686060252";

const COPY = {
  en: {
    eyebrow: "Peace of Mind",
    title: "Buy safely in Costa Rica",
    points: [
      {
        icon: ShieldCheck,
        text: "Titled & verified at the National Registry",
      },
      {
        icon: Landmark,
        text: "Funds protected in escrow",
      },
      {
        icon: Scale,
        text: "Independent attorney & full due diligence",
      },
    ],
    cta: "Talk to an advisor",
    waText: (code?: string) =>
      `Hello NAKMA Realty, I'd like to talk to an advisor about buying safely in Costa Rica.${
        code ? ` I'm looking at property ${code}.` : ""
      }`,
  },
  es: {
    eyebrow: "Tranquilidad Total",
    title: "Compra segura en Costa Rica",
    points: [
      {
        icon: ShieldCheck,
        text: "Titulada y verificada en el Registro Nacional",
      },
      {
        icon: Landmark,
        text: "Fondos protegidos en escrow",
      },
      {
        icon: Scale,
        text: "Abogado independiente y due diligence completa",
      },
    ],
    cta: "Hablar con un asesor",
    waText: (code?: string) =>
      `Hola NAKMA Realty, me gustaría hablar con un asesor sobre comprar de forma segura en Costa Rica.${
        code ? ` Estoy viendo la propiedad ${code}.` : ""
      }`,
  },
} as const;

export default function TrustBlock({
  propCode,
  propTitle,
  propSlug,
  className,
}: {
  /** Código NK cuando el bloque vive dentro de una ficha de propiedad. */
  propCode?: string;
  propTitle?: string;
  propSlug?: string;
  className?: string;
}) {
  const { lang } = useLang();
  const c = COPY[lang] ?? COPY.en;

  const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
    c.waText(propCode)
  )}`;

  return (
    <div
      className={`rounded-[24px] border border-[var(--nakma-dark)]/8 bg-[var(--nakma-cream,#f7f2e8)] p-8 sm:p-10 ${className ?? ""}`}
    >
      <p className="nakma-body text-[10px] uppercase tracking-[0.4em] text-[var(--nakma-olive)]">
        {c.eyebrow}
      </p>
      <h3 className="nakma-display mt-2 text-[24px] leading-tight text-[var(--nakma-dark)] md:text-[28px]">
        {c.title}
      </h3>

      <ul className="mt-7 grid gap-6 sm:grid-cols-3">
        {c.points.map((p) => (
          <li key={p.text} className="flex items-start gap-3 sm:flex-col sm:gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-[var(--nakma-dark)]/8">
              <p.icon className="h-5 w-5 text-[var(--nakma-olive)]" />
            </span>
            <p className="nakma-body text-[13.5px] leading-snug text-[var(--nakma-dark)]/75">
              {p.text}
            </p>
          </li>
        ))}
      </ul>

      <a
        href={waUrl}
        target="_blank"
        rel="noreferrer"
        onClick={() =>
          trackLead({
            prop_code: propCode ?? null,
            prop_title: propTitle ?? null,
            prop_slug: propSlug ?? null,
            lang,
            origin: "trust-block",
          })
        }
        className="nakma-body mt-8 inline-flex h-[46px] items-center gap-2.5 rounded-md bg-[var(--nakma-dark)] px-7 text-[12px] uppercase tracking-[0.18em] text-white transition hover:opacity-90"
      >
        <WhatsAppIcon className="h-4 w-4" />
        {c.cta}
      </a>
    </div>
  );
}
