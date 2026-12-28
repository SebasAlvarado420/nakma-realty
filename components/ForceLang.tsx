"use client";

// Fuerza el idioma del contexto bajo el árbol /es (rutas SEO en español)
// y sincroniza el atributo lang del documento.
import { useEffect } from "react";
import { useLang } from "@/lib/i18n";

export default function ForceLang({ lang }: { lang: "en" | "es" }) {
  const { lang: current, setLang } = useLang();

  useEffect(() => {
    if (current !== lang) setLang(lang);
    try {
      document.documentElement.lang = lang;
    } catch {
      /* ignore */
    }
    return () => {
      try {
        document.documentElement.lang = "en";
      } catch {
        /* ignore */
      }
    };
  }, [lang, current, setLang]);

  return null;
}
