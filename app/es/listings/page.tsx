import { Suspense } from "react";
import type { Metadata } from "next";
import ListingsExplorer from "@/components/listings/ListingsExplorer";

const SITE_URL = "https://nakmarealty.com";

export const metadata: Metadata = {
  title: "Propiedades — Casas, Terrenos e Inversión en Costa Rica",
  description:
    "Explore el portafolio seleccionado de NAKMA Realty: casas, condominios, terrenos y propiedades comerciales en Guanacaste, Puntarenas, San José y el Pacífico Central.",
  alternates: {
    canonical: "/es/listings",
    languages: {
      en: `${SITE_URL}/listings`,
      es: `${SITE_URL}/es/listings`,
      "x-default": `${SITE_URL}/listings`,
    },
  },
  openGraph: {
    type: "website",
    locale: "es_CR",
    url: `${SITE_URL}/es/listings`,
    title: "Propiedades en Costa Rica · NAKMA Realty",
    description:
      "Casas, terrenos y propiedades de inversión seleccionadas en las costas y valles de Costa Rica.",
  },
};

export default function ListingsEsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--nakma-bg)] px-6 pt-32 lg:px-16">
          <p className="nakma-body text-sm uppercase tracking-[0.28em] text-[var(--nakma-olive)]">
            Cargando…
          </p>
        </div>
      }
    >
      <ListingsExplorer />
    </Suspense>
  );
}
