// Motor de páginas programáticas zona × tipo × idioma (Fase 4 SEO).
// Cada combinación con >= 1 listing activo se publica con ISR; con 0 se
// marca noindex para no crear contenido vacío/duplicado.
import type { Property } from "@/types/property";
import { zones, zoneMatches, type Zone } from "@/data/zones";

export type CategoryKey = "homes" | "condos" | "lots" | "commercial" | "rentals";

export type Category = {
  key: CategoryKey;
  enSlug: string;
  esSlug: string;
  /** Nombre plural para títulos: "Homes for sale" / "Casas en venta" */
  en: string;
  es: string;
  match: (p: Property) => boolean;
};

const isActive = (p: Property) =>
  !p.archived && p.status !== "sold" && p.status !== "rented";

const forSale = (p: Property) => p.listingType !== "rent";

export const CATEGORIES: Category[] = [
  {
    key: "homes",
    enSlug: "homes-for-sale",
    esSlug: "casas-en-venta",
    en: "Homes for sale",
    es: "Casas en venta",
    match: (p) => isActive(p) && forSale(p) && (p.propertyType ?? "") === "Home",
  },
  {
    key: "condos",
    enSlug: "condos-for-sale",
    esSlug: "condominios-en-venta",
    en: "Condos for sale",
    es: "Condominios en venta",
    match: (p) => isActive(p) && forSale(p) && (p.propertyType ?? "") === "Condo",
  },
  {
    key: "lots",
    enSlug: "lots-for-sale",
    esSlug: "lotes-en-venta",
    en: "Lots & land for sale",
    es: "Lotes y terrenos en venta",
    match: (p) => isActive(p) && forSale(p) && (p.propertyType ?? "") === "Land",
  },
  {
    key: "commercial",
    enSlug: "commercial-for-sale",
    esSlug: "comercial-en-venta",
    en: "Commercial properties",
    es: "Propiedades comerciales",
    match: (p) => isActive(p) && forSale(p) && (p.propertyType ?? "") === "Commercial",
  },
  {
    key: "rentals",
    enSlug: "rentals",
    esSlug: "alquileres",
    en: "Rentals",
    es: "Alquileres",
    match: (p) =>
      !p.archived &&
      p.status !== "sold" &&
      (p.listingType === "rent" || p.listingType === "both"),
  },
];

export function categoryByEnSlug(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.enSlug === slug);
}
export function categoryByEsSlug(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.esSlug === slug);
}

export function propsForZoneCategory(
  all: Property[],
  zone: Zone,
  cat: Category
): Property[] {
  return all.filter((p) => zoneMatches(zone, p) && cat.match(p));
}

export function priceNumber(p: Property): number | null {
  const base =
    p.listingType === "rent" && p.rentPrice ? p.rentPrice : p.price || "";
  const n = Number(String(base).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function priceStats(list: Property[]): {
  count: number;
  min: number | null;
  max: number | null;
} {
  const nums = list
    .map(priceNumber)
    .filter((n): n is number => n != null)
    .sort((a, b) => a - b);
  return {
    count: list.length,
    min: nums[0] ?? null,
    max: nums[nums.length - 1] ?? null,
  };
}

export function fmtUsd(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** Intro de 120–200 palabras por plantilla, con datos reales. */
export function introText(
  lang: "en" | "es",
  zone: Zone,
  cat: Category,
  stats: { count: number; min: number | null; max: number | null }
): string[] {
  const range =
    stats.min != null && stats.max != null && stats.min !== stats.max
      ? lang === "es"
        ? `con precios entre ${fmtUsd(stats.min)} y ${fmtUsd(stats.max)}`
        : `with prices ranging from ${fmtUsd(stats.min)} to ${fmtUsd(stats.max)}`
      : stats.min != null
        ? lang === "es"
          ? `desde ${fmtUsd(stats.min)}`
          : `from ${fmtUsd(stats.min)}`
        : "";
  const neighbors = zones
    .filter((z) => z.slug !== zone.slug)
    .slice(0, 3)
    .map((z) => z.name)
    .join(", ");

  if (lang === "es") {
    return [
      `NAKMA Realty mantiene ${stats.count === 1 ? "1 propiedad activa" : `${stats.count} propiedades activas`} de ${cat.es.toLowerCase()} en ${zone.name}, Costa Rica, ${range}. Cada ficha está verificada por nuestro equipo: título de propiedad en regla, fotografías reales y datos de terreno y construcción confirmados.`,
      `${zone.name} combina naturaleza, plusvalía y una comunidad internacional creciente. Los extranjeros pueden comprar propiedad titulada en Costa Rica con los mismos derechos que un ciudadano, el impuesto territorial anual ronda apenas el 0.25% del valor fiscal, y las transacciones se manejan en dólares con abogado y notario independientes. Nuestro equipo bilingüe le acompaña desde la primera visita (presencial o por video) hasta la firma, incluyendo due diligence legal completa.`,
      `¿No encuentra lo que busca? Explore también ${neighbors}, cree una alerta para recibir lo nuevo antes que nadie, o escríbanos por WhatsApp y un asesor le preparará una lista a la medida.`,
    ];
  }
  return [
    `NAKMA Realty currently lists ${stats.count === 1 ? "1 active" : `${stats.count} active`} ${cat.en.toLowerCase()} in ${zone.name}, Costa Rica, ${range}. Every listing is verified by our team: clean title, real photography, and confirmed land and construction data.`,
    `${zone.name} blends nature, appreciation potential and a growing international community. Foreigners can own titled property in Costa Rica with the same rights as citizens, annual property tax is only about 0.25% of the registered value, and transactions are handled in US dollars with an independent attorney and notary. Our bilingual team guides you from the first visit (in person or by video) through closing, including full legal due diligence.`,
    `Can't find what you're looking for? Explore ${neighbors} as well, create an alert to receive new listings before anyone else, or message us on WhatsApp and an advisor will prepare a tailored shortlist.`,
  ];
}

export type Faq = { q: string; a: string };

export function faqs(lang: "en" | "es", zone: Zone, cat: Category): Faq[] {
  if (lang === "es") {
    return [
      {
        q: `¿Pueden los extranjeros comprar ${cat.es.toLowerCase()} en ${zone.name}?`,
        a: "Sí. En Costa Rica los extranjeros tienen los mismos derechos de propiedad que los ciudadanos y no necesitan residencia para comprar propiedad titulada a su nombre o al de una sociedad.",
      },
      {
        q: "¿Las propiedades están tituladas?",
        a: "Trabajamos únicamente con propiedades de título verificado en el Registro Nacional. Antes de cada cierre, un abogado independiente realiza el estudio registral completo (gravámenes, anotaciones, planos).",
      },
      {
        q: "¿Cuánto se paga de impuestos por una propiedad en Costa Rica?",
        a: "El impuesto territorial anual es del 0.25% del valor registrado. Al comprar se pagan además aproximadamente 2.5%–4% entre traspaso, timbres y honorarios legales.",
      },
      {
        q: "¿Hay financiamiento disponible?",
        a: "La mayoría de las transacciones de extranjeros se hacen de contado, pero existen opciones: financiamiento del vendedor en ciertos proyectos y bancos locales para residentes. Le orientamos según su caso.",
      },
      {
        q: "¿Cómo es el proceso de compra?",
        a: "Oferta y acuerdo de términos → depósito en escrow → due diligence legal (2–4 semanas) → firma de escritura ante notario e inscripción en el Registro Nacional. Nuestro equipo coordina todo el proceso en español o inglés.",
      },
    ];
  }
  return [
    {
      q: `Can foreigners buy ${cat.en.toLowerCase()} in ${zone.name}?`,
      a: "Yes. Foreigners enjoy the same ownership rights as Costa Rican citizens and don't need residency to buy titled property in their own name or through a corporation.",
    },
    {
      q: "Are the properties titled?",
      a: "We only work with properties whose title is verified at the National Registry. Before every closing, an independent attorney performs a full title study (liens, annotations, survey plans).",
    },
    {
      q: "How much are property taxes in Costa Rica?",
      a: "Annual property tax is 0.25% of the registered value. At purchase, expect roughly 2.5%–4% in transfer tax, stamps and legal fees.",
    },
    {
      q: "Is financing available?",
      a: "Most foreign-buyer transactions are cash, but options exist: seller financing in selected projects and local banks for residents. We'll guide you based on your situation.",
    },
    {
      q: "What does the buying process look like?",
      a: "Offer and terms → escrow deposit → legal due diligence (2–4 weeks) → deed signing before a notary and registration at the National Registry. Our team coordinates the entire process in English or Spanish.",
    },
  ];
}
