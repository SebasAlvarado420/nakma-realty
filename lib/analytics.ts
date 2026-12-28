// Capa ÚNICA de eventos de marketing (cliente): empuja al dataLayer (GTM/GA4)
// y al Meta Pixel. Los eventos de servidor (CAPI / Measurement Protocol) usan
// lib/meta-capi.ts y lib/ga4-server.ts con el MISMO event_id para deduplicar.
//
// La analítica interna de NAKMA (tabla analytics_events) vive en lib/track.ts
// y sigue funcionando igual; lib/track.ts reenvía aquí los eventos clave.

type Params = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function off(): boolean {
  return !isBrowser() || location.pathname.startsWith("/admin");
}

export function newEventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function pushDataLayer(event: string, params: Params) {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...params });
  } catch {
    /* la analítica nunca rompe el sitio */
  }
}

function pushMeta(event: string, params: Params, eventId?: string, custom = true) {
  try {
    if (!window.fbq) return;
    const opts = eventId ? { eventID: eventId } : undefined;
    window.fbq(custom ? "trackCustom" : "track", event, params, opts);
  } catch {
    /* idem */
  }
}

/**
 * Evento genérico: GA4 (vía dataLayer) + Meta. `metaEvent` nombra el evento
 * estándar de Meta cuando existe (ViewContent, Contact, Lead, Schedule,
 * CompleteRegistration); sin él se manda como trackCustom.
 */
export function marketingTrack(
  event: string,
  params: Params = {},
  opts: { metaEvent?: string; eventId?: string } = {}
) {
  if (off()) return;
  const eventId = opts.eventId;
  pushDataLayer(event, { ...params, ...(eventId ? { event_id: eventId } : {}) });
  if (opts.metaEvent) pushMeta(opts.metaEvent, params, eventId, false);
  else pushMeta(event, params, eventId, true);
}

/* ------------------------- eventos con nombre ------------------------- */

export function mkViewListing(p: {
  property_id?: string | null;
  slug?: string | null;
  price?: number | null;
  zone?: string | null;
  type?: string | null;
  status?: string | null;
  title?: string | null;
}) {
  marketingTrack(
    "view_listing",
    {
      property_id: p.property_id ?? undefined,
      slug: p.slug ?? undefined,
      value: p.price ?? undefined,
      currency: "USD",
      zone: p.zone ?? undefined,
      type: p.type ?? undefined,
      status: p.status ?? undefined,
      content_ids: p.property_id ? [p.property_id] : undefined,
      content_name: p.title ?? undefined,
      content_type: "product",
    },
    { metaEvent: "ViewContent" }
  );
}

export function mkClickWhatsApp(p: {
  property_id?: string | null;
  placement: string;
}) {
  marketingTrack(
    "click_whatsapp",
    { property_id: p.property_id ?? undefined, placement: p.placement },
    { metaEvent: "Contact" }
  );
}

/** Devuelve el event_id usado, para reenviarlo al servidor (CAPI/GA4 MP). */
export function mkLeadSubmit(p: {
  lead_type: string;
  property_id?: string | null;
  budget_range?: string | null;
  source?: string | null;
  value?: number | null;
}): string {
  const eventId = newEventId();
  marketingTrack(
    "lead_submit",
    {
      lead_type: p.lead_type,
      property_id: p.property_id ?? undefined,
      budget_range: p.budget_range ?? undefined,
      source: p.source ?? undefined,
      value: p.value ?? undefined,
      currency: "USD",
    },
    { metaEvent: "Lead", eventId }
  );
  return eventId;
}

export function mkScheduleRequest(p: { property_id?: string | null }): string {
  const eventId = newEventId();
  marketingTrack(
    "schedule_request",
    { property_id: p.property_id ?? undefined },
    { metaEvent: "Schedule", eventId }
  );
  return eventId;
}

export function mkAlertSubscribe(p: { zones?: string[]; types?: string[] }): string {
  const eventId = newEventId();
  marketingTrack(
    "alert_subscribe",
    { zones: p.zones?.join(","), types: p.types?.join(",") },
    { metaEvent: "CompleteRegistration", eventId }
  );
  return eventId;
}

export function mkViewZone(zone: string) {
  marketingTrack("view_zone", { zone });
}

export function mkSearchListings(p: { query?: string; filters?: Params }) {
  marketingTrack("search_listings", {
    search_term: p.query ?? undefined,
    ...p.filters,
  });
}

export function mkCalculatorResult(p: {
  zone?: string | null;
  price?: number | null;
  net_yield?: number | null;
}) {
  marketingTrack("calculator_result", {
    zone: p.zone ?? undefined,
    value: p.price ?? undefined,
    net_yield: p.net_yield ?? undefined,
    currency: "USD",
  });
}
