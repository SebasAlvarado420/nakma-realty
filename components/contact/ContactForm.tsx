"use client";

import { useId, useState } from "react";
import { useLang } from "@/lib/i18n";
import {
  isValidEmail,
  submitLead,
  type LeadPurpose,
  type LeadTimeline,
} from "@/components/forms/lead-submit";
import { ConsentCheckbox, HoneypotField } from "@/components/forms/LeadFormFields";

const INTERESTS = ["Home", "Condo", "Land", "Commercial"];

const inputClass =
  "h-[52px] w-full rounded-2xl border border-[rgba(22,17,13,0.12)] bg-white/80 px-4 text-[var(--nakma-dark)] outline-none placeholder:text-[rgba(22,17,13,0.35)] focus:border-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nakma-olive)] nakma-body text-[14px]";

const labelClass =
  "nakma-body block mb-2 text-[10px] uppercase tracking-[0.32em] text-[var(--nakma-dark)]/60";

// Textos NUEVOS del formulario (los existentes siguen saliendo de lib/i18n).
const COPY = {
  en: {
    timeline: "Timeline (optional)",
    timelinePlaceholder: "When are you planning to buy?",
    timelineOpts: {
      "0-3m": "Within 3 months",
      "3-6m": "3 – 6 months",
      "6-12m": "6 – 12 months",
      exploring: "Just exploring",
    },
    purpose: "Purpose (optional)",
    purposePlaceholder: "What is the property for?",
    purposeOpts: {
      live: "To live in",
      invest: "To invest",
      residency: "Residency",
      vacation: "Vacation home",
    },
    errConsent: "Please accept the privacy policy to send your inquiry.",
    errGeneric:
      "Something went wrong and your message was not sent. Please try again in a moment.",
    errRate:
      "Too many requests from this connection. Please wait a few minutes and try again.",
    sending: "Sending…",
    successBody: "We reply in minutes during business hours.",
  },
  es: {
    timeline: "Plazo (opcional)",
    timelinePlaceholder: "¿Cuándo planea comprar?",
    timelineOpts: {
      "0-3m": "En los próximos 3 meses",
      "3-6m": "3 – 6 meses",
      "6-12m": "6 – 12 meses",
      exploring: "Solo explorando",
    },
    purpose: "Propósito (opcional)",
    purposePlaceholder: "¿Para qué es la propiedad?",
    purposeOpts: {
      live: "Para vivir",
      invest: "Para invertir",
      residency: "Residencia",
      vacation: "Casa de vacaciones",
    },
    errConsent: "Acepte la política de privacidad para enviar su consulta.",
    errGeneric:
      "Algo salió mal y su mensaje no se envió. Intente de nuevo en un momento.",
    errRate:
      "Demasiados envíos desde esta conexión. Espere unos minutos e intente de nuevo.",
    sending: "Enviando…",
    successBody: "Respondemos en minutos en horario hábil.",
  },
} as const;

const TIMELINES: LeadTimeline[] = ["0-3m", "3-6m", "6-12m", "exploring"];
const PURPOSES: LeadPurpose[] = ["live", "invest", "residency", "vacation"];

type FormState = {
  name: string;
  email: string;
  phone: string;
  interest: string;
  budget: string;
  timeline: "" | LeadTimeline;
  purpose: "" | LeadPurpose;
  message: string;
  consent: boolean;
  website: string; // honeypot
};

const EMPTY: FormState = {
  name: "",
  email: "",
  phone: "",
  interest: "",
  budget: "",
  timeline: "",
  purpose: "",
  message: "",
  consent: false,
  website: "",
};

export default function ContactForm() {
  const { t, lang } = useLang();
  const copy = COPY[lang === "es" ? "es" : "en"];
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const uid = useId();

  const BUDGETS = [
    t("form.budgetUnder"),
    "$250,000 – $500,000",
    "$500,000 – $1,000,000",
    "$1,000,000 – $2,500,000",
    "$2,500,000+",
    t("form.budgetFlexible"),
  ];

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;

    if (form.name.trim().length < 2) return setError(t("form.errName"));
    if (!isValidEmail(form.email)) return setError(t("form.errEmail"));
    if (!form.consent) return setError(copy.errConsent);

    setSending(true);
    const result = await submitLead(
      {
        lead_type: "contact",
        source: "contact",
        name: form.name,
        email: form.email,
        language: lang,
        phone: form.phone || undefined,
        message: form.message || undefined,
        budget_range: form.budget || undefined,
        timeline: form.timeline || undefined,
        purpose: form.purpose || undefined,
        payload: form.interest ? { property_type: form.interest } : undefined,
      },
      form.website
    );
    setSending(false);

    if (result.ok) {
      setSent(true);
    } else {
      setError(result.rateLimited ? copy.errRate : copy.errGeneric);
    }
  }

  if (sent) {
    return (
      <div
        role="status"
        className="flex min-h-[420px] flex-col items-center justify-center rounded-[32px] bg-white/65 p-10 text-center shadow-[0_20px_60px_rgba(22,17,13,0.09)]"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--nakma-olive)]/15">
          <svg
            className="h-8 w-8 text-[var(--nakma-olive)]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <h2 className="nakma-display mt-6 text-[24px] font-semibold text-[var(--nakma-dark)]">
          {t("form.thankyou")}, {form.name.trim().split(" ")[0]}.
        </h2>
        <p className="nakma-body mt-3 max-w-sm text-[14px] leading-relaxed text-[var(--nakma-dark)]/60">
          {copy.successBody}
        </p>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY);
            setSent(false);
          }}
          className="nakma-body mt-8 inline-flex h-[48px] items-center rounded-full border border-[var(--nakma-dark)]/22 px-7 text-[11px] uppercase tracking-[0.26em] text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)] hover:text-white"
        >
          {t("form.sendAnother")}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-[32px] bg-white/65 p-8 shadow-[0_20px_60px_rgba(22,17,13,0.09)] lg:p-12"
    >
      <h2 className="nakma-display text-[22px] font-semibold text-[var(--nakma-dark)]">
        {t("form.title")}
      </h2>
      <p className="nakma-body mt-2 text-[13px] text-[var(--nakma-dark)]/55">
        {t("form.subtitle")}
      </p>

      <HoneypotField value={form.website} onChange={(v) => update("website", v)} />

      <div className="mt-8 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-name`} className={labelClass}>
              {t("form.name")}
            </label>
            <input
              id={`${uid}-name`}
              type="text"
              autoComplete="name"
              required
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder={t("form.namePlaceholder")}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${uid}-email`} className={labelClass}>
              {t("form.email")}
            </label>
            <input
              id={`${uid}-email`}
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder={t("form.emailPlaceholder")}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${uid}-phone`} className={labelClass}>
            {t("form.phone")}
          </label>
          <input
            id={`${uid}-phone`}
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="+1 (000) 000-0000"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor={`${uid}-interest`} className={labelClass}>
            {t("form.interest")}
          </label>
          <select
            id={`${uid}-interest`}
            value={form.interest}
            onChange={(e) => update("interest", e.target.value)}
            className={inputClass}
          >
            <option value="">{t("form.interestPlaceholder")}</option>
            {INTERESTS.map((i) => (
              <option key={i} value={i}>{t(`type.${i.toLowerCase()}`)}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${uid}-budget`} className={labelClass}>
            {t("form.budget")}
          </label>
          <select
            id={`${uid}-budget`}
            value={form.budget}
            onChange={(e) => update("budget", e.target.value)}
            className={inputClass}
          >
            <option value="">{t("form.budgetPlaceholder")}</option>
            {BUDGETS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-timeline`} className={labelClass}>
              {copy.timeline}
            </label>
            <select
              id={`${uid}-timeline`}
              value={form.timeline}
              onChange={(e) => update("timeline", e.target.value as FormState["timeline"])}
              className={inputClass}
            >
              <option value="">{copy.timelinePlaceholder}</option>
              {TIMELINES.map((v) => (
                <option key={v} value={v}>{copy.timelineOpts[v]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-purpose`} className={labelClass}>
              {copy.purpose}
            </label>
            <select
              id={`${uid}-purpose`}
              value={form.purpose}
              onChange={(e) => update("purpose", e.target.value as FormState["purpose"])}
              className={inputClass}
            >
              <option value="">{copy.purposePlaceholder}</option>
              {PURPOSES.map((v) => (
                <option key={v} value={v}>{copy.purposeOpts[v]}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={`${uid}-message`} className={labelClass}>
            {t("form.message")}
          </label>
          <textarea
            id={`${uid}-message`}
            rows={5}
            value={form.message}
            onChange={(e) => update("message", e.target.value)}
            placeholder={t("form.messagePlaceholder")}
            className="w-full resize-none rounded-2xl border border-[rgba(22,17,13,0.12)] bg-white/80 px-4 py-4 text-[var(--nakma-dark)] outline-none placeholder:text-[rgba(22,17,13,0.35)] focus:border-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nakma-olive)] nakma-body text-[14px]"
          />
        </div>

        <ConsentCheckbox
          lang={lang}
          checked={form.consent}
          onChange={(v) => update("consent", v)}
          invalid={!!error && !form.consent}
        />

        <p aria-live="polite" className="nakma-body min-h-[1em] text-[13px] text-red-600/90">
          {error}
        </p>

        <button
          type="submit"
          disabled={sending}
          className="nakma-body w-full rounded-2xl bg-[var(--nakma-dark)] py-4 text-[12px] uppercase tracking-[0.28em] text-white shadow-[0_8px_30px_rgba(22,17,13,0.18)] transition hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nakma-olive)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? copy.sending : t("form.send")}
        </button>
      </div>
    </form>
  );
}
