"use client";

// Helper compartido de envío de leads (cliente): arma el cuerpo completo que
// espera POST /api/leads — consentimiento, atribución, event_id (dedupe
// GA4/Meta), visitor_id y honeypot — y devuelve un resultado simple para que
// cada formulario muestre su propio estado de éxito/error.

import { mkLeadSubmit } from "@/lib/analytics";
import { attributionFields, getMetaCookies } from "@/lib/attribution";
import { CONSENT_TEXT_VERSION } from "@/lib/consent";
import { getVisitorId } from "@/lib/track";

export type LeadTimeline = "0-3m" | "3-6m" | "6-12m" | "exploring";
export type LeadPurpose = "live" | "invest" | "residency" | "vacation";

export type LeadInput = {
  lead_type: "buyer" | "seller" | "contact" | "alert" | "schedule";
  source: string;
  name: string;
  email: string;
  language: "en" | "es";
  phone?: string;
  whatsapp?: string;
  message?: string;
  budget_range?: string;
  timeline?: LeadTimeline;
  purpose?: LeadPurpose;
  payload?: Record<string, unknown>;
};

export type LeadResult = { ok: true } | { ok: false; rateLimited: boolean };

/**
 * Envía el lead a /api/leads. `honeypot` es el valor del campo oculto
 * "website" (los humanos lo dejan vacío). Genera el event_id con
 * mkLeadSubmit justo antes del fetch para deduplicar con CAPI/GA4 MP.
 */
export async function submitLead(
  input: LeadInput,
  honeypot: string
): Promise<LeadResult> {
  const event_id = mkLeadSubmit({
    lead_type: input.lead_type,
    source: input.source,
    budget_range: input.budget_range ?? null,
  });
  try {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lead_type: input.lead_type,
        source: input.source,
        name: input.name.trim(),
        email: input.email.trim(),
        language: input.language,
        phone: input.phone?.trim() || undefined,
        whatsapp: input.whatsapp?.trim() || undefined,
        message: input.message?.trim() || undefined,
        budget_range: input.budget_range || undefined,
        timeline: input.timeline || undefined,
        purpose: input.purpose || undefined,
        payload: input.payload ?? undefined,
        consent: true,
        consent_text_version: CONSENT_TEXT_VERSION,
        ...attributionFields(),
        ...getMetaCookies(),
        event_id,
        visitor_id: getVisitorId(),
        website: honeypot,
      }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, rateLimited: res.status === 429 };
  } catch {
    return { ok: false, rateLimited: false };
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
