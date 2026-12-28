// Tipos y utilidades del módulo de Captación (radar de vendedores).
// Fuente de verdad: supabase/migrations/20261228000005_radar_vendedores.sql

export type ProspectStatus =
  | "new"
  | "approved"
  | "rejected"
  | "contacted"
  | "meeting"
  | "listed"
  | "lost";

export type AdvertiserType = "owner" | "agency" | "unknown";

export type ContactChannel = "portal_message" | "whatsapp" | "phone" | "email";

/** Fila de public.prospect_properties (todas las columnas que usa el panel). */
export type ProspectProperty = {
  id: string;
  source: string;
  source_listing_id: string;
  source_url: string | null;
  title: string | null;
  description: string | null;
  price_usd: number | string | null;
  currency: string | null;
  property_type: string | null;
  zone: string | null;
  province: string | null;
  lot_m2: number | string | null;
  built_m2: number | string | null;
  bedrooms: number | null;
  bathrooms: number | string | null;
  photos: unknown;
  photo_count: number | null;
  advertiser_type: AdvertiserType | null;
  advertiser_name: string | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
  published_at: string | null;
  days_on_market: number | null;
  price_history: unknown;
  price_drops: number | null;
  price_per_m2: number | string | null;
  zone_median_price_per_m2: number | string | null;
  motivation_score: number | null;
  fit_score: number | null;
  fit_reasons: unknown;
  passes_hard_rules: boolean | null;
  status: ProspectStatus;
  rejected_reason: string | null;
  assigned_to: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

/** Columnas del kanban, en orden de flujo. */
export const KANBAN_STATUSES: ProspectStatus[] = [
  "new",
  "approved",
  "contacted",
  "meeting",
  "listed",
];

/** Estados terminales que viven en el acordeón de abajo. */
export const CLOSED_STATUSES: ProspectStatus[] = ["rejected", "lost"];

export const STATUS_META: Record<
  ProspectStatus,
  { label: string; dot: string; chip: string }
> = {
  new: {
    label: "Nuevas",
    dot: "bg-[#8b6d3b]",
    chip: "bg-[#f3ead7] text-[#8b6d3b]",
  },
  approved: {
    label: "Aprobadas",
    dot: "bg-emerald-600",
    chip: "bg-emerald-50 text-emerald-700",
  },
  contacted: {
    label: "Contactadas",
    dot: "bg-sky-600",
    chip: "bg-sky-50 text-sky-700",
  },
  meeting: {
    label: "Cita",
    dot: "bg-violet-600",
    chip: "bg-violet-50 text-violet-700",
  },
  listed: {
    label: "Exclusiva firmada",
    dot: "bg-[#163126]",
    chip: "bg-[#163126] text-white",
  },
  rejected: {
    label: "Descartadas",
    dot: "bg-[#9c3d2e]",
    chip: "bg-[#f6e7e2] text-[#9c3d2e]",
  },
  lost: {
    label: "Perdidas",
    dot: "bg-[#9ba0a4]",
    chip: "bg-[#eef1ee] text-[#5d7268]",
  },
};

/** Etiqueta singular para chips y la tabla. */
export const STATUS_SINGULAR: Record<ProspectStatus, string> = {
  new: "Nueva",
  approved: "Aprobada",
  contacted: "Contactada",
  meeting: "Cita",
  listed: "Exclusiva firmada",
  rejected: "Descartada",
  lost: "Perdida",
};

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  lot: "Lote",
  house: "Casa",
  condo: "Condominio",
  apartment: "Apartamento",
  commercial: "Comercial",
  land: "Terreno",
  other: "Otro",
};

export function typeLabel(t: string | null): string {
  if (!t) return "—";
  return PROPERTY_TYPE_LABELS[t] ?? t.charAt(0).toUpperCase() + t.slice(1);
}

/** Acentos que el slug normalizado pierde. */
const ZONE_ACCENTS: Record<string, string> = {
  escazu: "Escazú",
  belen: "Belén",
  "ciudad-colon": "Ciudad Colón",
};

export function zoneLabel(zone: string | null): string {
  if (!zone) return "Sin zona";
  const known = ZONE_ACCENTS[zone];
  if (known) return known;
  return zone
    .split("-")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** Provincia aproximada por zona (para el borrador en Propiedades). */
const ZONE_PROVINCE: Record<string, string> = {
  tamarindo: "Guanacaste",
  "playa-negra": "Guanacaste",
  avellanas: "Guanacaste",
  huacas: "Guanacaste",
  "santa-rosa": "Guanacaste",
  "punta-leona": "Puntarenas",
  escazu: "San José",
  "santa-ana": "San José",
  belen: "Heredia",
  "ciudad-colon": "San José",
  atenas: "Alajuela",
  grecia: "Alajuela",
  heredia: "Heredia",
};

export function provinceOfZone(zone: string | null): string {
  if (!zone) return "";
  return ZONE_PROVINCE[zone] ?? "";
}

export function num(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function fmtUSD(v: number | string | null | undefined): string {
  const n = num(v);
  if (n === null) return "—";
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** Primera URL de `photos` (jsonb): acepta ["url", …] o [{url}, …]. */
export function firstPhoto(p: ProspectProperty): string | null {
  const arr = p.photos;
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const first: unknown = arr[0];
  if (typeof first === "string" && /^https?:\/\//.test(first)) return first;
  if (first && typeof first === "object") {
    const url = (first as Record<string, unknown>).url;
    if (typeof url === "string" && /^https?:\/\//.test(url)) return url;
  }
  return null;
}

/** `fit_reasons` (jsonb) como lista de textos. */
export function fitReasons(p: ProspectProperty): string[] {
  const arr = p.fit_reasons;
  if (!Array.isArray(arr)) return [];
  return arr
    .map((r: unknown) => {
      if (typeof r === "string") return r;
      if (r && typeof r === "object") {
        const rec = r as Record<string, unknown>;
        const t = rec.reason ?? rec.label ?? rec.text;
        return typeof t === "string" ? t : null;
      }
      return null;
    })
    .filter((r): r is string => Boolean(r));
}

export type M2Delta = {
  ppm: number;
  median: number;
  pct: number;
  below: boolean;
};

/** Diferencia % del precio/m² contra la mediana de la zona (si hay ambos). */
export function m2Delta(p: ProspectProperty): M2Delta | null {
  const ppm = num(p.price_per_m2);
  const median = num(p.zone_median_price_per_m2);
  if (!ppm || !median) return null;
  const pct = ((ppm - median) / median) * 100;
  return { ppm, median, pct, below: ppm < median };
}

/** Tono del puntaje 0-100: verde ≥70, ámbar 40-69, gris <40. */
export function scoreTone(value: number | null): {
  bar: string;
  text: string;
} {
  const v = value ?? 0;
  if (v >= 70) return { bar: "bg-emerald-600", text: "text-emerald-700" };
  if (v >= 40) return { bar: "bg-[#c89b3f]", text: "text-[#8b6d3b]" };
  return { bar: "bg-[#9ba0a4]", text: "text-[#5d7268]" };
}

export const REJECT_REASONS = [
  "Fuera de zona",
  "No calza con la marca",
  "Precio irreal",
  "Ya tiene agencia",
] as const;

export const CONTACT_CHANNELS: { value: ContactChannel; label: string }[] = [
  { value: "portal_message", label: "Mensaje por el portal" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Llamada telefónica" },
  { value: "email", label: "Correo electrónico" },
];

export function advertiserLabel(t: AdvertiserType | null): string {
  if (t === "owner") return "Dueño directo";
  if (t === "agency") return "Agencia";
  return "Anunciante s/d";
}

export function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-CR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Plantillas de respaldo si message_templates no responde. */
export const FALLBACK_FIRST_CONTACT: Record<"es" | "en", string> = {
  es: "Hola{nombre_opt}, le escribo de NAKMA Realty. Vi su propiedad publicada ({titulo}) en {zona} y nos interesó para nuestra cartera seleccionada. En {zona} las propiedades similares se están moviendo alrededor de {mediana_m2} por m² y la suya nos parece bien posicionada. ¿Le interesaría una valoración sin compromiso y conocer cómo trabajamos la venta? Saludos.",
  en: "Hello{nombre_opt}, I'm reaching out from NAKMA Realty. We saw your listing ({titulo}) in {zona} and it caught our attention for our curated portfolio. Similar properties in {zona} are moving around {mediana_m2} per m² and yours looks well positioned. Would you be open to a no-commitment valuation and hearing how we handle the sale? Best regards.",
};

/** Reemplaza {titulo}, {zona}, {mediana_m2}, {nombre_opt} en una plantilla. */
export function renderTemplate(
  body: string,
  vars: { titulo: string; zona: string; mediana_m2: string; nombre_opt: string }
): string {
  return body
    .replaceAll("{titulo}", vars.titulo)
    .replaceAll("{zona}", vars.zona)
    .replaceAll("{mediana_m2}", vars.mediana_m2)
    .replaceAll("{nombre_opt}", vars.nombre_opt);
}
