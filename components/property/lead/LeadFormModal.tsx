"use client";

// Formulario de consulta de la ficha (máx. 2 pasos):
//   Paso 1 — nombre, email, WhatsApp/teléfono, mensaje pre-llenado + consentimiento.
//   Paso 2 — opcional y skippeable: presupuesto y plazo.
// Envía a POST /api/leads con atribución, event_id (GA4/Meta) y visitor_id.

import { useId, useState } from "react";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import type { Property } from "@/types/property";
import { useLang } from "@/lib/i18n";
import { useSiteSettings } from "@/lib/site-settings-context";
import { mkLeadSubmit } from "@/lib/analytics";
import { attributionFields, getMetaCookies } from "@/lib/attribution";
import { getVisitorId, trackLead } from "@/lib/track";
import { CONSENT_TEXT_VERSION } from "@/lib/consent";
import WhatsAppIcon from "@/components/ui/WhatsAppIcon";
import LeadModalShell from "./LeadModalShell";
import {
  BUDGET_OPTIONS,
  defaultInquiryMessage,
  digitsOnly,
  FALLBACK_WA,
  isValidEmail,
  leadCopy,
  leadLang,
  localTitle,
  priceText,
  TIMELINE_LABELS,
  TIMELINE_VALUES,
  waListingHref,
  type TimelineValue,
} from "./leadShared";
import {
  borderCls,
  ConsentField,
  FieldError,
  HoneypotField,
  INPUT_CLS,
  LABEL_CLS,
} from "./LeadFormBits";

type Errors = { name?: string; email?: string; consent?: string };

export default function LeadFormModal({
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

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(() => defaultInquiryMessage(property, L));
  const [budget, setBudget] = useState("");
  const [timeline, setTimeline] = useState<"" | TimelineValue>("");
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
    if (Object.keys(errs).length > 0) {
      // Los campos obligatorios viven en el paso 1.
      if (step === 2 && (errs.name || errs.email)) setStep(1);
      return;
    }
    setApiError(null);
    setSending(true);
    // event_id justo antes del fetch: dispara lead_submit en GA4/Meta y
    // viaja al servidor para deduplicar CAPI/Measurement Protocol.
    const event_id = mkLeadSubmit({
      lead_type: "buyer",
      property_id: property.code,
      budget_range: budget || null,
      source: "listing_form",
    });
    const body: Record<string, unknown> = {
      lead_type: "buyer",
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      whatsapp: phone.trim() || undefined,
      message: message.trim() || undefined,
      property_code: property.code,
      property_title: property.title,
      property_slug: property.slug,
      budget_range: budget || undefined,
      timeline: timeline || undefined,
      language: L,
      source: "listing_form",
      ...attributionFields(),
      event_id,
      visitor_id: getVisitorId(),
      ...getMetaCookies(),
      consent: true,
      consent_text_version: CONSENT_TEXT_VERSION,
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

  const titleId = `${uid}-lead-title`;

  /* ── Pantalla de gracias ─────────────────────────────────────── */
  if (sent) {
    return (
      <LeadModalShell labelledBy={titleId} onClose={onClose}>
        <div className="flex flex-col items-center p-8 text-center sm:p-10">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--nakma-olive)]/12">
            <CheckCircle2 className="h-9 w-9 text-[var(--nakma-olive)]" />
          </span>
          <h2 id={titleId} className="nakma-display mt-5 text-[26px] text-[var(--nakma-dark)]">
            {c.thanksTitle}
          </h2>
          <p className="nakma-body mt-2 text-[14px] leading-relaxed text-[var(--nakma-dark)]/65">
            {c.thanksBody}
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
                origin: "lead-form-success",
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

  /* ── Formulario ──────────────────────────────────────────────── */
  return (
    <LeadModalShell labelledBy={titleId} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col p-7 sm:p-8">
        <p className="nakma-body text-[10px] uppercase tracking-[0.32em] text-[var(--nakma-olive)]">
          {step === 1 ? c.inquiryEyebrow : c.optionalEyebrow}
        </p>
        <h2 id={titleId} className="nakma-display mt-2 text-[24px] leading-tight text-[var(--nakma-dark)]">
          {c.inquiryTitle}{" "}
          <span className="text-[var(--nakma-earth)]">{property.code}</span>
        </h2>
        <p className="nakma-body mt-1.5 text-[13px] text-[var(--nakma-dark)]/55">
          {localTitle(property, L)} · {priceText(property, L)}
        </p>

        <HoneypotField idPrefix={uid} value={hp} onChange={setHp} />

        {step === 1 ? (
          <div className="mt-6 grid gap-3.5">
            <div>
              <label htmlFor={`${uid}-name`} className={LABEL_CLS}>
                {c.name}
              </label>
              <input
                id={`${uid}-name`}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                autoComplete="name"
                required
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${uid}-name-error` : undefined}
                className={`${INPUT_CLS} ${borderCls(Boolean(errors.name))}`}
              />
              <FieldError id={`${uid}-name-error`} msg={errors.name} />
            </div>
            <div>
              <label htmlFor={`${uid}-email`} className={LABEL_CLS}>
                {c.email}
              </label>
              <input
                id={`${uid}-email`}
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
                aria-describedby={errors.email ? `${uid}-email-error` : undefined}
                className={`${INPUT_CLS} ${borderCls(Boolean(errors.email))}`}
              />
              <FieldError id={`${uid}-email-error`} msg={errors.email} />
            </div>
            <div>
              <label htmlFor={`${uid}-phone`} className={LABEL_CLS}>
                {c.phone}
              </label>
              <input
                id={`${uid}-phone`}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                className={`${INPUT_CLS} ${borderCls(false)}`}
              />
            </div>
            <div>
              <label htmlFor={`${uid}-message`} className={LABEL_CLS}>
                {c.message}
              </label>
              <textarea
                id={`${uid}-message`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className={`min-h-[88px] w-full rounded-xl border bg-white px-4 py-3 text-[14px] text-[var(--nakma-dark)] outline-none transition focus:border-[var(--nakma-olive)] focus-visible:ring-2 focus-visible:ring-[var(--nakma-olive)]/35 ${borderCls(false)}`}
              />
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-3.5">
            <div>
              <label htmlFor={`${uid}-budget`} className={LABEL_CLS}>
                {c.budget}
              </label>
              <select
                id={`${uid}-budget`}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className={`${INPUT_CLS} ${borderCls(false)} cursor-pointer appearance-none`}
              >
                <option value="">{c.budgetAny}</option>
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${uid}-timeline`} className={LABEL_CLS}>
                {c.timeline}
              </label>
              <select
                id={`${uid}-timeline`}
                value={timeline}
                onChange={(e) => setTimeline(e.target.value as "" | TimelineValue)}
                className={`${INPUT_CLS} ${borderCls(false)} cursor-pointer appearance-none`}
              >
                <option value="">{c.timelineAny}</option>
                {TIMELINE_VALUES.map((v) => (
                  <option key={v} value={v}>
                    {TIMELINE_LABELS[L][v]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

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

        {/* Errores de envío, anunciados a lectores de pantalla */}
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
          <Send className="h-4 w-4" /> {sending ? c.sending : c.send}
        </button>

        {step === 1 ? (
          <button
            type="button"
            onClick={() => setStep(2)}
            className="nakma-body mt-3 text-[12px] tracking-[0.06em] text-[var(--nakma-olive)] underline-offset-4 transition hover:underline"
          >
            {c.optionalStepLink} →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep(1)}
            className="nakma-body mt-3 inline-flex items-center justify-center gap-1.5 text-[12px] uppercase tracking-[0.16em] text-[var(--nakma-dark)]/45 transition hover:text-[var(--nakma-dark)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {c.back}
          </button>
        )}
      </form>
    </LeadModalShell>
  );
}
