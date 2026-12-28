"use client";

// Campos compartidos por todos los formularios de leads:
//  - HoneypotField: campo "website" invisible (sr-only, fuera del tab order).
//  - ConsentCheckbox: casilla de consentimiento (Ley 8968) NUNCA premarcada,
//    con enlace a /privacy. Textos locales EN/ES (patrón de PrivacyClient).

import { useId } from "react";
import Link from "next/link";

export function HoneypotField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="sr-only" aria-hidden="true">
      <label htmlFor={id}>Website</label>
      <input
        id={id}
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

const CONSENT_COPY = {
  en: {
    before: "I agree that NAKMA Realty may process my data to respond to my inquiry, as described in the ",
    link: "Privacy Policy",
    after: ".",
  },
  es: {
    before: "Acepto que NAKMA Realty trate mis datos para responder a mi consulta, según la ",
    link: "Política de Privacidad",
    after: ".",
  },
} as const;

export function ConsentCheckbox({
  lang,
  checked,
  onChange,
  invalid,
}: {
  lang: "en" | "es";
  checked: boolean;
  onChange: (v: boolean) => void;
  invalid?: boolean;
}) {
  const id = useId();
  const copy = CONSENT_COPY[lang === "es" ? "es" : "en"];
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={invalid || undefined}
        required
        className="mt-[3px] h-[18px] w-[18px] shrink-0 cursor-pointer rounded border border-[rgba(22,17,13,0.3)] accent-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nakma-olive)]"
      />
      <label
        htmlFor={id}
        className="nakma-body cursor-pointer text-left text-[12px] leading-relaxed text-[var(--nakma-dark)]/65"
      >
        {copy.before}
        <Link
          href="/privacy"
          target="_blank"
          className="underline underline-offset-2 hover:text-[var(--nakma-olive)]"
        >
          {copy.link}
        </Link>
        {copy.after} <span aria-hidden="true">*</span>
      </label>
    </div>
  );
}
