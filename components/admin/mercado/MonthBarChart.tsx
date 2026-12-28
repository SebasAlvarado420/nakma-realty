"use client";

/**
 * Gráfico de barras mensuales hecho solo con divs (mismo espíritu que
 * components/admin/stats/DailyBarChart, pero con meses y valores con unidad:
 * $/m², días, porcentajes…). Soporta una serie secundaria opcional
 * (p. ej. anuncios activos vs nuevos) como barras agrupadas.
 */

export type MonthPoint = {
  /** "YYYY-MM-DD" (primer día del mes). */
  month: string;
  value: number | null;
  secondary?: number | null;
};

const MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/** "2026-12-01" → "dic 26" (sin Date: evita corrimientos de zona horaria). */
export function monthShortEs(month: string): string {
  const parts = month.split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!y || !m || m < 1 || m > 12) return month;
  return `${MONTHS_ES[m - 1]} ${String(y).slice(2)}`;
}

function Bar({
  pct,
  hasValue,
  dark,
}: {
  pct: number;
  hasValue: boolean;
  dark?: boolean;
}) {
  return (
    <div
      className={`w-full rounded-t-[4px] transition-colors duration-150 ${
        hasValue
          ? dark
            ? "bg-[#163126] group-hover:bg-[#8b6d3b]"
            : "bg-[#8b6d3b] group-hover:bg-[#163126]"
          : "bg-[#e6ddc9]"
      }`}
      style={{ height: hasValue ? `${Math.max(3, pct)}%` : "3px" }}
    />
  );
}

export default function MonthBarChart({
  points,
  format,
  primaryLabel,
  secondaryLabel,
  ariaLabel,
}: {
  points: MonthPoint[];
  /** Cómo mostrar cada valor en el tooltip (ej. "$1 250", "34 días"). */
  format: (n: number) => string;
  /** Leyenda de la serie principal (solo si hay serie secundaria). */
  primaryLabel?: string;
  /** Leyenda de la serie secundaria (activa las barras agrupadas). */
  secondaryLabel?: string;
  ariaLabel?: string;
}) {
  const hasSecondary =
    secondaryLabel != null && points.some((p) => p.secondary != null);
  const max = Math.max(
    1,
    ...points.flatMap((p) => [p.value ?? 0, hasSecondary ? (p.secondary ?? 0) : 0])
  );
  // Etiquetas de mes: todas si caben, cada 2 si son muchas (móvil).
  const step = points.length > 8 ? 2 : 1;

  if (points.length === 0) {
    return (
      <p className="py-8 text-center text-[13px] text-[#5d7268]">
        Sin datos para esta zona y tipo.
      </p>
    );
  }

  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="flex h-36 items-end gap-[4px]">
        {points.map((p) => {
          const label = monthShortEs(p.month);
          const vTxt = p.value == null ? "sin dato" : format(p.value);
          const sTxt =
            !hasSecondary || p.secondary == null ? null : format(p.secondary);
          const title = hasSecondary
            ? `${label} — ${primaryLabel ?? ""}: ${vTxt}${
                sTxt ? ` · ${secondaryLabel}: ${sTxt}` : ""
              }`
            : `${label}: ${vTxt}`;
          return (
            <div
              key={p.month}
              className="group flex h-full flex-1 items-end gap-[2px]"
              title={title}
            >
              <Bar
                pct={((p.value ?? 0) / max) * 100}
                hasValue={p.value != null}
              />
              {hasSecondary && (
                <Bar
                  pct={((p.secondary ?? 0) / max) * 100}
                  hasValue={p.secondary != null}
                  dark
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[4px]" aria-hidden="true">
        {points.map((p, i) => (
          <div
            key={p.month}
            className="flex-1 whitespace-nowrap text-center text-[10px] tabular-nums text-[#5d7268]"
          >
            {i % step === 0 ? monthShortEs(p.month) : " "}
          </div>
        ))}
      </div>
      {hasSecondary && (
        <div className="mt-3 flex items-center gap-4 text-[11px] text-[#5d7268]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#8b6d3b]" />
            {primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#163126]" />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  );
}
