import { describe, it, expect } from "vitest";
import { IngestBody, ProspectPropertyInput } from "@/lib/radar-schema";
import { mergeProspect } from "@/lib/radar-merge";

const NOW = "2026-12-28T12:00:00.000Z";

const baseItem = {
  source: "encuentra24",
  source_listing_id: "abc-123",
  title: "Lote con vista en Tamarindo",
  price_usd: 120000,
  property_type: "lot" as const,
  zone: "tamarindo",
};

describe("IngestBody (contrato del radar)", () => {
  it("acepta un lote válido", () => {
    expect(IngestBody.safeParse({ items: [baseItem] }).success).toBe(true);
  });

  it("rechaza lote vacío y más de 500", () => {
    expect(IngestBody.safeParse({ items: [] }).success).toBe(false);
    const many = Array.from({ length: 501 }, (_, i) => ({
      ...baseItem,
      source_listing_id: `id-${i}`,
    }));
    expect(IngestBody.safeParse({ items: many }).success).toBe(false);
  });

  it("rechaza property_type y advertiser_type fuera del enum", () => {
    expect(
      ProspectPropertyInput.safeParse({ ...baseItem, property_type: "castle" }).success
    ).toBe(false);
    expect(
      ProspectPropertyInput.safeParse({ ...baseItem, advertiser_type: "robot" }).success
    ).toBe(false);
  });

  it("rechaza puntajes fuera de 0-100", () => {
    expect(ProspectPropertyInput.safeParse({ ...baseItem, fit_score: 101 }).success).toBe(false);
    expect(ProspectPropertyInput.safeParse({ ...baseItem, motivation_score: -1 }).success).toBe(false);
  });
});

describe("mergeProspect (historial de precios)", () => {
  it("anuncio nuevo: inicia el historial con el precio actual", () => {
    const row = mergeProspect(ProspectPropertyInput.parse(baseItem), null, NOW);
    expect(row.price_history).toEqual([{ date: "2026-12-28", price: 120000 }]);
    expect(row.price_drops).toBe(0);
    expect(row.first_seen_at).toBe(NOW);
  });

  it("rebaja de precio: agrega al historial y suma price_drops", () => {
    const prev = {
      price_usd: 120000,
      price_history: [{ date: "2026-12-01", price: 120000 }],
      price_drops: 0,
      first_seen_at: "2026-12-01T00:00:00.000Z",
    };
    const row = mergeProspect(
      ProspectPropertyInput.parse({ ...baseItem, price_usd: 110000 }),
      prev,
      NOW
    );
    expect(row.price_history).toEqual([
      { date: "2026-12-01", price: 120000 },
      { date: "2026-12-28", price: 110000 },
    ]);
    expect(row.price_drops).toBe(1);
    // first_seen_at original se conserva
    expect(row.first_seen_at).toBe("2026-12-01T00:00:00.000Z");
  });

  it("precio sin cambio: no toca historial ni drops", () => {
    const prev = {
      price_usd: 120000,
      price_history: [{ date: "2026-12-01", price: 120000 }],
      price_drops: 0,
      first_seen_at: "2026-12-01T00:00:00.000Z",
    };
    const row = mergeProspect(ProspectPropertyInput.parse(baseItem), prev, NOW);
    expect(row.price_history).toEqual([{ date: "2026-12-01", price: 120000 }]);
    expect(row.price_drops).toBe(0);
  });

  it("subida de precio: agrega al historial pero NO cuenta como rebaja", () => {
    const prev = {
      price_usd: 120000,
      price_history: [{ date: "2026-12-01", price: 120000 }],
      price_drops: 2,
      first_seen_at: "2026-12-01T00:00:00.000Z",
    };
    const row = mergeProspect(
      ProspectPropertyInput.parse({ ...baseItem, price_usd: 130000 }),
      prev,
      NOW
    );
    expect((row.price_history as Array<{ price: number }>).length).toBe(2);
    expect(row.price_drops).toBe(2);
  });

  it("days_on_market: usa el del radar o lo calcula desde published/first_seen", () => {
    const row = mergeProspect(
      ProspectPropertyInput.parse({
        ...baseItem,
        published_at: "2026-12-18T12:00:00.000Z",
      }),
      null,
      NOW
    );
    expect(row.days_on_market).toBe(10);
    const row2 = mergeProspect(
      ProspectPropertyInput.parse({ ...baseItem, days_on_market: 99 }),
      null,
      NOW
    );
    expect(row2.days_on_market).toBe(99);
  });
});
