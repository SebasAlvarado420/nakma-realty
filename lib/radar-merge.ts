// Lógica pura de merge para la ingesta del radar (probada con unit tests):
// mantiene price_history, price_drops, first_seen_at y days_on_market.
import type { ProspectPropertyInputT } from "@/lib/radar-schema";

export type PrevProspect = {
  price_usd: number | null;
  price_history: Array<{ date: string; price: number }> | null;
  price_drops: number | null;
  first_seen_at: string | null;
} | null;

export function mergeProspect(
  it: ProspectPropertyInputT,
  prev: PrevProspect,
  nowIso: string
): Record<string, unknown> {
  const today = nowIso.slice(0, 10);

  // Historial de precio: el que mande el radar manda; si no, lo mantenemos
  // nosotros detectando cambios de precio.
  let history = it.price_history ?? prev?.price_history ?? [];
  let drops = it.price_drops ?? prev?.price_drops ?? 0;
  if (!it.price_history && it.price_usd != null) {
    const last = history.length > 0 ? history[history.length - 1] : null;
    if (!last || last.price !== it.price_usd) {
      history = [...history, { date: today, price: it.price_usd }];
      if (last && it.price_usd < last.price && it.price_drops == null) drops += 1;
    }
  }

  const firstSeen = prev?.first_seen_at ?? it.first_seen_at ?? nowIso;
  const published = it.published_at ?? firstSeen;
  const dom =
    it.days_on_market ??
    Math.max(
      0,
      Math.round((new Date(nowIso).getTime() - new Date(published).getTime()) / 86_400_000)
    );

  return {
    source: it.source,
    source_listing_id: it.source_listing_id,
    source_url: it.source_url ?? null,
    title: it.title ?? null,
    description: it.description ?? null,
    price_usd: it.price_usd ?? null,
    currency: it.currency ?? "USD",
    property_type: it.property_type ?? null,
    zone: it.zone ?? null,
    province: it.province ?? null,
    lot_m2: it.lot_m2 ?? null,
    built_m2: it.built_m2 ?? null,
    bedrooms: it.bedrooms ?? null,
    bathrooms: it.bathrooms ?? null,
    photos: it.photos ?? null,
    photo_count: it.photo_count ?? it.photos?.length ?? null,
    advertiser_type: it.advertiser_type ?? null,
    advertiser_name: it.advertiser_name ?? null,
    first_seen_at: firstSeen,
    last_seen_at: nowIso,
    published_at: it.published_at ?? null,
    days_on_market: dom,
    price_history: history,
    price_drops: drops,
    price_per_m2: it.price_per_m2 ?? null,
    zone_median_price_per_m2: it.zone_median_price_per_m2 ?? null,
    motivation_score: it.motivation_score ?? null,
    fit_score: it.fit_score ?? null,
    fit_reasons: it.fit_reasons ?? null,
    passes_hard_rules: it.passes_hard_rules ?? null,
    updated_at: nowIso,
    // status / rejected_reason / assigned_to / notes NO se tocan: el upsert
    // solo actualiza las columnas presentes en este objeto.
  };
}
