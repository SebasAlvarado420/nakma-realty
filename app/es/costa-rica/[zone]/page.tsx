// Página de zona en español: /es/costa-rica/[zone]
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getZone, zones } from "@/data/zones";
import ZonePageClient from "@/app/costa-rica/[zone]/ZonePageClient";

const SITE_URL = "https://nakmarealty.com";

type Props = { params: Promise<{ zone: string }> };

export function generateStaticParams() {
  return zones.map((z) => ({ zone: z.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zone: slug } = await params;
  const zone = getZone(slug);
  if (!zone) return { title: "Bienes Raíces en Costa Rica" };
  return {
    title: zone.titleEs,
    description: zone.metaDescEs,
    alternates: {
      canonical: `/es/costa-rica/${zone.slug}`,
      languages: {
        en: `${SITE_URL}/costa-rica/${zone.slug}`,
        es: `${SITE_URL}/es/costa-rica/${zone.slug}`,
        "x-default": `${SITE_URL}/costa-rica/${zone.slug}`,
      },
    },
    openGraph: {
      type: "website",
      locale: "es_CR",
      url: `${SITE_URL}/es/costa-rica/${zone.slug}`,
      title: `${zone.titleEs} · NAKMA Realty`,
      description: zone.metaDescEs,
    },
  };
}

export default async function ZoneEsPage({ params }: Props) {
  const { zone: slug } = await params;
  const zone = getZone(slug);
  if (!zone) notFound();

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITE_URL}/es` },
      { "@type": "ListItem", position: 2, name: "Propiedades", item: `${SITE_URL}/es/listings` },
      {
        "@type": "ListItem",
        position: 3,
        name: zone.name,
        item: `${SITE_URL}/es/costa-rica/${zone.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <ZonePageClient zone={zone} />
    </>
  );
}
