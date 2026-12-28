// Árbol /es — versiones en español indexables (hreflang) del sitio.
// Fuerza el contexto de idioma a español para todos los componentes cliente.
import type { Metadata } from "next";
import ForceLang from "@/components/ForceLang";

export const metadata: Metadata = {
  openGraph: { locale: "es_CR", alternateLocale: ["en_US"] },
};

export default function EsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ForceLang lang="es" />
      {children}
    </>
  );
}
