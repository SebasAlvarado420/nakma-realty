"use client";

// Fase 5 — prueba social: badge "Vendida/Alquilada en N días".
// Solo se muestra si la propiedad está sold/rented Y tiene listedAt + soldAt
// válidas; si falta cualquiera de las fechas no renderiza nada.
import { BadgeCheck } from "lucide-react";
import type { Property } from "@/types/property";
import { useLang } from "@/lib/i18n";

const COPY = {
  en: {
    sold: (d: number) => `Sold in ${d} ${d === 1 ? "day" : "days"}`,
    rented: (d: number) => `Rented in ${d} ${d === 1 ? "day" : "days"}`,
  },
  es: {
    sold: (d: number) => `Vendida en ${d} ${d === 1 ? "día" : "días"}`,
    rented: (d: number) => `Alquilada en ${d} ${d === 1 ? "día" : "días"}`,
  },
} as const;

const DAY_MS = 86_400_000;

export default function SoldBadge({
  property,
  className,
}: {
  property: Property;
  className?: string;
}) {
  const { lang } = useLang();

  if (property.status !== "sold" && property.status !== "rented") return null;
  if (!property.listedAt || !property.soldAt) return null;

  const listed = new Date(property.listedAt).getTime();
  const sold = new Date(property.soldAt).getTime();
  if (Number.isNaN(listed) || Number.isNaN(sold)) return null;

  const days = Math.max(1, Math.round((sold - listed) / DAY_MS));
  const c = COPY[lang] ?? COPY.en;
  const label = property.status === "sold" ? c.sold(days) : c.rented(days);

  return (
    <span
      className={`nakma-body inline-flex items-center gap-1.5 rounded-full border border-[var(--nakma-olive)]/35 bg-[var(--nakma-olive)]/10 px-3.5 py-1.5 text-[10px] uppercase tracking-[0.22em] text-[var(--nakma-olive)] ${className ?? ""}`}
    >
      <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}
