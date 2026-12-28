"use client";

import MonthBarChart, {
  type MonthPoint,
} from "@/components/admin/mercado/MonthBarChart";
import {
  TABLE_COLUMNS,
  type ZoneRow,
} from "@/components/admin/mercado/ComparativeTable";

export type ReportChart = {
  title: string;
  points: MonthPoint[];
  format: (n: number) => string;
  primaryLabel?: string;
  secondaryLabel?: string;
};

/**
 * Informe imprimible del módulo Mercado.
 *
 * "Exportar informe" llama window.print(): el CSS @media print de la página
 * esconde el panel (sidebar, filtros, etc.) y deja visible solo este bloque,
 * con encabezado de marca NAKMA. Desde el diálogo de impresión del navegador
 * la persona elige "Guardar como PDF" — no hace falta ninguna librería.
 */
export default function PrintReport({
  monthLabel,
  typeLabel,
  zoneLabel,
  rows,
  charts,
}: {
  monthLabel: string;
  typeLabel: string;
  zoneLabel: string;
  rows: ZoneRow[];
  charts: ReportChart[];
}) {
  // Tabla estática (sin ordenamiento interactivo): $/m² de mayor a menor.
  const sorted = [...rows].sort(
    (a, b) => (b.pricePerM2 ?? -1) - (a.pricePerM2 ?? -1)
  );

  return (
    <div id="informe-mercado" className="hidden bg-white p-8 print:block">
      {/* Encabezado de marca */}
      <div className="flex items-end justify-between border-b-2 border-[#163126] pb-4">
        <div>
          <p className="nakma-display text-[26px] tracking-[0.3em] text-[#163126]">
            NAKMA
            <span className="ml-2 text-[13px] tracking-[0.2em] text-[#8b6d3b]">
              REALTY
            </span>
          </p>
          <p className="nakma-body mt-1 text-[15px] text-[#163126]">
            Informe de precios por zona · {monthLabel}
          </p>
        </div>
        <p className="text-[12px] text-[#5d7268]">
          Tipo de propiedad: <strong className="text-[#163126]">{typeLabel}</strong>
        </p>
      </div>

      {/* Tabla comparativa del mes más reciente */}
      <h2 className="nakma-body mt-6 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
        Comparativo por zona — {monthLabel}
      </h2>
      <table className="mt-3 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#163126]">
            {TABLE_COLUMNS.map((c) => (
              <th
                key={c.key}
                className="px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5d7268] first:pl-0 last:pr-0"
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.zone} className="border-b border-[#e6ddc9]">
              {TABLE_COLUMNS.map((c, i) => (
                <td
                  key={c.key}
                  className={`px-2 py-1.5 text-[12px] tabular-nums text-[#163126] first:pl-0 last:pr-0 ${
                    i === 0 ? "font-semibold" : ""
                  }`}
                >
                  {c.format(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tendencias de la zona seleccionada */}
      <h2 className="nakma-body mt-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
        Tendencia · {zoneLabel} — últimos 12 meses
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6">
        {charts.map((ch) => (
          <div key={ch.title} className="break-inside-avoid">
            <p className="text-[11.5px] font-semibold text-[#163126]">
              {ch.title}
            </p>
            <div className="mt-2">
              <MonthBarChart
                points={ch.points}
                format={ch.format}
                primaryLabel={ch.primaryLabel}
                secondaryLabel={ch.secondaryLabel}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Pie */}
      <p className="mt-10 border-t border-[#e6ddc9] pt-3 text-center text-[11px] text-[#5d7268]">
        NAKMA Realty · nakmarealty.com · info@nakmarealty.com
      </p>
    </div>
  );
}
