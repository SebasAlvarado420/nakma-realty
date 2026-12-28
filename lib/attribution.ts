// Atribución de primera parte: cookie `nakma_attr` (90 días) con el primer y
// el último toque (UTM, gclid, fbclid, referrer externo y landing page).
// Todo lead enviado al API lleva estos campos.

export type Touch = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  fbclid?: string;
  referrer?: string;
  landing_page?: string;
  at?: string;
};

export type Attribution = { first: Touch; last: Touch };

const COOKIE = "nakma_attr";
const MAX_AGE = 60 * 60 * 24 * 90; // 90 días

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function writeCookie(name: string, value: string) {
  try {
    document.cookie = `${name}=${encodeURIComponent(
      value
    )}; path=/; max-age=${MAX_AGE}; samesite=lax${
      location.protocol === "https:" ? "; secure" : ""
    }`;
  } catch {
    /* la atribución nunca debe romper el sitio */
  }
}

function clean(v: string | null): string | undefined {
  if (!v) return undefined;
  const s = v.slice(0, 200).trim();
  return s || undefined;
}

function currentTouch(): Touch | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(location.search);
  const touch: Touch = {
    utm_source: clean(q.get("utm_source")),
    utm_medium: clean(q.get("utm_medium")),
    utm_campaign: clean(q.get("utm_campaign")),
    utm_term: clean(q.get("utm_term")),
    utm_content: clean(q.get("utm_content")),
    gclid: clean(q.get("gclid")),
    fbclid: clean(q.get("fbclid")),
  };
  let referrer: string | undefined;
  try {
    if (document.referrer) {
      const r = new URL(document.referrer);
      if (r.host !== location.host) referrer = r.host.slice(0, 120);
    }
  } catch {
    /* ignore */
  }
  const hasSignal =
    touch.utm_source ||
    touch.utm_medium ||
    touch.utm_campaign ||
    touch.gclid ||
    touch.fbclid ||
    referrer;
  if (!hasSignal) return null;
  return {
    ...touch,
    referrer,
    landing_page: (location.pathname + location.search).slice(0, 300),
    at: new Date().toISOString(),
  };
}

export function getAttribution(): Attribution | null {
  const raw = readCookie(COOKIE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Attribution;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Llamar una vez por carga de página (lo hace AnalyticsTracker): registra el
 * primer toque si no existe y actualiza el último toque cuando hay señal
 * nueva (UTM / click id / referrer externo).
 */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  if (location.pathname.startsWith("/admin")) return;
  const touch = currentTouch();
  const existing = getAttribution();
  if (!existing) {
    const first: Touch =
      touch ?? {
        landing_page: (location.pathname + location.search).slice(0, 300),
        at: new Date().toISOString(),
      };
    writeCookie(COOKIE, JSON.stringify({ first, last: first }));
    return;
  }
  if (touch) {
    writeCookie(COOKIE, JSON.stringify({ first: existing.first, last: touch }));
  }
}

/** Cookies de Meta para deduplicación/matching en la Conversions API. */
export function getMetaCookies(): { fbp?: string; fbc?: string } {
  return {
    fbp: readCookie("_fbp") ?? undefined,
    fbc: readCookie("_fbc") ?? undefined,
  };
}

/** Campos planos listos para adjuntar al cuerpo de un lead. */
export function attributionFields(): Record<string, string | null> {
  const a = getAttribution();
  const last = a?.last ?? {};
  const first = a?.first ?? {};
  const pick = (k: keyof Touch) => last[k] ?? first[k] ?? null;
  return {
    utm_source: pick("utm_source"),
    utm_medium: pick("utm_medium"),
    utm_campaign: pick("utm_campaign"),
    utm_term: pick("utm_term"),
    utm_content: pick("utm_content"),
    gclid: pick("gclid"),
    fbclid: pick("fbclid"),
    referrer: pick("referrer"),
    landing_page: first.landing_page ?? null,
    page_url:
      typeof window !== "undefined"
        ? (location.pathname + location.search).slice(0, 300)
        : null,
  };
}
