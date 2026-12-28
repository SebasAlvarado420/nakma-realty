"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { BLUR_DATA_URL } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { trackLead } from "@/lib/track";
import HomeLeadForm from "@/components/forms/HomeLeadForm";

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "50686060252";

export default function CTASection() {
  const { lang, t } = useLang();

  // CTA primario: WhatsApp con texto pre-llenado y atribución (UTM en el link
  // citado, para que el primer toque quede registrado al volver al sitio).
  const waText =
    lang === "es"
      ? "Hola, quiero explorar propiedades en Costa Rica — https://nakmarealty.com?utm_source=whatsapp&utm_medium=home_cta"
      : "Hi, I'd like to explore properties in Costa Rica — https://nakmarealty.com?utm_source=whatsapp&utm_medium=home_cta";
  const waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

  // Rotating NAKMA-flavoured phrases (in the earth accent colour).
  const phrases = useMemo(
    () =>
      lang === "es"
        ? [
            "conectada a la tierra.",
            "con raíces en la naturaleza.",
            "parte del paisaje.",
            "como en casa.",
            "realmente tuya.",
          ]
        : [
            "connected to the land.",
            "rooted in nature.",
            "part of the landscape.",
            "like home.",
            "truly yours.",
          ],
    [lang]
  );
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setIndex((i) => (i + 1) % phrases.length), 2200);
    return () => clearTimeout(id);
  }, [index, phrases.length]);

  return (
    <section className="relative overflow-hidden bg-[var(--nakma-bg)] px-4 py-24 lg:py-36">
      {/* Background image with overlay */}
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=1800&q=75"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-center"
          style={{ opacity: 0.12 }}
          placeholder="blur"
          blurDataURL={BLUR_DATA_URL}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--nakma-bg)] via-transparent to-[var(--nakma-bg)]" />
      </div>

      <div className="relative mx-auto max-w-4xl text-center">
        <p className="nakma-body text-[10px] uppercase tracking-[0.46em] text-[var(--nakma-olive)]">
          {t("cta.eyebrow")}
        </p>

        <h2 className="nakma-display mx-auto mt-6 max-w-4xl px-2 text-[30px] leading-[1.08] tracking-[-0.03em] text-[var(--nakma-dark)] md:text-[44px] lg:text-[52px]">
          <span className="block">
            {lang === "es"
              ? "Encuentra una propiedad que se sienta"
              : "Find a property that feels"}
          </span>
          <span className="relative flex w-full justify-center overflow-hidden pb-3 pt-1 md:pb-4">
            &nbsp;
            {phrases.map((phrase, i) => (
              <motion.span
                key={i}
                className="absolute whitespace-nowrap text-[var(--nakma-earth)]"
                initial={{ opacity: 0, y: -120 }}
                transition={{ type: "spring", stiffness: 50 }}
                animate={
                  index === i
                    ? { y: 0, opacity: 1 }
                    : { y: index > i ? -150 : 150, opacity: 0 }
                }
              >
                {phrase}
              </motion.span>
            ))}
          </span>
        </h2>

        <p className="nakma-body mx-auto mt-6 max-w-md text-[15px] leading-relaxed text-[var(--nakma-dark)]/60">
          {lang === "es"
            ? "Ya sea que busques un refugio privado, una oportunidad de inversión o tu primer hogar en Costa Rica, nuestro equipo está aquí para guiarte."
            : "Whether you're looking for a private retreat, an investment opportunity, or your first home in Costa Rica, our team is here to guide you."}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackLead({ lang, origin: "home-cta" })}
            className="nakma-body inline-flex h-[56px] items-center gap-3 rounded-full bg-[var(--nakma-dark)] px-9 text-[12px] uppercase tracking-[0.28em] text-white shadow-[0_12px_40px_rgba(22,17,13,0.18)] transition-all hover:opacity-88 hover:-translate-y-0.5"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-[18px] w-[18px]"
              aria-hidden="true"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.297-.497.1-.198.05-.371-.025-.52-.074-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.511-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.884 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
            </svg>
            {lang === "es" ? "Hablar por WhatsApp" : "Chat on WhatsApp"}
          </a>
        </div>

        {/* Formulario corto de lead (lead_type buyer, source home) */}
        <HomeLeadForm />

        <p className="nakma-body mt-12 text-[11px] uppercase tracking-[0.32em] text-[var(--nakma-dark)]/38">
          {lang === "es"
            ? "Con raíces en Costa Rica · Curado con intención"
            : "Rooted in Costa Rica · Curated with intention"}
        </p>
      </div>
    </section>
  );
}
