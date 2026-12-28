// Lógica pura de cruce alerta ↔ propiedad (usada por el cron de alertas
// y cubierta por unit tests).

export type AlertCriteria = {
  zones: string[] | null;
  types: string[] | null;
  min_price: number | null;
  max_price: number | null;
  bedrooms_min: number | null;
};

export type AlertProp = {
  location: string | null;
  province: string | null;
  price: string | null;
  bedrooms: number | null;
  property_type: string | null;
  archived: boolean;
  status: string | null;
};

export function parsePrice(p: string | null): number | null {
  if (!p) return null;
  const n = Number(p.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function alertMatches(a: AlertCriteria, p: AlertProp): boolean {
  if (p.archived || p.status === "sold" || p.status === "rented") return false;
  if (a.zones && a.zones.length > 0) {
    const hay = `${p.location ?? ""} ${p.province ?? ""}`.toLowerCase();
    const zoneHit = a.zones.some((z) =>
      hay.includes(z.toLowerCase().replace(/-/g, " ").trim())
    );
    if (!zoneHit) return false;
  }
  if (a.types && a.types.length > 0) {
    const t = (p.property_type ?? "").toLowerCase();
    if (!a.types.some((x) => t.includes(x.toLowerCase()))) return false;
  }
  const price = parsePrice(p.price);
  if (a.min_price != null && price != null && price < a.min_price) return false;
  if (a.max_price != null && price != null && price > a.max_price) return false;
  if (a.bedrooms_min != null && (p.bedrooms ?? 0) < a.bedrooms_min) return false;
  return true;
}
