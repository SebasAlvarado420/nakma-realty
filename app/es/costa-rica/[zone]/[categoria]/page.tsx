// Página programática ES: /es/costa-rica/[zone]/[categoria]
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getZone, zones } from "@/data/zones";
import { CATEGORIES, categoryByEsSlug, propsForZoneCategory } from "@/lib/seo-pages";
import { fetchProperties } from "@/lib/properties-api";
import ZoneCategoryPage from "@/components/seo/ZoneCategoryPage";

const SITE_URL = "https://nakmarealty.com";

export const revalidate = 3600;

type Props = { params: Promise<{ zone: string; categoria: string }> };

export function generateStaticParams() {
  return zones.flatMap((z) =>
    CATEGORIES.map((c) => ({ zone: z.slug, categoria: c.esSlug }))
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zone: zoneSlug, categoria } = await params;
  const zone = getZone(zoneSlug);
  const cat = categoryByEsSlug(categoria);
  if (!zone || !cat) return { title: "Bienes Raíces en Costa Rica" };

  const all = await fetchProperties();
  const list = propsForZoneCategory(all, zone, cat);

  const title = `${cat.es} en ${zone.name}, Costa Rica`;
  const description = `${cat.es} en ${zone.name} — propiedades tituladas y verificadas, seleccionadas por NAKMA Realty. Precios en dólares, asesores bilingües y due diligence legal completa.`;
  const enPath = `/costa-rica/${zone.slug}/${cat.enSlug}`;
  const esPath = `/es/costa-rica/${zone.slug}/${cat.esSlug}`;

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
    robots: list.length === 0 ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: "es_CR",
      url: `${SITE_URL}${esPath}`,
      title: `${title} · NAKMA Realty`,
      description,
    },
  };
}

export default async function Page({ params }: Props) {
  const { zone: zoneSlug, categoria } = await params;
  const zone = getZone(zoneSlug);
  const cat = categoryByEsSlug(categoria);
  if (!zone || !cat) notFound();

  const all = await fetchProperties();
  const list = propsForZoneCategory(all, zone, cat);

  return <ZoneCategoryPage lang="es" zone={zone} cat={cat} list={list} />;
}
