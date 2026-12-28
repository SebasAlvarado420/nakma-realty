import type { Metadata } from "next";
import SellWizard from "@/components/sell/SellWizard";

export const metadata: Metadata = {
  title: "Venda su propiedad en Costa Rica",
  description:
    "Descubra cuánto vale su propiedad en Costa Rica. Solicite un informe de precio gratuito y confidencial de NAKMA Realty — con datos reales del mercado y sin compromiso.",
  alternates: {
    canonical: "/es/vender",
    languages: {
      en: "https://nakmarealty.com/sell",
      es: "https://nakmarealty.com/es/vender",
      "x-default": "https://nakmarealty.com/sell",
    },
  },
  robots: { index: true, follow: true },
};

export default function VenderPage() {
  return <SellWizard forceLang="es" />;
}
