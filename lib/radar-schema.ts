// Schema del contrato de ingesta del radar de vendedores (§6 del Prompt 3).
import { z } from "zod";

export const ProspectPropertyInput = z.object({
  source: z.string().min(1).max(40),
  source_listing_id: z.string().min(1).max(120),
  source_url: z.string().url().max(600).optional().nullable(),
  title: z.string().max(300).optional().nullable(),
  description: z.string().max(8000).optional().nullable(),
  price_usd: z.number().nonnegative().optional().nullable(),
  currency: z.string().max(8).optional().nullable(),
  property_type: z
    .enum(["lot", "house", "condo", "apartment", "commercial", "land", "other"])
    .optional()
    .nullable(),
  zone: z.string().max(60).optional().nullable(),
  province: z.string().max(60).optional().nullable(),
  lot_m2: z.number().nonnegative().optional().nullable(),
  built_m2: z.number().nonnegative().optional().nullable(),
  bedrooms: z.number().int().min(0).max(50).optional().nullable(),
  bathrooms: z.number().min(0).max(50).optional().nullable(),
  photos: z.array(z.string().url()).max(40).optional().nullable(),
  photo_count: z.number().int().min(0).optional().nullable(),
  advertiser_type: z.enum(["owner", "agency", "unknown"]).optional().nullable(),
  advertiser_name: z.string().max(200).optional().nullable(),
  first_seen_at: z.string().datetime({ offset: true }).optional().nullable(),
  published_at: z.string().datetime({ offset: true }).optional().nullable(),
  days_on_market: z.number().int().min(0).optional().nullable(),
  price_history: z
    .array(z.object({ date: z.string(), price: z.number() }))
    .max(200)
    .optional()
    .nullable(),
  price_drops: z.number().int().min(0).optional().nullable(),
  price_per_m2: z.number().nonnegative().optional().nullable(),
  zone_median_price_per_m2: z.number().nonnegative().optional().nullable(),
  motivation_score: z.number().int().min(0).max(100).optional().nullable(),
  fit_score: z.number().int().min(0).max(100).optional().nullable(),
  fit_reasons: z.array(z.string().max(300)).max(30).optional().nullable(),
  passes_hard_rules: z.boolean().optional().nullable(),
});

export type ProspectPropertyInputT = z.infer<typeof ProspectPropertyInput>;

export const IngestBody = z.object({
  items: z.array(ProspectPropertyInput).min(1).max(500),
});
