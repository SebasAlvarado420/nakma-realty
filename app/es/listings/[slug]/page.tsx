// Ficha en español: /es/listings/[slug] — metadatos ES (desde translations)
// + hreflang par con la versión EN. Renderiza el mismo cliente de la ficha.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchProperties, fetchPropertyBySlug } from "@/lib/properties-api";
import type { Property } from "@/types/property";
import PropertyPageClient from "@/app/listings/[slug]/PropertyPageClient";

const SITE_URL = "https://nakmarealty.com";

type Props = { params: Promise<{ slug: string }> };

function priceLine(p: Property): string {
  if (p.priceOnRequest) return "Precio a consultar";
  if (p.listingType === "rent" && p.rentPrice) return `${p.rentPrice} / mes`;
  return p.price || "";
}

function esDescription(p: Property): string {
  const d = p.translations?.es?.description || p.description || "";
  if (d.trim()) return d.trim().replace(/\s+/g, " ").slice(0, 155);
  const bits: string[] = [];
  if (p.bedrooms > 0) bits.push(`${p.bedrooms} hab`);
  if (p.bathrooms > 0) bits.push(`${p.bathrooms} baños`);
  const specs = bits.length ? `${bits.join(" · ")} ` : "";
  return `${specs}propiedad en ${p.location || p.province}, Costa Rica${
    priceLine(p) ? ` — ${priceLine(p)}` : ""
  }. Presentada por NAKMA Realty.`.replace(/\s+/g, " ").trim();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const property = await fetchPropertyBySlug(slug);
  if (!property) {
    return {
      title: "Propiedad",
      alternates: { canonical: `/es/listings/${slug}` },
    };
  }

  const title = `${property.translations?.es?.title || property.title}${
    priceLine(property) ? ` — ${priceLine(property)}` : ""
  }`;
  const description = esDescription(property);
  const enPath = `/listings/${property.slug}`;
  const esPath = `/es/listings/${property.slug}`;
  const images = (property.gallery?.length ? property.gallery : [property.image])
    .filter(Boolean)
    .slice(0, 4);

  return {
    title,
    description,
    alternates: {
      canonical: esPath,
      languages: {
        en: `${SITE_URL}${enPath}`,
        es: `${SITE_URL}${esPath}`,
        "x-default": `${SITE_URL}${enPath}`,
      },
    },
    openGraph: {
      type: "website",
      locale: "es_CR",
      url: `${SITE_URL}${esPath}`,
      title: `${title} · NAKMA Realty`,
      description,
      images: images.map((url) => ({ url })),
    },
  };
}

export default async function PropertyEsPage({ params }: Props) {
  const { slug } = await params;
  const property = await fetchPropertyBySlug(slug);

  // 404 real para slugs inexistentes.
  if (!property) notFound();

  let related: Property[] = [];
  try {
    const all = (await fetchProperties()).filter((p) => !p.archived);
    const sameProvince = all.filter(
      (p) => p.id !== property.id && p.province === property.province
    );
    const others = all.filter(
      (p) => p.id !== property.id && p.province !== property.province
    );
    related = [...sameProvince, ...others].slice(0, 3);
  } catch {
    related = [];
  }

  const listingLd = property
    ? {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        name: property.translations?.es?.title || property.title,
        url: `${SITE_URL}/es/listings/${property.slug}`,
        image: property.gallery?.length ? property.gallery : [property.image],
        description:
          property.translations?.es?.description ||
          property.description ||
          `${property.title} — ${property.location}, Costa Rica.`,
        address: {
          "@type": "PostalAddress",
          addressLocality: property.location || property.province,
          addressRegion: property.province,
          addressCountry: "CR",
        },
      }
    : null;

  return (
    <>
      {listingLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(listingLd) }}
        />
      )}
      <PropertyPageClient initialProperty={property} initialRelated={related} />
    </>
  );
}
