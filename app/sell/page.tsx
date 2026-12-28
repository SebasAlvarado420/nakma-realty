import type { Metadata } from "next";
import SellWizard from "@/components/sell/SellWizard";

export const metadata: Metadata = {
  title: "Sell your property in Costa Rica",
  description:
    "Find out how much your Costa Rica property is worth. Request a free, confidential price report from NAKMA Realty — based on real market data, no commitment.",
  alternates: {
    canonical: "/sell",
    languages: {
      en: "https://nakmarealty.com/sell",
      es: "https://nakmarealty.com/es/vender",
      "x-default": "https://nakmarealty.com/sell",
    },
  },
  robots: { index: true, follow: true },
};

export default function SellPage() {
  return <SellWizard />;
}
