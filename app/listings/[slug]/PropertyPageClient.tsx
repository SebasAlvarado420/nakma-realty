"use client";

import { useParams } from "next/navigation";
import type { Property } from "@/types/property";
import { useProperties } from "@/lib/propertiescontext";
import { useLang } from "@/lib/i18n";
import { getAgent } from "@/data/team";
import PropertyDetailLX from "@/components/property/PropertyDetailLX";

/**
 * La ficha llega renderizada desde el servidor (initialProperty/initialRelated,
 * calculados en page.tsx) para que Google y las vistas previas reciban el
 * contenido real en el HTML inicial. El contexto del cliente solo refresca
 * después (ediciones del admin en vivo).
 */
export default function PropertyPageClient({
  initialProperty = null,
  initialRelated = [],
}: {
  initialProperty?: Property | null;
  initialRelated?: Property[];
}) {
  const params = useParams();
  const { properties } = useProperties();
  const { t } = useLang();

  const slug =
    typeof params.slug === "string"
      ? params.slug
      : (initialProperty?.slug ?? "");

  // El contexto (si ya cargó) manda; el prop del servidor es el punto de partida.
  const fromContext = properties.find((item) => item.slug === slug);
  const property = fromContext ?? initialProperty;

  if (!property) {
    // Solo se ve si el servidor no encontró la propiedad Y el contexto tampoco
    // (la página del servidor ya respondió 404 real con notFound()).
    return (
      <section className="flex min-h-screen items-center justify-center px-6 pt-32 pb-20">
        <div className="text-center">
          <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[var(--nakma-olive)]">
            {t("listings.notFoundEyebrow")}
          </p>
          <h1 className="nakma-display mt-4 text-4xl text-[var(--nakma-dark)]">
            {t("listings.notFoundTitle")}
          </h1>
          <p className="nakma-body mt-4 text-[var(--nakma-dark)]/60">
            {t("listings.notFoundBody")}
          </p>
        </div>
      </section>
    );
  }

  const agent = getAgent(property.agentId);

  // Related: con el contexto cargado se recalculan en vivo; si no, los del servidor.
  const pool = fromContext ? properties : [];
  const sameProvince = pool.filter(
    (p) => p.id !== property.id && p.province === property.province
  );
  const others = pool.filter(
    (p) => p.id !== property.id && p.province !== property.province
  );
  const related =
    pool.length > 0
      ? [...sameProvince, ...others].slice(0, 3)
      : initialRelated.slice(0, 3);

  return <PropertyDetailLX property={property} agent={agent} related={related} />;
}
