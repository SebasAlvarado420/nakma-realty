"use client";

// Tarjeta de una candidata del radar en el kanban de Captación.

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  Home,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  PhoneCall,
  TrendingDown,
  UserRound,
  X,
} from "lucide-react";
import type { Profile } from "@/lib/profile";
import {
  advertiserLabel,
  firstPhoto,
  fitReasons,
  fmtUSD,
  m2Delta,
  num,
  scoreTone,
  typeLabel,
  zoneLabel,
  type ProspectProperty,
} from "./types";

export type ProspectAction =
  | "approve"
  | "reject"
  | "assign"
  | "note"
  | "contact"
  | "meeting"
  | "listed"
  | "lost"
  | "message";

function ScoreBar({ label, value }: { label: string; value: number | null }) {
  const v = Math.max(0, Math.min(100, Math.round(num(value) ?? 0)));
  const tone = scoreTone(v);
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5d7268]">
          {label}
        </span>
        <span className={`text-[11px] font-bold ${tone.text}`}>{v}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#eee8da]">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}

export default function ProspectCard({
  prospect: p,
  profiles,
  busy,
  onAction,
}: {
  prospect: ProspectProperty;
  profiles: Profile[];
  busy: boolean;
  onAction: (action: ProspectAction, prospect: ProspectProperty) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const photo = firstPhoto(p);
  const delta = m2Delta(p);
  const reasons = fitReasons(p);
  const assigned = p.assigned_to
    ? profiles.find((pr) => pr.id === p.assigned_to) ?? null
    : null;

  const btnBase =
    "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-semibold transition disabled:opacity-40";
  const primaryBtn = `${btnBase} bg-[#163126] text-white hover:opacity-90`;
  const ghostBtn = `${btnBase} border border-[#e6ddc9] bg-white text-[#5d7268] hover:border-[#163126]/40 hover:text-[#132a20]`;

  // Acciones del menú "⋯" según el estado actual.
  const menuItems: { action: ProspectAction; label: string; icon: React.ReactNode }[] =
    [];
  const add = (action: ProspectAction, label: string, icon: React.ReactNode) =>
    menuItems.push({ action, label, icon });

  add("assign", "Asignar agente", <UserRound className="h-3.5 w-3.5" />);
  add("note", p.notes ? "Editar nota" : "Agregar nota", <Pencil className="h-3.5 w-3.5" />);
  if (p.status === "approved" || p.status === "contacted") {
    add("contact", "Registrar contacto", <PhoneCall className="h-3.5 w-3.5" />);
    add("message", "Mensaje sugerido", <MessageSquareText className="h-3.5 w-3.5" />);
  }
  if (p.status === "approved" || p.status === "contacted") {
    add("meeting", "Agendar cita", <CalendarClock className="h-3.5 w-3.5" />);
  }
  if (p.status === "contacted" || p.status === "meeting") {
    add("listed", "Exclusiva firmada", <Check className="h-3.5 w-3.5" />);
  }
  if (p.status === "approved") {
    add("reject", "Descartar", <X className="h-3.5 w-3.5" />);
  }
  if (p.status === "contacted" || p.status === "meeting") {
    add("lost", "Marcar como perdida", <X className="h-3.5 w-3.5" />);
  }

  function pick(action: ProspectAction) {
    setMenuOpen(false);
    onAction(action, p);
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
      {/* Foto principal */}
      {photo ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={photo}
          alt={p.title ?? "Candidata del radar"}
          loading="lazy"
          className="h-36 w-full object-cover"
        />
      ) : (
        <div className="flex h-36 w-full items-center justify-center bg-gradient-to-br from-[#163126] to-[#132a20]">
          <Home className="h-8 w-8 text-[#d7b56d]/70" />
        </div>
      )}

      <div className="p-4">
        {/* Zona + tipo + anunciante */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#f3ead7] px-2.5 py-0.5 text-[11px] font-semibold text-[#8b6d3b]">
            {zoneLabel(p.zone)}
          </span>
          <span className="rounded-full bg-[#eef1ee] px-2.5 py-0.5 text-[11px] font-medium text-[#5d7268]">
            {typeLabel(p.property_type)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              p.advertiser_type === "owner"
                ? "bg-[#d7b56d]/25 text-[#8b6d3b]"
                : "bg-[#eef1ee] text-[#5d7268]"
            }`}
          >
            {p.advertiser_type === "owner" ? (
              <UserRound className="h-3 w-3" />
            ) : (
              <Building2 className="h-3 w-3" />
            )}
            {advertiserLabel(p.advertiser_type)}
          </span>
        </div>

        <h3 className="nakma-display mt-2 line-clamp-2 text-[15px] font-semibold leading-snug text-[#132a20]">
          {p.title ?? "(Sin título)"}
        </h3>

        {/* Precio y precio/m² vs mediana */}
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[17px] font-bold text-[#163126]">
            {fmtUSD(p.price_usd)}
          </span>
          {delta ? (
            <span
              className={`inline-flex items-center gap-0.5 text-[12px] font-semibold ${
                delta.below ? "text-emerald-700" : "text-[#9ba0a4]"
              }`}
              title={`${fmtUSD(delta.ppm)}/m² · mediana de la zona ${fmtUSD(delta.median)}/m²`}
            >
              {delta.below ? (
                <ArrowDownRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5" />
              )}
              {fmtUSD(delta.ppm)}/m² ({delta.pct > 0 ? "+" : ""}
              {Math.round(delta.pct)}% vs mediana)
            </span>
          ) : num(p.price_per_m2) ? (
            <span className="text-[12px] font-medium text-[#5d7268]">
              {fmtUSD(p.price_per_m2)}/m²
            </span>
          ) : null}
        </div>

        {/* Días en mercado + rebajas */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5d7268]">
          {p.days_on_market !== null && (
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3.5 w-3.5 text-[#8b6d3b]" />
              {p.days_on_market} {p.days_on_market === 1 ? "día" : "días"} en mercado
            </span>
          )}
          {(p.price_drops ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <TrendingDown className="h-3.5 w-3.5" />
              {p.price_drops} {p.price_drops === 1 ? "rebaja" : "rebajas"}
            </span>
          )}
        </div>

        {/* Puntajes */}
        <div className="mt-3 space-y-2">
          <ScoreBar label="Motivación" value={p.motivation_score} />
          <ScoreBar label="Afinidad NAKMA" value={p.fit_score} />
        </div>

        {/* Razones de afinidad (colapsable) */}
        {reasons.length > 0 && (
          <details className="group mt-2.5">
            <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-semibold text-[#8b6d3b] [&::-webkit-details-marker]:hidden">
              <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
              Por qué calza ({reasons.length})
            </summary>
            <ul className="mt-1.5 space-y-1 pl-1">
              {reasons.map((r, i) => (
                <li key={i} className="flex gap-1.5 text-[12px] text-[#5d7268]">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#d7b56d]" />
                  {r}
                </li>
              ))}
            </ul>
          </details>
        )}

        {/* Nota y agente asignado */}
        {p.notes && (
          <p className="mt-2.5 rounded-xl bg-[#f7f2e8] px-3 py-2 text-[12px] leading-relaxed text-[#5d7268]">
            {p.notes}
          </p>
        )}
        {assigned && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#132a20]">
            <UserRound className="h-3.5 w-3.5 text-[#8b6d3b]" />
            {assigned.full_name}
          </p>
        )}

        {p.source_url && (
          <a
            href={p.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[#163126] underline-offset-2 hover:underline"
          >
            Ver anuncio original <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {/* Acciones */}
        <div className="mt-3.5 flex items-center gap-2 border-t border-[#f0e9da] pt-3">
          {p.status === "new" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => pick("approve")}
                className={`${primaryBtn} flex-1`}
              >
                <Check className="h-3.5 w-3.5" /> Aprobar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => pick("reject")}
                className={`${ghostBtn} flex-1`}
              >
                <X className="h-3.5 w-3.5" /> Descartar
              </button>
            </>
          )}
          {p.status === "approved" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => pick("message")}
              className={`${primaryBtn} flex-1`}
            >
              <MessageSquareText className="h-3.5 w-3.5" /> Mensaje sugerido
            </button>
          )}
          {p.status === "contacted" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => pick("meeting")}
              className={`${primaryBtn} flex-1`}
            >
              <CalendarClock className="h-3.5 w-3.5" /> Agendar cita
            </button>
          )}
          {p.status === "meeting" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => pick("listed")}
              className={`${primaryBtn} flex-1`}
            >
              <Check className="h-3.5 w-3.5" /> Exclusiva firmada
            </button>
          )}
          {p.status === "listed" && (
            <span className="flex-1 text-center text-[12px] font-semibold text-emerald-700">
              En cartera NAKMA
            </span>
          )}

          {/* Menú de más acciones */}
          <div className="relative">
            <button
              type="button"
              disabled={busy}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Más acciones"
              aria-expanded={menuOpen}
              className={`${ghostBtn} px-2.5`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Cerrar menú"
                  tabIndex={-1}
                  className="fixed inset-0 z-10 cursor-default"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 bottom-full z-20 mb-2 w-52 overflow-hidden rounded-xl border border-[#e6ddc9] bg-white py-1 shadow-[0_16px_40px_rgba(19,42,32,0.18)]">
                  {menuItems.map((item) => (
                    <button
                      key={item.action}
                      type="button"
                      onClick={() => pick(item.action)}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-[13px] text-[#132a20] transition hover:bg-[#f7f2e8]"
                    >
                      <span className="text-[#8b6d3b]">{item.icon}</span>
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
