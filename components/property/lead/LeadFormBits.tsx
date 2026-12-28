"use client";

// Piezas de formulario compartidas: estilos de campo, error accesible,
// casilla de consentimiento (nunca premarcada) y honeypot anti-bots.

import Link from "next/link";
import type { LeadCopy } from "./leadShared";

export const INPUT_CLS =
  "h-[46px] w-full rounded-xl border bg-white px-4 text-[14px] text-[var(--nakma-dark)] outline-none transition focus:border-[var(--nakma-olive)] focus-visible:ring-2 focus-visible:ring-[var(--nakma-olive)]/35";

export const LABEL_CLS =
  "nakma-body mb-1.5 block text-[11px] uppercase tracking-[0.18em] text-[var(--nakma-dark)]/60";

export function borderCls(hasError: boolean): string {
  return hasError ? "border-[#b0453a]" : "border-[var(--nakma-dark)]/12";
}

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} role="alert" className="nakma-body mt-1 text-[12px] text-[#b0453a]">
      {msg}
    </p>
  );
}

/** Honeypot: invisible para humanos; los bots lo llenan y el API lo descarta. */
export function HoneypotField({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
      <label htmlFor={`${idPrefix}-website`}>Website</label>
      <input
        id={`${idPrefix}-website`}
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Consentimiento Ley 8968: casilla NO premarcada + link a /privacy. */
export function ConsentField({
  idPrefix,
  copy,
  checked,
  onChange,
  error,
}: {
  idPrefix: string;
  copy: LeadCopy;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
}) {
  const errId = `${idPrefix}-consent-error`;
  return (
    <div>
      <div className="flex items-start gap-2.5">
        <input
          id={`${idPrefix}-consent`}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--nakma-dark)]/30 accent-[var(--nakma-olive)]"
        />
        <label
          htmlFor={`${idPrefix}-consent`}
          className="nakma-body cursor-pointer text-[12px] leading-relaxed text-[var(--nakma-dark)]/65"
        >
          {copy.consent}{" "}
          <Link
            href="/privacy"
            target="_blank"
            className="text-[var(--nakma-olive)] underline underline-offset-2 hover:text-[var(--nakma-dark)]"
          >
            {copy.privacy}
          </Link>
          .
        </label>
      </div>
      <FieldError id={errId} msg={error} />
    </div>
  );
}
