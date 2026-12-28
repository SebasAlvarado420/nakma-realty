"use client";

// Formulario corto inline del CTA final del home:
// nombre, email, qué busca, consentimiento, honeypot →
// lead_type 'buyer', source 'home'. Estética de la sección (centro, aireada).

import { useId, useState } from "react";
import { useLang } from "@/lib/i18n";
import { isValidEmail, submitLead } from "@/components/forms/lead-submit";
import { ConsentCheckbox, HoneypotField } from "@/components/forms/LeadFormFields";

const COPY = {
  en: {
    title: "Or leave your search with us",
    name: "Name",
    namePlaceholder: "Your full name",
    email: "Email",
    emailPlaceholder: "your@email.com",
    looking: "What are you looking for?",
    lookingPlaceholder: "Ocean-view home, investment condo, land…",
    send: "Start the conversation",
    sending: "Sending…",
    errName: "Please share your name.",
    errEmail: "Please enter a valid email address.",
    errConsent: "Please accept the privacy policy to continue.",
    errGeneric:
      "Something went wrong and your message was not sent. Please try again in a moment.",
    errRate:
      "Too many requests from this connection. Please wait a few minutes and try again.",
    successTitle: "Thank you",
    successBody: "We reply in minutes during business hours.",
  },
  es: {
    title: "O déjenos su búsqueda",
    name: "Nombre",
    namePlaceholder: "Su nombre completo",
    email: "Correo",
    emailPlaceholder: "su@correo.com",
    looking: "¿Qué está buscando?",
    lookingPlaceholder: "Casa con vista al mar, condo de inversión, terreno…",
    send: "Iniciar la conversación",
    sending: "Enviando…",
    errName: "Por favor indíquenos su nombre.",
    errEmail: "Ingrese un correo electrónico válido.",
    errConsent: "Acepte la política de privacidad para continuar.",
    errGeneric:
      "Algo salió mal y su mensaje no se envió. Intente de nuevo en un momento.",
    errRate:
      "Demasiados envíos desde esta conexión. Espere unos minutos e intente de nuevo.",
    successTitle: "Gracias",
    successBody: "Respondemos en minutos en horario hábil.",
  },
} as const;

const inputClass =
  "h-[50px] w-full rounded-2xl border border-[rgba(22,17,13,0.14)] bg-white/75 px-4 text-left text-[var(--nakma-dark)] outline-none placeholder:text-[rgba(22,17,13,0.35)] focus:border-[var(--nakma-olive)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nakma-olive)] nakma-body text-[14px]";

export default function HomeLeadForm() {
  const { lang } = useLang();
  const copy = COPY[lang === "es" ? "es" : "en"];
  const uid = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [looking, setLooking] = useState("");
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
        source: "home",
        name,
        email,
        language: lang,
        message: looking || undefined,
      },
      website
    );
    setSending(false);

    if (result.ok) setSent(true);
    else setError(result.rateLimited ? copy.errRate : copy.errGeneric);
  }

  if (sent) {
    return (
      <div
        role="status"
        className="mx-auto mt-10 max-w-xl rounded-[28px] border border-[var(--nakma-dark)]/8 bg-white/55 px-6 py-10 text-center backdrop-blur-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--nakma-olive)]/15">
          <svg
            className="h-6 w-6 text-[var(--nakma-olive)]"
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
        <p className="nakma-display mt-4 text-[22px] text-[var(--nakma-dark)]">
          {copy.successTitle}, {name.trim().split(" ")[0]}.
        </p>
        <p className="nakma-body mt-2 text-[14px] text-[var(--nakma-dark)]/60">
          {copy.successBody}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto mt-10 max-w-xl rounded-[28px] border border-[var(--nakma-dark)]/8 bg-white/55 p-6 backdrop-blur-sm sm:p-8"
    >
      <p className="nakma-body text-[10px] uppercase tracking-[0.4em] text-[var(--nakma-dark)]/50">
        {copy.title}
      </p>

      <HoneypotField value={website} onChange={setWebsite} />

      <div className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-name`} className="sr-only">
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
            <label htmlFor={`${uid}-email`} className="sr-only">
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
          <label htmlFor={`${uid}-looking`} className="sr-only">
            {copy.looking}
          </label>
          <input
            id={`${uid}-looking`}
            type="text"
            value={looking}
            onChange={(e) => setLooking(e.target.value)}
            placeholder={copy.lookingPlaceholder}
            className={inputClass}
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

        <p aria-live="polite" className="nakma-body min-h-[1em] text-left text-[13px] text-red-600/90">
          {error}
        </p>

        <button
          type="submit"
          disabled={sending}
          className="nakma-body w-full rounded-full bg-[var(--nakma-dark)] py-4 text-[11px] uppercase tracking-[0.28em] text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nakma-olive)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? copy.sending : copy.send}
        </button>
      </div>
    </form>
  );
}
