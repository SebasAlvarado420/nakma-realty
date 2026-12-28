// Helpers + textos EN/ES compartidos por el panel de conversión de la ficha
// (LeadPanel / LeadFormModal / ScheduleModal). Diccionario local a propósito:
// lib/i18n.tsx no se toca.

import type { Property } from "@/types/property";
import { ptField } from "@/lib/property-i18n";

export type LeadLang = "en" | "es";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";

export const FALLBACK_WA =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "50686060252";

export function digitsOnly(s?: string | null): string {
  return (s ?? "").replace(/[^0-9]/g, "");
}

/** Precio mostrado — misma lógica que el encabezado de la ficha. */
export function priceText(property: Property, lang: LeadLang): string {
  if (property.priceOnRequest)
    return lang === "es" ? "Precio a Consultar" : "Price Upon Request";
  const from = property.priceStartingFrom
    ? lang === "es"
      ? "Desde "
      : "From "
    : "";
  if (property.listingType === "both") {
    return `${from}${property.price}${
      property.rentPrice ? ` · ${property.rentPrice}` : ""
    }`;
  }
  if (property.listingType === "rent" && property.rentPrice) {
    return `${from}${property.rentPrice}`;
  }
  return `${from}${property.price}`;
}

export function localTitle(property: Property, lang: LeadLang): string {
  return ptField(property, "title", lang) || property.title;
}

/** Mensaje pre-llenado del formulario de consulta. */
export function defaultInquiryMessage(
  property: Property,
  lang: LeadLang
): string {
  const title = localTitle(property, lang);
  const price = property.priceOnRequest ? "" : ` (${priceText(property, lang)})`;
  return lang === "es"
    ? `Hola, me interesa ${title}${price}`
    : `Hi, I'm interested in ${title}${price}`;
}

/** URL de la ficha con atribución para WhatsApp. */
export function listingShareUrl(property: Property): string {
  return `${SITE_URL}/listings/${property.slug}?utm_source=whatsapp&utm_medium=listing&utm_content=${property.slug}`;
}

/** Texto pre-llenado del clic de WhatsApp: título, precio y URL con UTM. */
export function waListingText(property: Property, lang: LeadLang): string {
  return `${localTitle(property, lang)} (${priceText(property, lang)}) — ${listingShareUrl(property)}`;
}

export function waListingHref(
  number: string,
  property: Property,
  lang: LeadLang
): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(
    waListingText(property, lang)
  )}`;
}

/* ------------------------------ opciones ------------------------------ */

export const BUDGET_OPTIONS = [
  "<$100k",
  "$100k–$250k",
  "$250k–$500k",
  "$500k–$1M",
  "$1M+",
] as const;

export const TIMELINE_VALUES = ["0-3m", "3-6m", "6-12m", "exploring"] as const;
export type TimelineValue = (typeof TIMELINE_VALUES)[number];

export const TIMELINE_LABELS: Record<LeadLang, Record<TimelineValue, string>> = {
  en: {
    "0-3m": "0–3 months",
    "3-6m": "3–6 months",
    "6-12m": "6–12 months",
    exploring: "Just exploring",
  },
  es: {
    "0-3m": "0–3 meses",
    "3-6m": "3–6 meses",
    "6-12m": "6–12 meses",
    exploring: "Solo explorando",
  },
};

/* ------------------------------- textos ------------------------------- */

const EN_COPY = {
    // Panel
    priceNote: "Price in USD · Titled property",
    sendInquiry: "Send inquiry",
    whatsapp: "WhatsApp",
    schedule: "Schedule",
    scheduleLong: "Schedule a visit",
    replyFast: "We reply in minutes during business hours.",
    yourAdvisor: "Your advisor",
    // Form
    inquiryEyebrow: "Inquiry",
    inquiryTitle: "Request details",
    name: "Full name",
    email: "Email",
    phone: "WhatsApp / Phone",
    message: "Message",
    optionalStepLink: "Add budget & timeline (optional)",
    optionalEyebrow: "Optional — helps us help you",
    budget: "Budget",
    budgetAny: "Prefer not to say",
    timeline: "Timeline",
    timelineAny: "Not sure yet",
    back: "Back",
    send: "Send inquiry",
    sending: "Sending…",
    consent: "I agree to be contacted by NAKMA about this inquiry, as described in the",
    privacy: "Privacy Policy",
    close: "Close",
    cancel: "Cancel",
    // Errors
    errName: "Please enter your name.",
    errEmail: "Please enter a valid email.",
    errConsent: "Please accept the privacy notice to send your inquiry.",
    errGeneric: "Something went wrong. Please try again in a moment.",
    errRate: "Too many requests right now — please wait a minute and try again, or write to us on WhatsApp.",
    // Thanks
    thanksTitle: "Thank you!",
    thanksBody: "We reply in minutes during business hours.",
    thanksWa: "Chat on WhatsApp now",
    // Schedule
    scheduleEyebrow: "Visit",
    scheduleTitle: "Schedule a visit",
    scheduleIntro: "Tell us when works for you and we'll confirm by WhatsApp or email.",
    date: "Preferred date",
    time: "Preferred time",
    morning: "Morning (8 am – 12 pm)",
    afternoon: "Afternoon (1 pm – 5 pm)",
    errDate: "Please pick a date.",
    scheduleSend: "Request visit",
    scheduleThanksTitle: "Visit requested!",
    scheduleThanksBody: "We'll confirm your visit shortly. We reply in minutes during business hours.",
    tzNote: "Times in your local timezone",
};

export type LeadCopy = typeof EN_COPY;

const ES_COPY: LeadCopy = {
    priceNote: "Precio en USD · Propiedad titulada",
    sendInquiry: "Enviar consulta",
    whatsapp: "WhatsApp",
    schedule: "Agendar",
    scheduleLong: "Agendar visita",
    replyFast: "Respondemos en minutos en horario hábil.",
    yourAdvisor: "Su asesor",
    inquiryEyebrow: "Consulta",
    inquiryTitle: "Solicitar información",
    name: "Nombre completo",
    email: "Correo electrónico",
    phone: "WhatsApp / Teléfono",
    message: "Mensaje",
    optionalStepLink: "Agregar presupuesto y plazo (opcional)",
    optionalEyebrow: "Opcional — nos ayuda a ayudarle",
    budget: "Presupuesto",
    budgetAny: "Prefiero no decirlo",
    timeline: "Plazo",
    timelineAny: "Aún no lo sé",
    back: "Volver",
    send: "Enviar consulta",
    sending: "Enviando…",
    consent: "Acepto que NAKMA me contacte sobre esta consulta, según la",
    privacy: "Política de Privacidad",
    close: "Cerrar",
    cancel: "Cancelar",
    errName: "Por favor escriba su nombre.",
    errEmail: "Por favor ingrese un correo válido.",
    errConsent: "Para enviar la consulta, acepte el aviso de privacidad.",
    errGeneric: "Algo salió mal. Inténtelo de nuevo en un momento.",
    errRate: "Demasiadas solicitudes por ahora — espere un minuto e intente de nuevo, o escríbanos por WhatsApp.",
    thanksTitle: "¡Gracias!",
    thanksBody: "Respondemos en minutos en horario hábil.",
    thanksWa: "Escribir por WhatsApp ahora",
    scheduleEyebrow: "Visita",
    scheduleTitle: "Agendar visita",
    scheduleIntro: "Cuéntenos cuándo le conviene y confirmamos por WhatsApp o correo.",
    date: "Fecha preferida",
    time: "Hora preferida",
    morning: "Mañana (8 am – 12 pm)",
    afternoon: "Tarde (1 pm – 5 pm)",
    errDate: "Por favor elija una fecha.",
    scheduleSend: "Solicitar visita",
    scheduleThanksTitle: "¡Visita solicitada!",
    scheduleThanksBody: "Confirmaremos su visita muy pronto. Respondemos en minutos en horario hábil.",
    tzNote: "Horas en su zona horaria",
};

export function leadCopy(lang: string): LeadCopy {
  return lang === "es" ? ES_COPY : EN_COPY;
}

export function leadLang(lang: string): LeadLang {
  return lang === "es" ? "es" : "en";
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}
