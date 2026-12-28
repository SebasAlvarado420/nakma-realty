"use client";

// Tarjetas operativas del Inicio: leads nuevos, leads sin contactar (>1 h),
// citas, candidatas del radar, alertas enviadas y fichas más vistas, con
// selector de rango (Hoy / 7 días / 30 días). Toda consulta a tablas que
// pueden no existir aún (prospect_properties, alert_sends) devuelve 0 o
// vacío si falla, sin romper la página.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  CalendarCheck,
  Radar,
  BellRing,
  Eye,
  AlertTriangle,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const RANGES = [
  { id: "today", label: "Hoy", days: 1 },
  { id: "7d", label: "7 días", days: 7 },
  { id: "30d", label: "30 días", days: 30 },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

/** Inicio (00:00 local) de hace `days - 1` días: el rango incluye hoy. */
function rangeFrom(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}

type StaleLead = {
  id: string;
  created_at: string;
  name: string | null;
  property_title: string | null;
  property_code: string | null;
  whatsapp: string | null;
  phone: string | null;
};

type TopProp = { key: string; code: string | null; title: string; views: number };

type OpsData = {
  leadsNew: number;
  citas: number;
  radar: number;
  alertas: number;
  staleCount: number;
  staleList: StaleLead[];
  topProps: TopProp[];
};

const EMPTY: OpsData = {
  leadsNew: 0,
  citas: 0,
  radar: 0,
  alertas: 0,
  staleCount: 0,
  staleList: [],
  topProps: [],
};

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "—";
  const m = Math.max(1, Math.round((Date.now() - t) / 60_000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

/** Número para wa.me: solo dígitos; a los de 8 dígitos (CR) se antepone 506. */
function waDigits(whatsapp: string | null, phone: string | null): string | null {
  const raw = whatsapp || phone;
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  return digits.length === 8 ? `506${digits}` : digits;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-[20px] border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)] transition hover:border-[#8b6d3b]/50"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[12px] font-medium text-[#5d7268]">{label}</p>
          <p className="mt-2 text-[28px] font-semibold leading-none text-[#163126]">
            {value}
          </p>
          {sub && <p className="mt-2 text-[11px] text-[#5d7268]">{sub}</p>}
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7f2e8] text-[#8b6d3b]">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#8b6d3b] opacity-0 transition group-hover:opacity-100">
        Abrir módulo <ArrowRight className="h-3 w-3" />
      </p>
    </Link>
  );
}

export default function OpsCards({
  viewerId,
  isBroker,
}: {
  /** Id del usuario autenticado (para el filtro de broker). */
  viewerId: string | null;
  /** true = rol broker; null = todavía no se sabe (se espera antes de cargar). */
  isBroker: boolean | null;
}) {
  const [range, setRange] = useState<RangeId>("today");
  const [data, setData] = useState<OpsData>(EMPTY);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sb = supabase;
    if (!sb || isBroker === null) return;
    setLoading(true);

    const days = RANGES.find((r) => r.id === range)?.days ?? 1;
    const fromIso = rangeFrom(days).toISOString();
    const oneHourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const count = async (
      build: () => PromiseLike<{ count: number | null; error: unknown }>
    ): Promise<number> => {
      try {
        const { count: c, error } = await build();
        return error ? 0 : c ?? 0;
      } catch {
        return 0;
      }
    };

    // Leads "nuevo" con más de 1 hora sin tocar. Para brokers: solo los
    // suyos o los sin asignar.
    const staleQuery = () => {
      let q = sb
        .from("leads")
        .select(
          "id,created_at,name,property_title,property_code,whatsapp,phone",
          { count: "exact" }
        )
        .eq("status", "nuevo")
        .lt("created_at", oneHourAgoIso);
      if (isBroker && viewerId) {
        q = q.or(`assigned_to.eq.${viewerId},assigned_to.is.null`);
      }
      return q.order("created_at", { ascending: true }).limit(5);
    };

    const [leadsNew, citas, radar, alertas, stale, views] = await Promise.all([
      count(() =>
        sb
          .from("leads")
          .select("id", { count: "exact", head: true })
          .gte("created_at", fromIso)
      ),
      count(() =>
        sb
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("lead_type", "schedule")
          .gte("created_at", fromIso)
      ),
      // 0 si la tabla del radar todavía no existe.
      count(() =>
        sb
          .from("prospect_properties")
          .select("id", { count: "exact", head: true })
          .eq("status", "new")
      ),
      // 0 si alert_sends falla.
      count(() =>
        sb
          .from("alert_sends")
          .select("id", { count: "exact", head: true })
          .gte("sent_at", fromIso)
      ),
      staleQuery()
        .then((r) =>
          r.error
            ? { count: 0, list: [] as StaleLead[] }
            : {
                count: r.count ?? 0,
                list: (r.data ?? []) as StaleLead[],
              }
        )
        .then(
          (v) => v,
          () => ({ count: 0, list: [] as StaleLead[] })
        ),
      sb
        .from("analytics_events")
        .select("prop_code,prop_title")
        .eq("type", "property_view")
        .gte("created_at", fromIso)
        .limit(2000)
        .then((r) =>
          r.error
            ? []
            : ((r.data ?? []) as { prop_code: string | null; prop_title: string | null }[])
        )
        .then(
          (v) => v,
          () => [] as { prop_code: string | null; prop_title: string | null }[]
        ),
    ]);

    // Fichas más vistas: agrupadas en el cliente, top 5.
    const grouped = new Map<string, TopProp>();
    for (const v of views) {
      const key = v.prop_code ?? v.prop_title ?? "—";
      const prev = grouped.get(key);
      if (prev) {
        prev.views += 1;
        if (!prev.title && v.prop_title) prev.title = v.prop_title;
      } else {
        grouped.set(key, {
          key,
          code: v.prop_code,
          title: v.prop_title ?? v.prop_code ?? "—",
          views: 1,
        });
      }
    }
    const topProps = [...grouped.values()]
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);

    setData({
      leadsNew,
      citas,
      radar,
      alertas,
      staleCount: stale.count,
      staleList: stale.list,
      topProps,
    });
    setLoading(false);
  }, [range, isBroker, viewerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const v = (n: number): string | number => (loading ? "…" : n);
  const hasStale = !loading && data.staleCount > 0;

  const chipCls = (active: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
      active
        ? "bg-[#163126] text-white"
        : "border border-[#e6ddc9] bg-white text-[#5d7268] hover:bg-[#f7f2e8] hover:text-[#163126]"
    }`;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[16px] font-semibold text-[#163126]">
          Operación del día
        </h2>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={chipCls(range === r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Leads sin contactar — rojo si hay alguno */}
      <div
        className={`mt-4 rounded-[20px] border p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)] ${
          hasStale ? "border-red-300 bg-red-50" : "border-[#e6ddc9] bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p
              className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                hasStale ? "text-red-700" : "text-[#5d7268]"
              }`}
            >
              {hasStale ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#2e7d4f]" />
              )}
              Leads sin contactar (más de 1 hora)
            </p>
            <p
              className={`mt-2 text-[28px] font-semibold leading-none ${
                hasStale ? "text-red-700" : "text-[#163126]"
              }`}
            >
              {loading ? "…" : data.staleCount}
            </p>
            {!loading && !hasStale && (
              <p className="mt-2 text-[11px] text-[#5d7268]">
                Todo atendido a tiempo.
              </p>
            )}
          </div>
          <Link
            href="/admin/leads"
            className={`inline-flex items-center gap-1 text-[12px] font-semibold hover:underline ${
              hasStale ? "text-red-700" : "text-[#8b6d3b]"
            }`}
          >
            Ver leads <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {hasStale && (
          <ul className="mt-4 space-y-2">
            {data.staleList.map((l) => {
              const wa = waDigits(l.whatsapp, l.phone);
              return (
                <li
                  key={l.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-[#163126]">
                      {l.name?.trim() || "Lead sin nombre"}
                    </p>
                    <p className="truncate text-[11.5px] text-[#5d7268]">
                      {[
                        l.property_code,
                        l.property_title?.trim(),
                        timeAgo(l.created_at),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#25a05f] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#1f8a52]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Abrir WhatsApp
                    </a>
                  )}
                </li>
              );
            })}
            {data.staleCount > data.staleList.length && (
              <li className="px-1 text-[11.5px] text-red-700">
                … y {data.staleCount - data.staleList.length} más en{" "}
                <Link href="/admin/leads" className="font-semibold underline">
                  Leads
                </Link>
                .
              </li>
            )}
          </ul>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={Users}
          label="Leads nuevos"
          value={v(data.leadsNew)}
          sub="Formularios y clics de WhatsApp"
          href="/admin/leads"
        />
        <MetricCard
          icon={CalendarCheck}
          label="Citas agendadas"
          value={v(data.citas)}
          sub="Solicitudes de visita"
          href="/admin/leads"
        />
        <MetricCard
          icon={Radar}
          label="Candidatas del radar"
          value={v(data.radar)}
          sub="Pendientes de revisar"
          href="/admin/captacion"
        />
        <MetricCard
          icon={BellRing}
          label="Alertas enviadas"
          value={v(data.alertas)}
          sub="Correos de nuevas propiedades"
          href="/admin/alertas"
        />
      </div>

      {/* Fichas más vistas */}
      <div className="mt-4 rounded-[20px] border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#5d7268]">
            <Eye className="h-4 w-4 text-[#8b6d3b]" /> Fichas más vistas
          </p>
          <Link
            href="/admin/stats"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8b6d3b] hover:underline"
          >
            Ver analítica <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {loading ? (
          <p className="mt-3 text-[13px] text-[#5d7268]">Cargando…</p>
        ) : data.topProps.length === 0 ? (
          <p className="mt-3 text-[13px] text-[#5d7268]">
            Sin vistas de fichas en este rango.
          </p>
        ) : (
          <ol className="mt-3 space-y-2">
            {data.topProps.map((p, i) => (
              <li key={p.key} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f7f2e8] text-[11px] font-semibold text-[#8b6d3b]">
                  {i + 1}
                </span>
                <p className="min-w-0 flex-1 truncate text-[13.5px] text-[#163126]">
                  {p.code && (
                    <span className="font-semibold text-[#8b6d3b]">{p.code}</span>
                  )}
                  {p.code && p.title && p.title !== p.code && " · "}
                  {p.title !== p.code ? p.title : null}
                </p>
                <span className="shrink-0 text-[12.5px] font-semibold text-[#163126]">
                  {p.views} {p.views === 1 ? "vista" : "vistas"}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
