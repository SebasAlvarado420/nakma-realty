"use client";

// Vista de tabla del módulo de Captación: todas las candidatas filtradas.

import { ArrowDownRight, ArrowUpRight, ExternalLink } from "lucide-react";
import type { Profile } from "@/lib/profile";
import {
  advertiserLabel,
  fmtUSD,
  m2Delta,
  num,
  scoreTone,
  typeLabel,
  zoneLabel,
  STATUS_META,
  STATUS_SINGULAR,
  type ProspectProperty,
} from "./types";

function ScorePill({ value }: { value: number | null }) {
  const v = Math.max(0, Math.min(100, Math.round(num(value) ?? 0)));
  const tone = scoreTone(v);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-1.5 w-10 overflow-hidden rounded-full bg-[#eee8da]">
        <span
          className={`block h-full rounded-full ${tone.bar}`}
          style={{ width: `${v}%` }}
        />
      </span>
      <span className={`text-[12px] font-bold ${tone.text}`}>{v}</span>
    </span>
  );
}

export default function ProspectTable({
  prospects,
  profiles,
}: {
  prospects: ProspectProperty[];
  profiles: Profile[];
}) {
  const th =
    "px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5d7268] whitespace-nowrap";
  const td = "px-3.5 py-3 text-[13px] text-[#132a20] align-middle";

  return (
    <div className="mt-8 overflow-x-auto rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
      <table className="w-full min-w-[980px] border-collapse">
        <thead>
          <tr className="border-b border-[#e6ddc9] bg-[#f7f2e8]/70">
            <th className={th}>Título</th>
            <th className={th}>Zona</th>
            <th className={th}>Precio</th>
            <th className={th}>$/m² vs mediana</th>
            <th className={th}>Días</th>
            <th className={th}>Rebajas</th>
            <th className={th}>Anunciante</th>
            <th className={th}>Motivación</th>
            <th className={th}>Afinidad</th>
            <th className={th}>Estado</th>
            <th className={th}>Agente</th>
          </tr>
        </thead>
        <tbody>
          {prospects.map((p) => {
            const delta = m2Delta(p);
            const assigned = p.assigned_to
              ? profiles.find((pr) => pr.id === p.assigned_to) ?? null
              : null;
            return (
              <tr
                key={p.id}
                className="border-b border-[#f0e9da] last:border-b-0 hover:bg-[#f7f2e8]/40"
              >
                <td className={`${td} max-w-[280px]`}>
                  <span className="line-clamp-2 font-medium">
                    {p.title ?? "(Sin título)"}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-[11px] text-[#9ba0a4]">
                    {typeLabel(p.property_type)}
                    {p.source_url && (
                      <a
                        href={p.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[#8b6d3b] hover:underline"
                      >
                        Anuncio <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </span>
                </td>
                <td className={`${td} whitespace-nowrap`}>{zoneLabel(p.zone)}</td>
                <td className={`${td} whitespace-nowrap font-semibold`}>
                  {fmtUSD(p.price_usd)}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {delta ? (
                    <span
                      className={`inline-flex items-center gap-0.5 font-semibold ${
                        delta.below ? "text-emerald-700" : "text-[#9ba0a4]"
                      }`}
                    >
                      {delta.below ? (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      )}
                      {fmtUSD(delta.ppm)} ({delta.pct > 0 ? "+" : ""}
                      {Math.round(delta.pct)}%)
                    </span>
                  ) : num(p.price_per_m2) ? (
                    fmtUSD(p.price_per_m2)
                  ) : (
                    "—"
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {p.days_on_market ?? "—"}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {(p.price_drops ?? 0) > 0 ? (
                    <span className="font-semibold text-emerald-700">
                      {p.price_drops}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      p.advertiser_type === "owner"
                        ? "bg-[#d7b56d]/25 text-[#8b6d3b]"
                        : "bg-[#eef1ee] text-[#5d7268]"
                    }`}
                  >
                    {advertiserLabel(p.advertiser_type)}
                  </span>
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <ScorePill value={p.motivation_score} />
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <ScorePill value={p.fit_score} />
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_META[p.status].chip}`}
                  >
                    {STATUS_SINGULAR[p.status]}
                  </span>
                </td>
                <td className={`${td} whitespace-nowrap text-[#5d7268]`}>
                  {assigned ? assigned.full_name : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
