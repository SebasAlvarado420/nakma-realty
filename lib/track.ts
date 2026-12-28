// Analítica propia de NAKMA — sin cookies de terceros, sin costo.
// Los eventos van a /api/track (que agrega el país desde los headers de Vercel)
// y de ahí a la tabla analytics_events de Supabase. Los leads de WhatsApp van
// además a /api/lead, cuyo INSERT dispara la notificación push/correo al equipo.

export type TrackType =
  | "pageview"
  | "property_view"
  | "search"
  | "whatsapp_click"
  | "lang"
  | "cta_click";

export type TrackInput = {
  type: TrackType;
  path?: string;
  prop_code?: string | null;
  prop_title?: string | null;
  query?: string;
  lang?: string;
  meta?: Record<string, unknown>;
};

import { mkViewListing, mkClickWhatsApp, mkSearchListings } from "@/lib/analytics";

const VID_KEY = "nk_vid";
const SID_KEY = "nk_sid";

function rid(): string {
  return (
    Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
  ).slice(0, 24);
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getVisitorId(): string | null {
  if (!isBrowser()) return null;
  try {
    let v = localStorage.getItem(VID_KEY);
    if (!v) {
      v = rid();
      localStorage.setItem(VID_KEY, v);
    }
    return v;
  } catch {
    return null;
  }
}

/** Devuelve { id, isNew }: isNew = primera página de esta sesión. */
function getSession(): { id: string | null; isNew: boolean } {
  if (!isBrowser()) return { id: null, isNew: false };
  try {
    let s = sessionStorage.getItem(SID_KEY);
    if (s) return { id: s, isNew: false };
    s = rid();
    sessionStorage.setItem(SID_KEY, s);
    return { id: s, isNew: true };
  } catch {
    return { id: null, isNew: false };
  }
}

export function getDevice(): "mobile" | "tablet" | "desktop" {
  if (!isBrowser()) return "desktop";
  const ua = navigator.userAgent;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return "tablet";
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return "mobile";
  return "desktop";
}

function externalReferrer(): string | null {
  try {
    if (!document.referrer) return null;
    const ref = new URL(document.referrer);
    if (ref.host === location.host) return null;
    return ref.host;
  } catch {
    return null;
  }
}

function post(url: string, body: Record<string, unknown>) {
  try {
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // la analítica nunca debe romper el sitio
  }
}

/** Registra un evento. Se ignora silenciosamente dentro de /admin. */
export function track(input: TrackInput) {
  if (!isBrowser()) return;
  if (location.pathname.startsWith("/admin")) return;
  // Reenvío a GA4/Meta (lib/analytics.ts) de los eventos de marketing clave.
  if (input.type === "property_view") {
    mkViewListing({
      property_id: input.prop_code ?? null,
      title: input.prop_title ?? null,
      slug: input.path ?? location.pathname,
    });
  } else if (input.type === "search" && input.query) {
    mkSearchListings({ query: input.query });
  }
  const session = getSession();
  post("/api/track", {
    ...input,
    path: input.path ?? location.pathname,
    visitor_id: getVisitorId(),
    session_id: session.id,
    device: getDevice(),
    // Solo mandamos el referrer externo en la primera página de la sesión;
    // después sería solo navegación interna (ruido).
    referrer: session.isNew ? externalReferrer() : null,
  });
}

/**
 * Lead de WhatsApp: registra el clic como evento Y crea el lead (que dispara
 * la notificación push/correo al equipo). Llamar justo antes de abrir wa.me.
 */
export function trackLead(input: {
  prop_code?: string | null;
  prop_title?: string | null;
  prop_slug?: string | null;
  lang?: string;
  origin?: string;
}) {
  if (!isBrowser()) return;
  mkClickWhatsApp({
    property_id: input.prop_code ?? null,
    placement: input.origin ?? "unknown",
  });
  track({
    type: "whatsapp_click",
    prop_code: input.prop_code ?? null,
    prop_title: input.prop_title ?? null,
    lang: input.lang,
    meta: input.origin ? { origin: input.origin } : undefined,
  });
  post("/api/lead", {
    property_code: input.prop_code ?? null,
    property_title: input.prop_title ?? null,
    property_slug: input.prop_slug ?? null,
    lang: input.lang ?? null,
    visitor_id: getVisitorId(),
    device: getDevice(),
  });
}
