import type { Metadata } from "next";
import HomePageClient from "@/components/home/homepageclient";

const SITE_URL = "https://nakmarealty.com";

export const metadata: Metadata = {
  title: "NAKMA Realty — Bienes Raíces de Lujo en Costa Rica",
  description:
    "Casas, terrenos y propiedades de inversión seleccionadas en las costas, valles y bosques de Costa Rica. NAKMA Realty — bienes raíces naturales y refinados.",
  alternates: {
    canonical: "/es",
    languages: {
      en: `${SITE_URL}/`,
      es: `${SITE_URL}/es`,
      "x-default": `${SITE_URL}/`,
    },
  },
  openGraph: {
    type: "website",
    locale: "es_CR",
    url: `${SITE_URL}/es`,
    title: "NAKMA Realty — Bienes Raíces de Lujo en Costa Rica",
    description:
      "Bienes raíces naturales y refinados, arraigados en Costa Rica. Explore casas, terrenos y oportunidades de inversión seleccionadas.",
  },
};

export default function HomeEsPage() {
  return <HomePageClient />;
}
