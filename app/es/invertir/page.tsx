import type { Metadata } from "next";
import InvestCalculator from "@/components/invest/InvestCalculator";

export const metadata: Metadata = {
  title: "Calculadora de inversión en Costa Rica",
  description:
    "Estime el retorno de una inversión en alquiler vacacional en Costa Rica: retorno neto, flujo mensual y valor a 5 años, con supuestos reales por zona de NAKMA Realty.",
  alternates: {
    canonical: "/es/invertir",
    languages: {
      en: "https://nakmarealty.com/invest",
      es: "https://nakmarealty.com/es/invertir",
      "x-default": "https://nakmarealty.com/invest",
    },
  },
  robots: { index: true, follow: true },
};

export default function InvertirPage() {
  return <InvestCalculator forceLang="es" />;
}
