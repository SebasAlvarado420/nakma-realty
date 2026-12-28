// Página programática zona × tipo (server component compartido EN/ES).
import Link from "next/link";
import type { Property } from "@/types/property";
import type { Zone } from "@/data/zones";
import {
  CATEGORIES,
  type Category,
  introText,
  faqs,
  priceStats,
} from "@/lib/seo-pages";
import PropertyCard from "@/components/property/PropertyCard";
import AlertForm from "@/components/forms/AlertForm";

const SITE_URL = "https://nakmarealty.com";
const WA = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "50686060252";

const CAT_TO_ALERT_TYPE: Record<string, string | undefined> = {
  homes: "home",
  condos: "condo",
  lots: "land",
  commercial: "commercial",
  rentals: undefined,
};

export default function ZoneCategoryPage({
  lang,
  zone,
  cat,
  list,
}: {
  lang: "en" | "es";
  zone: Zone;
  cat: Category;
  list: Property[];
}) {
  const es = lang === "es";
  const stats = priceStats(list);
  const intro = introText(lang, zone, cat, stats);
  const faqList = faqs(lang, zone, cat);
  const catName = es ? cat.es : cat.en;
  const h1 = `${catName} ${es ? "en" : "in"} ${zone.name}`;

  const base = es ? `/es/costa-rica/${zone.slug}` : `/costa-rica/${zone.slug}`;
  const path = es ? `${base}/${cat.esSlug}` : `${base}/${cat.enSlug}`;

  const waText = encodeURIComponent(
    es
      ? `Hola, estoy buscando ${catName.toLowerCase()} en ${zone.name}. ¿Me pueden ayudar?`
      : `Hi, I'm looking for ${catName.toLowerCase()} in ${zone.name}. Can you help me?`
  );
  const waHref = `https://wa.me/${WA}?text=${waText}%20${encodeURIComponent(
    `${SITE_URL}${path}?utm_source=whatsapp&utm_medium=zone_page&utm_content=${zone.slug}-${cat.key}`
  )}`;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqList.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: es ? "Inicio" : "Home", item: `${SITE_URL}${es ? "/es" : "/"}` },
      { "@type": "ListItem", position: 2, name: zone.name, item: `${SITE_URL}${base}` },
      { "@type": "ListItem", position: 3, name: catName, item: `${SITE_URL}${path}` },
    ],
  };

  const siblings = CATEGORIES.filter((c) => c.key !== cat.key);

  return (
    <section className="bg-[#f7f2e8] px-6 pb-24 pt-32 md:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="mx-auto max-w-6xl">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="nakma-body text-[12px] text-[#163126]/55">
          <Link href={es ? "/es" : "/"} className="hover:text-[#163126]">
            {es ? "Inicio" : "Home"}
          </Link>
          {" · "}
          <Link href={base} className="hover:text-[#163126]">
            {zone.name}
          </Link>
          {" · "}
          <span className="text-[#163126]">{catName}</span>
        </nav>

        <h1 className="nakma-display mt-4 text-4xl font-semibold text-[#163126] md:text-5xl">
          {h1}
        </h1>

        <div className="mt-6 max-w-3xl space-y-4">
          {intro.map((p, i) => (
            <p key={i} className="nakma-body text-[15px] leading-relaxed text-[#163126]/75">
              {p}
            </p>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="nakma-body inline-flex h-[46px] items-center rounded-full bg-[#163126] px-7 text-[11px] uppercase tracking-[0.24em] text-white transition hover:opacity-90"
          >
            {es ? "Hablar con un asesor" : "Talk to an advisor"}
          </a>
          <span className="nakma-body text-[12.5px] text-[#163126]/55">
            {es ? "Respuesta en minutos en horario hábil" : "We reply in minutes during business hours"}
          </span>
        </div>

        {/* Listings */}
        {list.length > 0 ? (
          <div className="mt-12 grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-[24px] border border-[#163126]/8 bg-white/40 px-6 py-14 text-center">
            <p className="nakma-body text-[15px] text-[#163126]/70">
              {es
                ? "En este momento no hay propiedades activas en esta categoría — cree una alerta y le avisamos apenas entre una."
                : "There are no active properties in this category right now — create an alert and we'll notify you the moment one arrives."}
            </p>
          </div>
        )}

        {/* Alerta */}
        <div className="mt-16">
          <AlertForm defaultZone={zone.slug} defaultType={CAT_TO_ALERT_TYPE[cat.key]} />
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-3xl">
          <h2 className="nakma-display text-2xl font-semibold text-[#163126] md:text-3xl">
            {es ? "Preguntas frecuentes" : "Frequently asked questions"}
          </h2>
          <div className="mt-6 space-y-5">
            {faqList.map((f) => (
              <details
                key={f.q}
                className="group rounded-2xl border border-[#163126]/10 bg-white/60 px-5 py-4"
              >
                <summary className="nakma-body cursor-pointer list-none text-[14.5px] font-semibold text-[#163126]">
                  {f.q}
                </summary>
                <p className="nakma-body mt-2 text-[14px] leading-relaxed text-[#163126]/70">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>

        {/* Enlazado interno */}
        <div className="mt-16">
          <h2 className="nakma-body text-[11px] uppercase tracking-[0.26em] text-[#8b6d3b]">
            {es ? `Más en ${zone.name}` : `More in ${zone.name}`}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {siblings.map((c) => (
              <Link
                key={c.key}
                href={`${base}/${es ? c.esSlug : c.enSlug}`}
                className="nakma-body rounded-full border border-[#163126]/15 bg-white/50 px-4 py-2 text-[12.5px] text-[#163126] transition hover:bg-[#163126] hover:text-white"
              >
                {es ? c.es : c.en}
              </Link>
            ))}
            <Link
              href={base}
              className="nakma-body rounded-full border border-[#163126]/15 bg-white/50 px-4 py-2 text-[12.5px] text-[#163126] transition hover:bg-[#163126] hover:text-white"
            >
              {es ? `Todo ${zone.name}` : `All of ${zone.name}`}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
