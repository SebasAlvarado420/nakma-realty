"use client";

// Banner de consentimiento sobrio, EN/ES, con Consent Mode v2.
// Sin elección previa: los tags corren en modo denegado hasta que acepte.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { getConsent, setConsent } from "@/lib/consent";

const COPY = {
  en: {
    text: "We use cookies to understand how visitors use our site and to improve your experience. You can accept or continue with essential cookies only.",
    accept: "Accept",
    essential: "Essentials only",
    privacy: "Privacy policy",
  },
  es: {
    text: "Usamos cookies para entender cómo se usa el sitio y mejorar su experiencia. Puede aceptarlas o continuar solo con las esenciales.",
    accept: "Aceptar",
    essential: "Solo esenciales",
    privacy: "Política de privacidad",
  },
} as const;

export default function ConsentBanner() {
  const { lang } = useLang();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!getConsent());
  }, []);

  if (!visible) return null;
  const c = COPY[lang] ?? COPY.en;

  const choose = (choice: "granted" | "essential") => {
    setConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={c.privacy}
      className="fixed inset-x-0 bottom-0 z-[90] px-4 pb-4 sm:px-6"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-[var(--nakma-dark)]/12 bg-white/97 p-5 shadow-[0_12px_40px_rgba(22,17,13,0.18)] backdrop-blur sm:flex-row sm:items-center">
        <p className="nakma-body flex-1 text-[13px] leading-relaxed text-[var(--nakma-dark)]/80">
          {c.text}{" "}
          <Link
            href="/privacy"
            className="underline underline-offset-2 hover:text-[var(--nakma-dark)]"
          >
            {c.privacy}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => choose("essential")}
            className="nakma-body rounded-full border border-[var(--nakma-dark)]/22 px-4 py-2.5 text-[12px] font-medium text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
          >
            {c.essential}
          </button>
          <button
            type="button"
            onClick={() => choose("granted")}
            className="nakma-body rounded-full bg-[var(--nakma-dark)] px-5 py-2.5 text-[12px] font-semibold text-white transition hover:opacity-90"
          >
            {c.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
