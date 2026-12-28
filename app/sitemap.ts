import type { MetadataRoute } from "next";
import { fetchProperties } from "@/lib/properties-api";
import { zones } from "@/data/zones";
import { CATEGORIES, propsForZoneCategory } from "@/lib/seo-pages";

const BASE = "https://nakmarealty.com";

// Regenerate hourly so newly published listings appear without a redeploy.
export const revalidate = 3600;

function withLangs(enPath: string, esPath: string) {
  return {
    languages: { en: `${BASE}${enPath}`, es: `${BASE}${esPath}` },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      alternates: withLangs("/", "/es"),
    },
    {
      url: `${BASE}/es`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: withLangs("/", "/es"),
    },
    {
      url: `${BASE}/listings`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
      alternates: withLangs("/listings", "/es/listings"),
    },
    {
      url: `${BASE}/es/listings`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
      alternates: withLangs("/listings", "/es/listings"),
    },
    { url: `${BASE}/about-us`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/our-team`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/contact-us`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    {
      url: `${BASE}/sell`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: withLangs("/sell", "/es/vender"),
    },
    {
      url: `${BASE}/es/vender`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.75,
      alternates: withLangs("/sell", "/es/vender"),
    },
    {
      url: `${BASE}/invest`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: withLangs("/invest", "/es/invertir"),
    },
    {
      url: `${BASE}/es/invertir`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.75,
      alternates: withLangs("/invest", "/es/invertir"),
    },
    ...zones.flatMap((z) => [
      {
        url: `${BASE}/costa-rica/${z.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.75,
        alternates: withLangs(`/costa-rica/${z.slug}`, `/es/costa-rica/${z.slug}`),
      },
      {
        url: `${BASE}/es/costa-rica/${z.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
        alternates: withLangs(`/costa-rica/${z.slug}`, `/es/costa-rica/${z.slug}`),
      },
    ]),
  ];

  // Listings + páginas programáticas zona × tipo (solo combos con inventario).
  let listingRoutes: MetadataRoute.Sitemap = [];
  let programmaticRoutes: MetadataRoute.Sitemap = [];
  try {
    const props = await fetchProperties();
    const active = props.filter((p) => !p.archived && p.slug);

    listingRoutes = active.flatMap((p) => [
      {
        url: `${BASE}/listings/${p.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        alternates: withLangs(`/listings/${p.slug}`, `/es/listings/${p.slug}`),
      },
      {
        url: `${BASE}/es/listings/${p.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.75,
        alternates: withLangs(`/listings/${p.slug}`, `/es/listings/${p.slug}`),
      },
    ]);

    programmaticRoutes = zones.flatMap((z) =>
      CATEGORIES.flatMap((c) => {
        const count = propsForZoneCategory(props, z, c).length;
        if (count === 0) return []; // combos vacíos: noindex y fuera del sitemap
        const enPath = `/costa-rica/${z.slug}/${c.enSlug}`;
        const esPath = `/es/costa-rica/${z.slug}/${c.esSlug}`;
        return [
          {
            url: `${BASE}${enPath}`,
            lastModified: now,
            changeFrequency: "daily" as const,
            priority: 0.8,
            alternates: withLangs(enPath, esPath),
          },
          {
            url: `${BASE}${esPath}`,
            lastModified: now,
            changeFrequency: "daily" as const,
            priority: 0.75,
            alternates: withLangs(enPath, esPath),
          },
        ];
      })
    );
  } catch {
    listingRoutes = [];
    programmaticRoutes = [];
  }

  return [...staticRoutes, ...listingRoutes, ...programmaticRoutes];
}
