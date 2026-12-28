"use client";

// "Lo que dicen nuestros clientes" — testimonios reales desde Supabase.
// No renderiza nada si aún no hay testimonios cargados (sin placeholders
// falsos: el marcado Review solo existe con reseñas reales).
import { useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";

type Testimonial = {
  id: string;
  name: string;
  country: string | null;
  text_en: string;
  text_es: string;
  photo_url: string | null;
  property_code: string | null;
};

const COPY = {
  en: { eyebrow: "Client Stories", title: "What our clients say" },
  es: { eyebrow: "Historias de Clientes", title: "Lo que dicen nuestros clientes" },
} as const;

export default function TestimonialsSection() {
  const { lang } = useLang();
  const [items, setItems] = useState<Testimonial[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("testimonials")
      .select("id,name,country,text_en,text_es,photo_url,property_code")
      .eq("visible", true)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => setItems((data as Testimonial[]) ?? []));
  }, []);

  if (items.length === 0) return null;
  const c = COPY[lang] ?? COPY.en;

  const reviewLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": "https://nakmarealty.com/#agency",
    review: items.map((t) => ({
      "@type": "Review",
      author: { "@type": "Person", name: t.name },
      reviewBody: t.text_en,
    })),
  };

  return (
    <section className="bg-[var(--nakma-cream,#f7f2e8)] px-6 py-20 md:px-10 md:py-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewLd) }}
      />
      <div className="mx-auto max-w-6xl">
        <p className="nakma-body text-center text-[11px] uppercase tracking-[0.3em] text-[var(--nakma-olive,#8b6d3b)]">
          {c.eyebrow}
        </p>
        <h2 className="nakma-display mt-3 text-center text-3xl font-semibold text-[var(--nakma-dark,#163126)] md:text-4xl">
          {c.title}
        </h2>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <figure
              key={t.id}
              className="flex flex-col rounded-[24px] border border-[var(--nakma-dark,#163126)]/8 bg-white/70 p-7"
            >
              <Quote className="h-6 w-6 text-[var(--nakma-olive,#8b6d3b)]/60" />
              <blockquote className="nakma-body mt-4 flex-1 text-[14.5px] leading-relaxed text-[var(--nakma-dark,#163126)]/80">
                “{lang === "es" ? t.text_es : t.text_en}”
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                {t.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={t.photo_url}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--nakma-dark,#163126)] text-[13px] font-semibold text-[#d7b56d]">
                    {t.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="nakma-body text-[13.5px] font-semibold text-[var(--nakma-dark,#163126)]">
                    {t.name}
                  </p>
                  {t.country && (
                    <p className="nakma-body text-[12px] text-[var(--nakma-dark,#163126)]/55">
                      {t.country}
                    </p>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
