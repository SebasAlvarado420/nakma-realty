"use client";

import { useState } from "react";
import {
  Bed,
  ChevronDown,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  Tag,
  UserPlus,
} from "lucide-react";
import { zones as ZONES } from "@/data/zones";

/* --------------------------------- Tipos ---------------------------------- */

export type AlertStatus = "pending" | "active" | "unsubscribed";

export type AlertRow = {
  id: string;
  created_at: string;
  email: string;
  name: string | null;
  phone: string | null;
  language: string;
  zones: string[] | null;
  types: string[] | null;
  min_price: number | null;
  max_price: number | null;
  bedrooms_min: number | null;
  status: string;
  last_sent_at: string | null;
};

export type AlertSend = {
  id: string;
  alert_id: string;
  sent_at: string;
  property_codes: string[] | null;
};

/* -------------------------------- Estados --------------------------------- */

export const STATUS_META: Record<AlertStatus, { label: string; cls: string }> = {
  pending: {
    label: "Pendiente de confirmar",
    cls: "bg-gray-100 text-gray-500",
  },
  active: { label: "Activa", cls: "bg-[#e7f3ec] text-[#1f8a52]" },
  unsubscribed: { label: "De baja", cls: "bg-red-50 text-red-600" },
};

export const STATUS_ORDER: AlertStatus[] = ["active", "pending", "unsubscribed"];

/** Estado normalizado: cualquier valor desconocido cuenta como pendiente. */
export function alertStatus(a: AlertRow): AlertStatus {
  return a.status === "active" || a.status === "unsubscribed"
    ? a.status
    : "pending";
}

/* ------------------------------- Etiquetas -------------------------------- */

const TYPE_LABELS: Record<string, string> = {
  house: "Casa",
  condo: "Condominio",
  apartment: "Apartamento",
  lot: "Lote",
  land: "Terreno",
  commercial: "Comercial",
  villa: "Villa",
  farm: "Finca",
  other: "Otro",
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "playa-negra" → "Playa Negra"; usa el nombre de data/zones si existe. */
export function zoneLabel(slug: string): string {
  const known = ZONES.find((z) => z.slug === slug);
  if (known) return known.name;
  return slug.split("-").map(capitalize).join(" ");
}

export function typeLabel(t: string): string {
  return TYPE_LABELS[t.toLowerCase()] ?? capitalize(t);
}

const fmtUsd = new Intl.NumberFormat("es-CR", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** "hace X días" (es-CR), con horas/minutos para lo reciente. */
export function relativeTimeEs(iso: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const mins = Math.floor((Date.now() - t) / 60_000);
  if (mins < 1) return "hace un momento";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? "hace 1 hora" : `hace ${hours} horas`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "hace 1 día" : `hace ${days} días`;
}

const fmtSendDate = new Intl.DateTimeFormat("es-CR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/* --------------------------------- Chips ---------------------------------- */

function Chip({
  icon: Icon,
  children,
  tone = "cream",
}: {
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  tone?: "cream" | "green" | "plain";
}) {
  const cls =
    tone === "green"
      ? "bg-[#e3ede6] text-[#163126]"
      : tone === "plain"
        ? "border border-[#e6ddc9] bg-white text-[#5d7268]"
        : "bg-[#efe6d4] text-[#8b6d3b]";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${cls}`}
    >
      {Icon && <Icon className="h-3 w-3" />}
      {children}
    </span>
  );
}

/* --------------------------------- Tarjeta --------------------------------- */

export default function AlertCard({
  alert,
  sends,
  onConvert,
}: {
  alert: AlertRow;
  sends: AlertSend[];
  /** Crea un lead a partir de la suscripción (la página muestra el toast). */
  onConvert: (a: AlertRow) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [converting, setConverting] = useState(false);

  const status = alertStatus(alert);
  const meta = STATUS_META[status];
  const lastSent = relativeTimeEs(alert.last_sent_at);

  // Rango de precio legible: "Hasta $X", "Desde $X" o "$X – $Y".
  const price =
    alert.min_price != null && alert.max_price != null
      ? `${fmtUsd.format(alert.min_price)} – ${fmtUsd.format(alert.max_price)}`
      : alert.max_price != null
        ? `Hasta ${fmtUsd.format(alert.max_price)}`
        : alert.min_price != null
          ? `Desde ${fmtUsd.format(alert.min_price)}`
          : null;

  const convert = async () => {
    if (converting) return;
    setConverting(true);
    try {
      await onConvert(alert);
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
      {/* Encabezado: suscriptor + estado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-[#163126]">
            {alert.name?.trim() || alert.email}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#5d7268]">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#8b6d3b]" />
              {alert.email}
            </span>
            {alert.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-[#8b6d3b]" />
                {alert.phone}
              </span>
            )}
            <span className="uppercase text-[11px] tracking-wide text-[#9ba0a4]">
              {alert.language === "es" ? "Español" : "Inglés"}
            </span>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-semibold ${meta.cls}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Criterios */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(alert.zones ?? []).map((z) => (
          <Chip key={z} icon={MapPin}>
            {zoneLabel(z)}
          </Chip>
        ))}
        {(alert.types ?? []).map((t) => (
          <Chip key={t} icon={Tag} tone="green">
            {typeLabel(t)}
          </Chip>
        ))}
        {price && <Chip tone="plain">{price}</Chip>}
        {alert.bedrooms_min != null && (
          <Chip icon={Bed} tone="plain">
            {alert.bedrooms_min}+ hab.
          </Chip>
        )}
        {(alert.zones ?? []).length === 0 &&
          (alert.types ?? []).length === 0 &&
          !price &&
          alert.bedrooms_min == null && (
            <Chip tone="plain">Sin criterios — recibe todo lo nuevo</Chip>
          )}
      </div>

      {/* Pie: envíos + acciones */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0ece3] pt-3">
        <p className="text-[12px] text-[#9ba0a4]">
          {sends.length > 0 ? (
            <>
              {sends.length} {sends.length === 1 ? "envío" : "envíos"}
              {lastSent ? ` · último ${lastSent}` : ""}
            </>
          ) : (
            "Sin envíos todavía"
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {sends.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6ddc9] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
            >
              <Send className="h-3.5 w-3.5 text-[#8b6d3b]" />
              Ver envíos
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => void convert()}
            disabled={converting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#163126] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20] disabled:opacity-50"
          >
            {converting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5 text-[#d7b56d]" />
            )}
            Convertir en lead
          </button>
        </div>
      </div>

      {/* Historial de envíos (expandible) */}
      {open && sends.length > 0 && (
        <div className="mt-3 space-y-2 rounded-xl bg-[#f7f2e8] p-3">
          {sends.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1"
            >
              <span className="text-[12px] font-medium text-[#163126]">
                {fmtSendDate.format(new Date(s.sent_at))}
              </span>
              <span className="flex flex-wrap gap-1">
                {(s.property_codes ?? []).map((c) => (
                  <span
                    key={`${s.id}-${c}`}
                    className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#8b6d3b]"
                  >
                    {c}
                  </span>
                ))}
                {(s.property_codes ?? []).length === 0 && (
                  <span className="text-[11px] text-[#9ba0a4]">
                    sin códigos registrados
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
