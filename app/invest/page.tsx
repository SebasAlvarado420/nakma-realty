import type { Metadata } from "next";
import InvestCalculator from "@/components/invest/InvestCalculator";

export const metadata: Metadata = {
  title: "Costa Rica investment calculator",
  description:
    "Estimate the returns of a vacation rental investment in Costa Rica: net yield, monthly cash flow and 5-year value, with real assumptions per zone from NAKMA Realty.",
  alternates: {
    canonical: "/invest",
    languages: {
      en: "https://nakmarealty.com/invest",
      es: "https://nakmarealty.com/es/invertir",
      "x-default": "https://nakmarealty.com/invest",
    },
  },
  robots: { index: true, follow: true },
};

export default function InvestPage() {
  return <InvestCalculator />;
}
