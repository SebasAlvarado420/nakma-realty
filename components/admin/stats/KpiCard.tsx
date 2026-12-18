"use client";

/**
 * Tarjeta KPI del panel de estadísticas.
 * Número grande en tipografía display + label pequeño uppercase.
 */
export default function KpiCard({
  icon: Icon,
  label,
  value,
  loading = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  loading?: boolean;
}) {
  const fmt = new Intl.NumberFormat("es-CR");
  return (
    <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <p className="nakma-body text-[11px] font-medium uppercase tracking-[0.14em] text-[#5d7268]">
          {label}
        </p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f7f2e8] text-[#8b6d3b]">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="nakma-display mt-3 text-[30px] leading-none text-[#163126]">
        {loading ? "…" : fmt.format(value)}
      </p>
    </div>
  );
}
