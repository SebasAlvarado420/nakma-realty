import type { Profile } from "@/lib/profile";
import {
  campaignSource,
  leadType,
  LEAD_TYPE_META,
  STATUS_META,
  type Lead,
} from "./LeadCard";

/** Escapa un campo CSV: comillas dobladas y el valor entre comillas si hace falta. */
function esc(value: string | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Fecha local legible para Excel: 2026-12-27 14:05 */
function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(
    d.getHours()
  )}:${p(d.getMinutes())}`;
}

const HEADERS = [
  "fecha",
  "tipo",
  "nombre",
  "email",
  "telefono",
  "whatsapp",
  "propiedad",
  "presupuesto",
  "plazo",
  "proposito",
  "mensaje",
  "estado",
  "asignado",
  "fuente",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "referrer",
  "landing_page",
  "pais",
  "idioma",
];

export function buildLeadsCsv(leads: Lead[], profiles: Profile[]): string {
  const byId = new Map(profiles.map((p) => [p.id, p.full_name || p.email || ""]));
  const rows = leads.map((l) => {
    const property = [l.property_code, l.property_title]
      .filter((v): v is string => Boolean(v))
      .join(" · ");
    return [
      fmtDate(l.created_at),
      LEAD_TYPE_META[leadType(l)].label,
      l.name,
      l.email,
      l.phone,
      l.whatsapp,
      property,
      l.budget_range,
      l.timeline,
      l.purpose,
      l.message,
      STATUS_META[l.status]?.label ?? l.status,
      l.assigned_to ? byId.get(l.assigned_to) ?? l.assigned_to : "",
      campaignSource(l),
      l.utm_source,
      l.utm_medium,
      l.utm_campaign,
      l.referrer,
      l.landing_page,
      l.country,
      l.lang,
    ]
      .map(esc)
      .join(",");
  });
  return [HEADERS.join(","), ...rows].join("\r\n");
}

/** Genera y descarga el CSV en el navegador (BOM para que Excel abra UTF-8 bien). */
export function downloadLeadsCsv(leads: Lead[], profiles: Profile[]): void {
  const csv = "\uFEFF" + buildLeadsCsv(leads, profiles);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  a.href = url;
  a.download = `leads-nakma-${d.getFullYear()}${p(d.getMonth() + 1)}${p(
    d.getDate()
  )}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
