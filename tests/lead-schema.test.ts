import { describe, it, expect } from "vitest";
import { LeadSchema, AlertSchema } from "@/lib/lead-schema";

const validLead = {
  lead_type: "buyer",
  name: "Ana Pérez",
  email: "ana@example.com",
  consent: true,
  consent_text_version: "2026-12-27.v1",
};

describe("LeadSchema", () => {
  it("acepta un lead mínimo válido con defaults", () => {
    const r = LeadSchema.safeParse(validLead);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.language).toBe("en");
      expect(r.data.source).toBe("web_form");
    }
  });

  it("rechaza sin consentimiento (Ley 8968)", () => {
    expect(LeadSchema.safeParse({ ...validLead, consent: false }).success).toBe(false);
    const { consent: _omit, ...rest } = validLead;
    expect(LeadSchema.safeParse(rest).success).toBe(false);
  });

  it("rechaza email inválido y nombre demasiado corto", () => {
    expect(LeadSchema.safeParse({ ...validLead, email: "no-es-email" }).success).toBe(false);
    expect(LeadSchema.safeParse({ ...validLead, name: "A" }).success).toBe(false);
  });

  it("rechaza lead_type y timeline fuera del enum", () => {
    expect(LeadSchema.safeParse({ ...validLead, lead_type: "spam" }).success).toBe(false);
    expect(LeadSchema.safeParse({ ...validLead, timeline: "1-2y" }).success).toBe(false);
    expect(LeadSchema.safeParse({ ...validLead, timeline: "0-3m" }).success).toBe(true);
  });

  it("acepta el honeypot lleno (el handler lo descarta en silencio)", () => {
    const r = LeadSchema.safeParse({ ...validLead, website: "http://spam.example" });
    expect(r.success).toBe(true);
  });

  it("acepta payload arbitrario y campos de atribución", () => {
    const r = LeadSchema.safeParse({
      ...validLead,
      lead_type: "schedule",
      utm_source: "google",
      gclid: "abc123",
      payload: { preferred_date: "2027-01-10", timezone: "America/Costa_Rica" },
    });
    expect(r.success).toBe(true);
  });
});

describe("AlertSchema", () => {
  const validAlert = {
    email: "ana@example.com",
    consent: true,
    consent_text_version: "2026-12-27.v1",
  };

  it("acepta una alerta mínima con defaults", () => {
    const r = AlertSchema.safeParse(validAlert);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.zones).toEqual([]);
      expect(r.data.language).toBe("en");
    }
  });

  it("rechaza precios negativos y bedrooms fuera de rango", () => {
    expect(AlertSchema.safeParse({ ...validAlert, min_price: -1 }).success).toBe(false);
    expect(AlertSchema.safeParse({ ...validAlert, bedrooms_min: 50 }).success).toBe(false);
  });
});
