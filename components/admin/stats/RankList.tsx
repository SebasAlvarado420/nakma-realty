"use client";

import type { ReactNode } from "react";

export type RankItem = {
  key: string;
  label: ReactNode;
  /** Texto accesible/para tooltip cuando label es un nodo compuesto. */
  titleText?: string;
  n: number;
};

/**
 * Lista de ranking: label + número a la derecha + barrita horizontal
 * proporcional al primer elemento (el máximo).
 */
export default function RankList({
  title,
  items,
  emptyText = "Sin datos en este rango.",
}: {
  title: string;
  items: RankItem[];
  emptyText?: string;
}) {
  const fmt = new Intl.NumberFormat("es-CR");
  const max = Math.max(1, items[0]?.n ?? 0);

  return (
    <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
      <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
        {title}
      </h2>
      <div className="mt-4 space-y-3">
        {items.length === 0 && (
          <p className="text-[13px] text-[#5d7268]">{emptyText}</p>
        )}
        {items.map((it) => (
          <div key={it.key} title={it.titleText}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 flex-1 truncate text-[13px] text-[#163126]">
                {it.label}
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#163126]">
                {fmt.format(it.n)}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#e6ddc9]">
              <div
                className="h-full rounded-full bg-[#8b6d3b]"
                style={{ width: `${Math.min(100, (it.n / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
