// Página programática EN: /costa-rica/[zone]/[category]
// ISR cada hora; noindex cuando la combinación no tiene listings activos.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getZone, zones } from "@/data/zones";
import { CATEGORIES, categoryByEnSlug, propsForZoneCategory } from "@/lib/seo-pages";
import { fetchProperties } from "@/lib/properties-api";
import ZoneCategoryPage from "@/components/seo/ZoneCategoryPage";

const SITE_URL = "https://nakmarealty.com";

export const revalidate = 3600;

type Props = { params: Promise<{ zone: string; category: string }> };

export function generateStaticParams() {
  return zones.flatMap((z) =>
    CATEGORIES.map((c) => ({ zone: z.slug, category: c.enSlug }))
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zone: zoneSlug, category } = await params;
  const zone = getZone(zoneSlug);
  const cat = categoryByEnSlug(category);
  if (!zone || !cat) return { title: "Costa Rica Real Estate" };

  const all = await fetchProperties();
  const list = propsForZoneCategory(all, zone, cat);

  const title = `${cat.en} in ${zone.name}, Costa Rica`;
  const description = `${cat.en} in ${zone.name} — titled, verified properties curated by NAKMA Realty. Prices in USD, bilingual advisors, full legal due diligence.`;
  const enPath = `/costa-rica/${zone.slug}/${cat.enSlug}`;
  const esPath = `/es/costa-rica/${zone.slug}/${cat.esSlug}`;

  return {
    title,
    description,
    alternates: {
      canonical: enPath,
      languages: {
        en: `${SITE_URL}${enPath}`,
        es: `${SITE_URL}${esPath}`,
        "x-default": `${SITE_URL}${enPath}`,
      },
    },
    robots: list.length === 0 ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: `${SITE_URL}${enPath}`,
      title: `${title} · NAKMA Realty`,
      description,
    },
  };
}

export default async function Page({ params }: Props) {
  const { zone: zoneSlug, category } = await params;
  const zone = getZone(zoneSlug);
  const cat = categoryByEnSlug(category);
  if (!zone || !cat) notFound();

  const all = await fetchProperties();
  const list = propsForZoneCategory(all, zone, cat);

  return <ZoneCategoryPage lang="en" zone={zone} cat={cat} list={list} />;
}
