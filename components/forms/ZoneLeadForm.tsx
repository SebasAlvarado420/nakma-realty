"use client";

// Formulario de captura en páginas de zona (/costa-rica/[zone]):
// lead_type 'buyer', source 'zone_page', payload { zone: slug }.
// Estilo alineado con la tarjeta vacía de ZonePageClient (rounded-24, white/40).

import { useId, useState } from "react";
import { useLang } from "@/lib/i18n";
import { isValidEmail, submitLead } from "@/components/forms/lead-submit";
import { ConsentCheckbox, HoneypotField } from "@/components/forms/LeadFormFields";

const COPY = {
  en: {
    eyebrow: "Local expertise",
    title: (zone: string) => `Tell us what you're looking for in ${zone}`,
    subtitle:
      "Share a few details and a local advisor will send you a curated shortlist — on or off the market.",
    name: "Name",
    namePlaceholder: "Your full name",
    email: "Email",
    emailPlaceholder: "your@email.com",
    whatsapp: "WhatsApp (optional)",
    whatsappPlaceholder: "+1 (000) 000-0000",
    message: "What are you looking for? (optional)",
    messagePlaceholder: "Ocean view, 3 bedrooms, walkable to town…",
    send: "Send my search",
    sending: "Sending…",
    errName: "Please share your name.",
    errEmail: "Please enter a valid email address.",
    errConsent: "Please accept the privacy policy to send your inquiry.",
    errGeneric:
      "Something went wrong and your message was not sent. Please try again in a moment.",
    errRate:
      "Too many requests from this connection. Please wait a few minutes and try again.",
    successTitle: "Thank you",
    successBody: "We reply in minutes during business hours.",
  },
  es: {
    eyebrow: "Conocimiento local",
    title: (zone: string) => `Cuéntenos qué busca en ${zone}`,
    subtitle:
      "Comparta algunos detalles y un asesor local le enviará una selección a su medida — dentro y fuera del mercado.",
    name: "Nombre",
    namePlaceholder: "Su nombre completo",
    email: "Correo",
    emailPlaceholder: "su@correo.com",
    whatsapp: "WhatsApp (opcional)",
    whatsappPlaceholder: "+506 0000-0000",
    message: "¿Qué está buscando? (opcional)",
    messagePlaceholder: "Vista al mar, 3 habitaciones, cerca del pueblo…",
    send: "Enviar mi búsqueda",
    sending: "Enviando…",
    errName: "Por favor indíquenos su nombre.",
    errEmail: "Ingrese un correo electrónico válido.",
    errConsent: "Acepte la política de privacidad para enviar su consulta.",
    errGeneric:
      "Algo salió mal y su mensaje no se envió. Intente de nuevo en un momento.",
    errRate:
      "Demasiados envíos desde esta conexión. Espere unos minutos e intente de nuevo.",
    successTitle: "Gracias",
    successBody: "Respondemos en minutos en horario hábil.",
  },
} as const;

const inputClass =
  "h-[50px] w-full rounded-2xl border border-[rgba(22,17,13,0.12)] bg-white/80 px-4 text-[var(--nakma-dark)] outline-none placeholder:text-[rgba(22,17,13,0.35)] focus:border-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nakma-olive)] nakma-body text-[14px]";

const labelClass =
  "nakma-body block mb-2 text-[10px] uppercase tracking-[0.32em] text-[var(--nakma-dark)]/60";

export default function ZoneLeadForm({
  zoneSlug,
  zoneName,
}: {
  zoneSlug: string;
  zoneName: string;
}) {
  const { lang } = useLang();
  const copy = COPY[lang === "es" ? "es" : "en"];
  const uid = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (name.trim().length < 2) return setError(copy.errName);
    if (!isValidEmail(email)) return setError(copy.errEmail);
    if (!consent) return setError(copy.errConsent);

    setError("");
    setSending(true);
    const result = await submitLead(
      {
        lead_type: "buyer",
        source: "zone_page",
        name,
        email,
        language: lang,
        whatsapp: whatsapp || undefined,
        message: message || undefined,
        payload: { zone: zoneSlug },
      },
      website
    );
    setSending(false);

    if (result.ok) setSent(true);
    else setError(result.rateLimited ? copy.errRate : copy.errGeneric);
  }

  return (
    <div className="mt-16 border-t border-[var(--nakma-dark)]/8 pt-12">
      <div className="mx-auto max-w-2xl rounded-[24px] border border-[var(--nakma-dark)]/8 bg-white/40 p-6 sm:p-10">
        {sent ? (
          <div role="status" className="py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--nakma-olive)]/15">
              <svg
                className="h-7 w-7 text-[var(--nakma-olive)]"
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
            <h2 className="nakma-display mt-5 text-[24px] text-[var(--nakma-dark)]">
              {copy.successTitle}, {name.trim().split(" ")[0]}.
            </h2>
            <p className="nakma-body mt-2 text-[14px] leading-relaxed text-[var(--nakma-dark)]/60">
              {copy.successBody}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="nakma-body text-[10px] uppercase tracking-[0.46em] text-[var(--nakma-olive)]">
              {copy.eyebrow}
            </p>
            <h2 className="nakma-display mt-3 text-[26px] leading-[1.1] tracking-[-0.02em] text-[var(--nakma-dark)] md:text-[30px]">
              {copy.title(zoneName)}
            </h2>
            <p className="nakma-body mt-3 text-[14px] leading-relaxed text-[var(--nakma-dark)]/60">
              {copy.subtitle}
            </p>

            <HoneypotField value={website} onChange={setWebsite} />

            <div className="mt-7 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${uid}-name`} className={labelClass}>
                    {copy.name}
                  </label>
                  <input
                    id={`${uid}-name`}
                    type="text"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder={copy.namePlaceholder}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`${uid}-email`} className={labelClass}>
                    {copy.email}
                  </label>
                  <input
                    id={`${uid}-email`}
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder={copy.emailPlaceholder}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor={`${uid}-whatsapp`} className={labelClass}>
                  {copy.whatsapp}
                </label>
                <input
                  id={`${uid}-whatsapp`}
                  type="tel"
                  autoComplete="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder={copy.whatsappPlaceholder}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor={`${uid}-message`} className={labelClass}>
                  {copy.message}
                </label>
                <textarea
                  id={`${uid}-message`}
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={copy.messagePlaceholder}
                  className="w-full resize-none rounded-2xl border border-[rgba(22,17,13,0.12)] bg-white/80 px-4 py-3.5 text-[var(--nakma-dark)] outline-none placeholder:text-[rgba(22,17,13,0.35)] focus:border-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nakma-olive)] nakma-body text-[14px]"
                />
              </div>

              <ConsentCheckbox
                lang={lang}
                checked={consent}
                onChange={(v) => {
                  setConsent(v);
                  if (error) setError("");
                }}
                invalid={!!error && !consent}
              />

              <p aria-live="polite" className="nakma-body min-h-[1em] text-[13px] text-red-600/90">
                {error}
              </p>

              <button
                type="submit"
                disabled={sending}
                className="nakma-body w-full rounded-2xl bg-[var(--nakma-dark)] py-4 text-[12px] uppercase tracking-[0.28em] text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nakma-olive)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-10"
              >
                {sending ? copy.sending : copy.send}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
