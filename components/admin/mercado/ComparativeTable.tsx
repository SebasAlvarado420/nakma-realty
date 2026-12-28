"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

/** Una fila por zona: los números del mes más reciente para el tipo elegido. */
export type ZoneRow = {
  zone: string;
  label: string;
  pricePerM2: number | null;
  days: number | null;
  active: number | null;
  newListings: number | null;
  ownerShare: number | null;
  discount: number | null;
};

/* ------------------------------- Formateo --------------------------------- */

const nfUsd = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const nfInt = new Intl.NumberFormat("es-CR");
const nfPct = new Intl.NumberFormat("es-CR", { maximumFractionDigits: 1 });

export function fmtUsd0(n: number | null): string {
  return n == null ? "—" : nfUsd.format(n);
}
export function fmtInt(n: number | null): string {
  return n == null ? "—" : nfInt.format(n);
}
export function fmtPct(n: number | null): string {
  return n == null ? "—" : `${nfPct.format(n)} %`;
}
export function fmtDays(n: number | null): string {
  return n == null ? "—" : `${nfInt.format(n)} días`;
}

/* -------------------------------- Columnas -------------------------------- */

type SortKey = keyof ZoneRow;

export const TABLE_COLUMNS: Array<{
  key: SortKey;
  label: string;
  format: (r: ZoneRow) => string;
}> = [
  { key: "label", label: "Zona", format: (r) => r.label },
  { key: "pricePerM2", label: "$/m² mediana", format: (r) => fmtUsd0(r.pricePerM2) },
  { key: "days", label: "Días en mercado", format: (r) => fmtInt(r.days) },
  { key: "active", label: "Activos", format: (r) => fmtInt(r.active) },
  { key: "newListings", label: "Nuevos", format: (r) => fmtInt(r.newListings) },
  { key: "ownerShare", label: "% dueños", format: (r) => fmtPct(r.ownerShare) },
  { key: "discount", label: "Descuento", format: (r) => fmtPct(r.discount) },
];

/* ---------------------------------- Tabla --------------------------------- */

export default function ComparativeTable({ rows }: { rows: ZoneRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("pricePerM2");
  const [asc, setAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      // Los vacíos siempre al final, sin importar la dirección.
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      let cmp: number;
      if (typeof va === "string" && typeof vb === "string") {
        cmp = va.localeCompare(vb, "es");
      } else {
        cmp = Number(va) - Number(vb);
      }
      return asc ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, asc]);

  const toggle = (key: SortKey) => {
    if (key === sortKey) {
      setAsc((v) => !v);
    } else {
      setSortKey(key);
      // Texto empieza ascendente; números, descendente (lo más alto primero).
      setAsc(key === "label");
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[#e6ddc9]">
            {TABLE_COLUMNS.map((c) => {
              const active = c.key === sortKey;
              return (
                <th
                  key={c.key}
                  aria-sort={
                    active ? (asc ? "ascending" : "descending") : undefined
                  }
                  className="px-2 py-2 first:pl-0 last:pr-0"
                >
                  <button
                    type="button"
                    onClick={() => toggle(c.key)}
                    className={`inline-flex items-center gap-1 text-[11.5px] font-semibold uppercase tracking-[0.1em] transition ${
                      active
                        ? "text-[#163126]"
                        : "text-[#5d7268] hover:text-[#163126]"
                    }`}
                  >
                    {c.label}
                    {active ? (
                      asc ? (
                        <ArrowUp className="h-3 w-3 text-[#8b6d3b]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#8b6d3b]" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-40" />
                    )}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr
              key={r.zone}
              className="border-b border-[#f0ece3] last:border-0 hover:bg-[#f7f2e8]/60"
            >
              {TABLE_COLUMNS.map((c, i) => (
                <td
                  key={c.key}
                  className={`px-2 py-2.5 text-[13px] tabular-nums first:pl-0 last:pr-0 ${
                    i === 0
                      ? "font-semibold text-[#163126]"
                      : "text-[#163126]"
                  }`}
                >
                  {c.format(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
