// Schemas zod de los Route Handlers de captura (extraídos para poder
// probarlos con unit tests sin arrastrar next/server).
import { z } from "zod";

export const LeadSchema = z.object({
  lead_type: z.enum(["buyer", "seller", "contact", "alert", "schedule"]),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().nullable(),
  whatsapp: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().max(4000).optional().nullable(),
  property_id: z.string().uuid().optional().nullable(),
  property_code: z.string().trim().max(12).optional().nullable(),
  property_title: z.string().trim().max(200).optional().nullable(),
  property_slug: z.string().trim().max(200).optional().nullable(),
  budget_range: z.string().trim().max(60).optional().nullable(),
  timeline: z.enum(["0-3m", "3-6m", "6-12m", "exploring"]).optional().nullable(),
  payment: z.enum(["cash", "financing", "unknown"]).optional().nullable(),
  purpose: z.enum(["live", "invest", "residency", "vacation"]).optional().nullable(),
  language: z.enum(["en", "es"]).default("en"),
  source: z.string().trim().max(60).default("web_form"),
  utm_source: z.string().max(200).optional().nullable(),
  utm_medium: z.string().max(200).optional().nullable(),
  utm_campaign: z.string().max(200).optional().nullable(),
  utm_term: z.string().max(200).optional().nullable(),
  utm_content: z.string().max(200).optional().nullable(),
  gclid: z.string().max(200).optional().nullable(),
  fbclid: z.string().max(200).optional().nullable(),
  referrer: z.string().max(200).optional().nullable(),
  landing_page: z.string().max(300).optional().nullable(),
  page_url: z.string().max(300).optional().nullable(),
  event_id: z.string().max(64).optional().nullable(),
  visitor_id: z.string().max(64).optional().nullable(),
  fbp: z.string().max(120).optional().nullable(),
  fbc: z.string().max(400).optional().nullable(),
  // Ley 8968: consentimiento explícito, no premarcado
  consent: z.literal(true),
  consent_text_version: z.string().max(40),
  payload: z.record(z.string(), z.unknown()).optional().nullable(),
  // Honeypot: si viene con contenido, el handler responde OK sin guardar.
  website: z.string().max(200).optional(),
});

export type LeadInput = z.infer<typeof LeadSchema>;

export const AlertSchema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  language: z.enum(["en", "es"]).default("en"),
  zones: z.array(z.string().max(60)).max(12).default([]),
  types: z.array(z.string().max(40)).max(8).default([]),
  min_price: z.number().nonnegative().optional().nullable(),
  max_price: z.number().nonnegative().optional().nullable(),
  bedrooms_min: z.number().int().min(0).max(20).optional().nullable(),
  consent: z.literal(true),
  consent_text_version: z.string().max(40),
  utm_source: z.string().max(200).optional().nullable(),
  utm_medium: z.string().max(200).optional().nullable(),
  utm_campaign: z.string().max(200).optional().nullable(),
  utm_term: z.string().max(200).optional().nullable(),
  utm_content: z.string().max(200).optional().nullable(),
  referrer: z.string().max(200).optional().nullable(),
  landing_page: z.string().max(300).optional().nullable(),
  event_id: z.string().max(64).optional().nullable(),
  visitor_id: z.string().max(64).optional().nullable(),
  website: z.string().max(200).optional(),
});

export type AlertInput = z.infer<typeof AlertSchema>;
