// Consentimiento (Ley 8968 CR + Google Consent Mode v2).
// La elección vive en localStorage; los formularios guardan consent_at y la
// versión del texto aceptado.

export const CONSENT_TEXT_VERSION = "2026-12-27.v1";

export type ConsentChoice = "granted" | "essential";

type StoredConsent = { v: number; choice: ConsentChoice; at: string };

const KEY = "nakma_consent";

export function getConsent(): StoredConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredConsent;
    if (parsed && (parsed.choice === "granted" || parsed.choice === "essential")) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setConsent(choice: ConsentChoice): StoredConsent {
  const value: StoredConsent = { v: 1, choice, at: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // sin almacenamiento, el banner volverá a aparecer; no es fatal
  }
  // Cookie espejo de primera parte: el servidor la lee para decidir si manda
  // eventos a Meta CAPI / GA4 Measurement Protocol.
  try {
    document.cookie = `${KEY}=${choice}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax${
      location.protocol === "https:" ? "; secure" : ""
    }`;
  } catch {
    /* ignore */
  }
  applyConsentToVendors(choice);
  return value;
}

/** Actualiza Google (Consent Mode v2) y Meta según la elección. */
export function applyConsentToVendors(choice: ConsentChoice) {
  if (typeof window === "undefined") return;
  const granted = choice === "granted";
  const w = window as unknown as {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  };
  try {
    w.gtag?.("consent", "update", {
      ad_storage: granted ? "granted" : "denied",
      ad_user_data: granted ? "granted" : "denied",
      ad_personalization: granted ? "granted" : "denied",
      analytics_storage: granted ? "granted" : "denied",
    });
  } catch {
    /* nunca romper el sitio por analítica */
  }
  try {
    w.fbq?.("consent", granted ? "grant" : "revoke");
  } catch {
    /* idem */
  }
}
