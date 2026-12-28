"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  MessageCircle,
  FileText,
  MousePointerClick,
  Monitor,
  Smartphone,
  Tablet,
  StickyNote,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
  Phone,
  CalendarClock,
  Wallet,
  Timer,
  Target,
  CreditCard,
  Megaphone,
} from "lucide-react";
import type { Profile } from "@/lib/profile";

export type LeadStatus =
  | "nuevo"
  | "contactado"
  | "en_proceso"
  | "cerrado"
  | "descartado";

export type LeadType =
  | "whatsapp_click"
  | "buyer"
  | "seller"
  | "contact"
  | "alert"
  | "schedule";

export type Lead = {
  id: string;
  created_at: string;
  source: "whatsapp" | "form" | "other";
  property_code: string | null;
  property_title: string | null;
  property_slug: string | null;
  visitor_id: string | null;
  country: string | null;
  device: "mobile" | "desktop" | "tablet" | null;
  lang: string | null;
  status: LeadStatus;
  assigned_to: string | null;
  notes: string | null;
  // —— Leads v2 (formularios del sitio) ——
  lead_type: LeadType | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  message: string | null;
  budget_range: string | null;
  timeline: string | null;
  payment: string | null;
  purpose: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer: string | null;
  landing_page: string | null;
  consent_at: string | null;
  score: number | null;
  payload: Record<string, unknown> | null;
};

export const STATUS_META: Record<
  LeadStatus,
  { label: string; cls: string }
> = {
  nuevo: { label: "Nuevo", cls: "bg-[#efe6d4] text-[#8b6d3b]" },
  contactado: { label: "Contactado", cls: "bg-slate-100 text-slate-600" },
  en_proceso: { label: "En proceso", cls: "bg-[#e3ede6] text-[#163126]" },
  cerrado: { label: "Cerrado", cls: "bg-gray-200 text-gray-600" },
  descartado: {
    label: "Descartado",
    cls: "bg-gray-100 text-gray-400 line-through",
  },
};

export const STATUS_ORDER: LeadStatus[] = [
  "nuevo",
  "contactado",
  "en_proceso",
  "cerrado",
  "descartado",
];

export const LEAD_TYPE_META: Record<
  LeadType,
  { label: string; cls: string }
> = {
  whatsapp_click: { label: "Clic WhatsApp", cls: "bg-[#e7f3ec] text-[#1f8a52]" },
  buyer: { label: "Comprador", cls: "bg-[#e3ede6] text-[#163126]" },
  seller: { label: "Vendedor", cls: "bg-[#efe6d4] text-[#8b6d3b]" },
  contact: { label: "Contacto", cls: "bg-slate-100 text-slate-600" },
  alert: { label: "Alerta", cls: "bg-[#fbeee0] text-[#b4762a]" },
  schedule: { label: "Visita", cls: "bg-[#132a20] text-[#d7b56d]" },
};

export const LEAD_TYPE_ORDER: LeadType[] = [
  "buyer",
  "seller",
  "schedule",
  "contact",
  "alert",
  "whatsapp_click",
];

/** Tipo normalizado: las filas viejas (pre-migración) cuentan como clic de WhatsApp. */
export function leadType(lead: Lead): LeadType {
  const t = lead.lead_type;
  if (t && t in LEAD_TYPE_META) return t;
  return "whatsapp_click";
}

const TIMELINE_LABEL: Record<string, string> = {
  "0-3m": "0–3 meses",
  "3-6m": "3–6 meses",
  "6-12m": "6–12 meses",
  exploring: "Explorando",
};

const PAYMENT_LABEL: Record<string, string> = {
  cash: "Contado",
  financing: "Financiamiento",
  unknown: "Por definir",
};

const PURPOSE_LABEL: Record<string, string> = {
  live: "Para vivir",
  invest: "Inversión",
  residency: "Residencia",
  vacation: "Vacaciones",
};

const DEVICE_LABEL: Record<string, string> = {
  mobile: "Celular",
  desktop: "Computadora",
  tablet: "Tableta",
};

/** Bandera emoji a partir del código de país de 2 letras (ISO 3166-1). */
export function flagEmoji(cc: string | null): string {
  if (!cc) return "";
  const code = cc.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(
    ...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  );
}

/** Hora relativa en español de Costa Rica: "hace 5 min", "ayer 3:40 p. m.", etc. */
export function relativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (diffMin < 1) return "hace un momento";
  if (diffMin < 60) return `hace ${diffMin} min`;

  const time = d.toLocaleTimeString("es-CR", {
    hour: "numeric",
    minute: "2-digit",
  });
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    const h = Math.floor(diffMin / 60);
    return h < 6 ? `hace ${h} h` : `hoy ${time}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `ayer ${time}`;

  const date = d.toLocaleDateString("es-CR", {
    day: "numeric",
    month: "short",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
  return `${date}, ${time}`;
}

/**
 * Número para wa.me: solo dígitos; si no trae código de país y tiene
 * 8 dígitos (fijo/celular de Costa Rica), se antepone 506.
 */
export function waNumber(lead: Lead): string | null {
  const raw = lead.whatsapp || lead.phone;
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 8) return `506${digits}`;
  return digits;
}

/** Fuente de campaña resumida: utm_source/utm_medium (+ campaña) o el referrer. */
export function campaignSource(lead: Lead): string | null {
  if (lead.utm_source) {
    const base = [lead.utm_source, lead.utm_medium]
      .filter((v): v is string => Boolean(v))
      .join(" / ");
    return lead.utm_campaign ? `${base} · ${lead.utm_campaign}` : base;
  }
  if (lead.referrer) {
    try {
      return new URL(lead.referrer).hostname.replace(/^www\./, "");
    } catch {
      return lead.referrer;
    }
  }
  return null;
}

/** Si el valor parece fecha ISO, lo formatea en es-CR; si no, lo devuelve tal cual. */
function formatMaybeDate(s: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  const d = new Date(s.includes("T") || s.length > 10 ? s : `${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;
  const date = d.toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  if (s.length > 10) {
    const time = d.toLocaleTimeString("es-CR", {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${date}, ${time}`;
  }
  return date;
}

/** Fecha/hora de visita preferida dentro del payload (claves tipo fecha/hora/visit…). */
export function visitPreference(
  payload: Record<string, unknown> | null
): string | null {
  if (!payload) return null;
  const keyRx = /(visit|fecha|date|hora|time|when|cuando|cita|agenda)/i;
  const parts: string[] = [];
  for (const [key, value] of Object.entries(payload)) {
    if (!keyRx.test(key)) continue;
    if (typeof value !== "string" && typeof value !== "number") continue;
    const s = String(value).trim();
    if (!s) continue;
    const formatted = formatMaybeDate(s);
    if (!parts.includes(formatted)) parts.push(formatted);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function SourceIcon({ source }: { source: Lead["source"] }) {
  if (source === "whatsapp")
    return <MessageCircle className="h-3.5 w-3.5 text-[#25a05f]" />;
  if (source === "form")
    return <FileText className="h-3.5 w-3.5 text-[#8b6d3b]" />;
  return <MousePointerClick className="h-3.5 w-3.5 text-[#9ba0a4]" />;
}

function DeviceIcon({ device }: { device: Lead["device"] }) {
  if (device === "mobile") return <Smartphone className="h-3.5 w-3.5" />;
  if (device === "tablet") return <Tablet className="h-3.5 w-3.5" />;
  if (device === "desktop") return <Monitor className="h-3.5 w-3.5" />;
  return null;
}

function QualChip({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6ddc9] bg-[#fdfcf9] px-2.5 py-1 text-[11.5px] text-[#163126]">
      <Icon className="h-3 w-3 text-[#8b6d3b]" />
      <span className="text-[#5d7268]">{label}:</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}

const selectCls =
  "rounded-lg border border-[#e6ddc9] bg-white px-2.5 py-1.5 text-[12px] text-[#163126] outline-none transition focus:border-[#8b6d3b]";

const MESSAGE_FOLD_AT = 180;

export default function LeadCard({
  lead,
  profiles,
  fresh,
  onUpdate,
}: {
  lead: Lead;
  profiles: Profile[];
  /** Llegó por tiempo real hace un momento: resaltado sutil. */
  fresh: boolean;
  /** Actualización optimista; devuelve false si Supabase rechazó el cambio. */
  onUpdate: (id: string, patch: Partial<Lead>) => Promise<boolean>;
}) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [draft, setDraft] = useState(lead.notes ?? "");
  const [savingNotes, setSavingNotes] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);

  const meta = STATUS_META[lead.status] ?? STATUS_META.nuevo;
  const type = leadType(lead);
  const typeMeta = LEAD_TYPE_META[type];
  const flag = flagEmoji(lead.country);
  const device = lead.device ? DEVICE_LABEL[lead.device] : null;
  const lang = lead.lang ? lead.lang.toUpperCase() : null;

  const name = lead.name?.trim() || null;
  const email = lead.email?.trim() || null;
  const phone = lead.phone?.trim() || null;
  const whats = lead.whatsapp?.trim() || null;
  const wa = waNumber(lead);
  const source = campaignSource(lead);
  const visit = visitPreference(lead.payload);

  const message = lead.message?.trim() || null;
  const longMessage = (message?.length ?? 0) > MESSAGE_FOLD_AT;
  const shownMessage =
    message && longMessage && !messageOpen
      ? `${message.slice(0, MESSAGE_FOLD_AT).trimEnd()}…`
      : message;

  const budget = lead.budget_range?.trim() || null;
  const timeline = lead.timeline
    ? TIMELINE_LABEL[lead.timeline] ?? lead.timeline
    : null;
  const payment = lead.payment
    ? PAYMENT_LABEL[lead.payment] ?? lead.payment
    : null;
  const purpose = lead.purpose
    ? PURPOSE_LABEL[lead.purpose] ?? lead.purpose
    : null;

  const apply = async (patch: Partial<Lead>) => {
    setRowError(null);
    const ok = await onUpdate(lead.id, patch);
    if (!ok) setRowError("No se pudo guardar el cambio. Intente de nuevo.");
    return ok;
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    const ok = await apply({ notes: draft.trim() === "" ? null : draft });
    setSavingNotes(false);
    if (ok) setNotesOpen(false);
  };

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-[0_8px_24px_rgba(22,49,38,0.05)] transition-colors duration-700 sm:p-5 ${
        fresh
          ? "border-[#d7b56d] bg-[#fdf9f0] ring-1 ring-[#d7b56d]/50"
          : "border-[#e6ddc9]"
      }`}
    >
      {/* Línea superior: hora + tipo + badge de status */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-[#9ba0a4]">
          <SourceIcon source={lead.source} />
          {relativeTime(lead.created_at)}
        </span>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${typeMeta.cls}`}
        >
          {typeMeta.label}
        </span>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.cls}`}
        >
          {meta.label}
        </span>
        {fresh && (
          <span className="rounded-full bg-[#8b6d3b] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            Recién llegado
          </span>
        )}
      </div>

      {/* Contacto */}
      {(name || email || phone || whats) && (
        <div className="mt-2.5 min-w-0">
          {name && (
            <p className="truncate text-[15px] font-semibold text-[#163126]">
              {name}
            </p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-[#5d7268]">
            {email && (
              <a
                href={`mailto:${email}`}
                className="inline-flex max-w-full items-center gap-1 text-[#163126] hover:text-[#8b6d3b] hover:underline"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#8b6d3b]" />
                <span className="truncate">{email}</span>
              </a>
            )}
            {phone && (
              <a
                href={`tel:${phone}`}
                className="inline-flex items-center gap-1 text-[#163126] hover:text-[#8b6d3b] hover:underline"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#8b6d3b]" />
                {phone}
              </a>
            )}
            {whats && whats !== phone && (
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#25a05f]" />
                {whats}
              </span>
            )}
          </p>
        </div>
      )}

      {/* Propiedad */}
      <div className="mt-2.5 min-w-0">
        {lead.property_code || lead.property_title ? (
          <p className="truncate text-[14.5px] text-[#163126]">
            {lead.property_code && (
              <span className="font-semibold text-[#8b6d3b]">
                {lead.property_code}
              </span>
            )}
            {lead.property_code && lead.property_title && " · "}
            {lead.property_slug ? (
              <Link
                href={`/listings/${lead.property_slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium hover:underline"
              >
                {lead.property_title ?? lead.property_slug}
                <ExternalLink className="mb-0.5 ml-1 inline h-3 w-3 text-[#9ba0a4]" />
              </Link>
            ) : (
              <span className="font-medium">{lead.property_title}</span>
            )}
          </p>
        ) : (
          <p className="text-[14.5px] italic text-[#5d7268]">
            {type === "whatsapp_click"
              ? "Consulta general (botón flotante)"
              : "Sin propiedad asociada"}
          </p>
        )}

        {/* País · dispositivo · idioma · fuente */}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#5d7268]">
          {flag && (
            <span>
              {flag} {lead.country?.toUpperCase()}
            </span>
          )}
          {device && (
            <span className="inline-flex items-center gap-1">
              <DeviceIcon device={lead.device} /> {device}
            </span>
          )}
          {lang && <span>Idioma: {lang}</span>}
          {source && (
            <span className="inline-flex items-center gap-1 text-[11.5px] text-[#9ba0a4]">
              <Megaphone className="h-3 w-3" /> Fuente: {source}
            </span>
          )}
        </p>
      </div>

      {/* Visita preferida (destacada) */}
      {visit && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#d7b56d] bg-[#fdf9f0] px-3.5 py-2.5">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#8b6d3b]" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8b6d3b]">
              Visita preferida
            </p>
            <p className="text-[13.5px] font-medium text-[#163126]">{visit}</p>
          </div>
        </div>
      )}

      {/* Mensaje */}
      {message && (
        <div className="mt-3 rounded-xl border border-[#f0ece3] bg-[#fdfcf9] px-3.5 py-2.5">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#163126]">
            {shownMessage}
          </p>
          {longMessage && (
            <button
              type="button"
              onClick={() => setMessageOpen((v) => !v)}
              className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[#8b6d3b] transition hover:text-[#163126]"
            >
              {messageOpen ? (
                <>
                  Ver menos <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  Ver más <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Calificación */}
      {(budget || timeline || purpose || payment) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {budget && <QualChip icon={Wallet} label="Presupuesto" value={budget} />}
          {timeline && <QualChip icon={Timer} label="Plazo" value={timeline} />}
          {purpose && <QualChip icon={Target} label="Propósito" value={purpose} />}
          {payment && <QualChip icon={CreditCard} label="Pago" value={payment} />}
        </div>
      )}

      {/* Acciones */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#f0ece3] pt-3.5">
        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#5d7268]">
          Estado
          <select
            value={lead.status}
            onChange={(e) => void apply({ status: e.target.value as LeadStatus })}
            className={selectCls}
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#5d7268]">
          Asignar a
          <select
            value={lead.assigned_to ?? ""}
            onChange={(e) =>
              void apply({ assigned_to: e.target.value === "" ? null : e.target.value })
            }
            className={`${selectCls} max-w-[180px]`}
          >
            <option value="">Sin asignar</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name || p.email || "—"}
              </option>
            ))}
          </select>
        </label>

        {wa && (
          <a
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25a05f] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#1f8a52]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Abrir WhatsApp
          </a>
        )}

        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#e6ddc9] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#163126] transition hover:bg-[#f7f2e8]"
        >
          <StickyNote className="h-3.5 w-3.5 text-[#8b6d3b]" />
          Notas
          {lead.notes && !notesOpen && (
            <span className="h-1.5 w-1.5 rounded-full bg-[#8b6d3b]" />
          )}
          {notesOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {notesOpen && (
        <div className="mt-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Anotaciones internas sobre este cliente…"
            className="w-full resize-y rounded-xl border border-[#e6ddc9] bg-[#fdfcf9] px-3 py-2.5 text-[13px] text-[#163126] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
          />
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveNotes()}
              disabled={savingNotes}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#163126] px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20] disabled:opacity-60"
            >
              {savingNotes && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Guardar
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(lead.notes ?? "");
                setNotesOpen(false);
              }}
              className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[#5d7268] transition hover:text-[#163126]"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {rowError && (
        <p className="mt-2 text-[12px] font-medium text-red-600">{rowError}</p>
      )}
    </article>
  );
}
