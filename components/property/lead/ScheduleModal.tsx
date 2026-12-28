"use client";

// Agendar visita (fallback cuando no hay NEXT_PUBLIC_BOOKING_URL):
// mini-formulario con fecha preferida, franja horaria, datos de contacto y
// consentimiento. Envía a POST /api/leads con lead_type 'schedule' y la zona
// horaria del visitante en payload.

import { useId, useState } from "react";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import type { Property } from "@/types/property";
import { useLang } from "@/lib/i18n";
import { useSiteSettings } from "@/lib/site-settings-context";
import { mkScheduleRequest } from "@/lib/analytics";
import { attributionFields, getMetaCookies } from "@/lib/attribution";
import { getVisitorId, trackLead } from "@/lib/track";
import { CONSENT_TEXT_VERSION } from "@/lib/consent";
import WhatsAppIcon from "@/components/ui/WhatsAppIcon";
import LeadModalShell from "./LeadModalShell";
import {
  digitsOnly,
  FALLBACK_WA,
  isValidEmail,
  leadCopy,
  leadLang,
  localTitle,
  priceText,
  waListingHref,
} from "./leadShared";
import {
  borderCls,
  ConsentField,
  FieldError,
  HoneypotField,
  INPUT_CLS,
  LABEL_CLS,
} from "./LeadFormBits";

type Errors = { name?: string; email?: string; date?: string; consent?: string };

function todayISO(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function visitorTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
  } catch {
    return "unknown";
  }
}

export default function ScheduleModal({
  property,
  onClose,
}: {
  property: Property;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const { settings } = useSiteSettings();
  const L = leadLang(lang);
  const c = leadCopy(lang);
  const uid = useId();

  const [date, setDate] = useState("");
  const [time, setTime] = useState<"morning" | "afternoon">("morning");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState(""); // honeypot
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const waNumber =
    digitsOnly(settings.whatsappNumber) || digitsOnly(FALLBACK_WA) || FALLBACK_WA;
  const waHref = waListingHref(waNumber, property, L);

  function validate(): Errors {
    const e: Errors = {};
    if (!date) e.date = c.errDate;
    if (name.trim().length < 2) e.name = c.errName;
    if (!isValidEmail(email)) e.email = c.errEmail;
    if (!consent) e.consent = c.errConsent;
    return e;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setApiError(null);
    setSending(true);
    const event_id = mkScheduleRequest({ property_id: property.code });
    const timeLabel = time === "morning" ? c.morning : c.afternoon;
    const body: Record<string, unknown> = {
      lead_type: "schedule",
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      whatsapp: phone.trim() || undefined,
      message:
        L === "es"
          ? `Quisiera visitar ${localTitle(property, L)} el ${date} (${timeLabel}).`
          : `I'd like to visit ${localTitle(property, L)} on ${date} (${timeLabel}).`,
      property_code: property.code,
      property_title: property.title,
      property_slug: property.slug,
      language: L,
      source: "schedule",
      ...attributionFields(),
      event_id,
      visitor_id: getVisitorId(),
      ...getMetaCookies(),
      consent: true,
      consent_text_version: CONSENT_TEXT_VERSION,
      payload: {
        preferred_date: date,
        preferred_time: time,
        timezone: visitorTimezone(),
      },
      website: hp,
    };
    try {
      const r = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        setSent(true);
      } else {
        setApiError(r.status === 429 ? c.errRate : c.errGeneric);
      }
    } catch {
      setApiError(c.errGeneric);
    } finally {
      setSending(false);
    }
  }

  const titleId = `${uid}-schedule-title`;

  if (sent) {
    return (
      <LeadModalShell labelledBy={titleId} onClose={onClose}>
        <div className="flex flex-col items-center p-8 text-center sm:p-10">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--nakma-olive)]/12">
            <CheckCircle2 className="h-9 w-9 text-[var(--nakma-olive)]" />
          </span>
          <h2 id={titleId} className="nakma-display mt-5 text-[26px] text-[var(--nakma-dark)]">
            {c.scheduleThanksTitle}
          </h2>
          <p className="nakma-body mt-2 text-[14px] leading-relaxed text-[var(--nakma-dark)]/65">
            {c.scheduleThanksBody}
          </p>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            onClick={() =>
              trackLead({
                prop_code: property.code,
                prop_title: property.title,
                prop_slug: property.slug,
                lang,
                origin: "schedule-success",
              })
            }
            className="nakma-body mt-6 inline-flex h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#1FA855] text-[13px] font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#1c994d]"
          >
            <WhatsAppIcon className="h-[18px] w-[18px]" /> {c.thanksWa}
          </a>
          <button
            type="button"
            onClick={onClose}
            className="nakma-body mt-3 text-[12px] uppercase tracking-[0.18em] text-[var(--nakma-dark)]/45 transition hover:text-[var(--nakma-dark)]"
          >
            {c.close}
          </button>
        </div>
      </LeadModalShell>
    );
  }

  return (
    <LeadModalShell labelledBy={titleId} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col p-7 sm:p-8">
        <p className="nakma-body text-[10px] uppercase tracking-[0.32em] text-[var(--nakma-olive)]">
          {c.scheduleEyebrow}
        </p>
        <h2 id={titleId} className="nakma-display mt-2 text-[24px] leading-tight text-[var(--nakma-dark)]">
          {c.scheduleTitle}{" "}
          <span className="text-[var(--nakma-earth)]">{property.code}</span>
        </h2>
        <p className="nakma-body mt-1.5 text-[13px] text-[var(--nakma-dark)]/55">
          {localTitle(property, L)} · {priceText(property, L)}
        </p>
        <p className="nakma-body mt-3 text-[13px] leading-relaxed text-[var(--nakma-dark)]/60">
          {c.scheduleIntro}
        </p>

        <HoneypotField idPrefix={uid} value={hp} onChange={setHp} />

        <div className="mt-5 grid gap-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-date`} className={LABEL_CLS}>
                {c.date}
              </label>
              <input
                id={`${uid}-date`}
                type="date"
                value={date}
                min={todayISO()}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((p) => ({ ...p, date: undefined }));
                }}
                required
                aria-invalid={errors.date ? true : undefined}
                aria-describedby={errors.date ? `${uid}-date-error` : undefined}
                className={`${INPUT_CLS} ${borderCls(Boolean(errors.date))}`}
              />
              <FieldError id={`${uid}-date-error`} msg={errors.date} />
            </div>
            <div>
              <label htmlFor={`${uid}-time`} className={LABEL_CLS}>
                {c.time}
              </label>
              <select
                id={`${uid}-time`}
                value={time}
                onChange={(e) => setTime(e.target.value as "morning" | "afternoon")}
                className={`${INPUT_CLS} ${borderCls(false)} cursor-pointer appearance-none`}
              >
                <option value="morning">{c.morning}</option>
                <option value="afternoon">{c.afternoon}</option>
              </select>
              <p className="nakma-body mt-1 text-[11px] text-[var(--nakma-dark)]/45">
                {c.tzNote} · {visitorTimezone()}
              </p>
            </div>
          </div>
          <div>
            <label htmlFor={`${uid}-sname`} className={LABEL_CLS}>
              {c.name}
            </label>
            <input
              id={`${uid}-sname`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              autoComplete="name"
              required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? `${uid}-sname-error` : undefined}
              className={`${INPUT_CLS} ${borderCls(Boolean(errors.name))}`}
            />
            <FieldError id={`${uid}-sname-error`} msg={errors.name} />
          </div>
          <div>
            <label htmlFor={`${uid}-semail`} className={LABEL_CLS}>
              {c.email}
            </label>
            <input
              id={`${uid}-semail`}
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
              }}
              autoComplete="email"
              inputMode="email"
              required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `${uid}-semail-error` : undefined}
              className={`${INPUT_CLS} ${borderCls(Boolean(errors.email))}`}
            />
            <FieldError id={`${uid}-semail-error`} msg={errors.email} />
          </div>
          <div>
            <label htmlFor={`${uid}-sphone`} className={LABEL_CLS}>
              {c.phone}
            </label>
            <input
              id={`${uid}-sphone`}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              inputMode="tel"
              className={`${INPUT_CLS} ${borderCls(false)}`}
            />
          </div>
        </div>

        <div className="mt-5">
          <ConsentField
            idPrefix={uid}
            copy={c}
            checked={consent}
            onChange={(v) => {
              setConsent(v);
              if (v) setErrors((prev) => ({ ...prev, consent: undefined }));
            }}
            error={errors.consent}
          />
        </div>

        <div aria-live="polite" role="status">
          {apiError && (
            <p className="nakma-body mt-3 rounded-xl bg-[#b0453a]/8 px-4 py-3 text-[13px] leading-relaxed text-[#8f3a31]">
              {apiError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={sending}
          className="nakma-body mt-5 inline-flex h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--nakma-dark)] text-[12px] uppercase tracking-[0.2em] text-white transition hover:bg-[var(--nakma-olive)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <CalendarDays className="h-4 w-4" /> {sending ? c.sending : c.scheduleSend}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="nakma-body mt-3 text-[12px] uppercase tracking-[0.18em] text-[var(--nakma-dark)]/45 transition hover:text-[var(--nakma-dark)]"
        >
          {c.cancel}
        </button>
      </form>
    </LeadModalShell>
  );
}
