"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  BellRing,
  Sun,
  Search,
  RefreshCw,
  Inbox,
  Download,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/profile";
import LeadCard, {
  STATUS_META,
  STATUS_ORDER,
  LEAD_TYPE_META,
  LEAD_TYPE_ORDER,
  leadType,
  type Lead,
  type LeadStatus,
  type LeadType,
} from "@/components/admin/leads/LeadCard";
import { downloadLeadsCsv } from "@/components/admin/leads/exportLeadsCsv";

type StatusFilter = "todos" | LeadStatus;
type TypeFilter = "todos" | LeadType;

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Lunes de la semana en curso. */
function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay(); // 0 = domingo
  x.setDate(x.getDate() - ((day + 6) % 7));
  return x;
}

function KpiCard({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-[0_8px_24px_rgba(22,49,38,0.05)] ${
        highlight
          ? "border-[#d7b56d] bg-[#132a20] text-white"
          : "border-[#e6ddc9] bg-white text-[#163126]"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            highlight ? "bg-white/10 text-[#d7b56d]" : "bg-[#f7f2e8] text-[#8b6d3b]"
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </span>
        <div>
          <p
            className={`text-[11px] font-medium ${
              highlight ? "text-white/70" : "text-[#5d7268]"
            }`}
          >
            {label}
          </p>
          <p className="text-[22px] font-semibold leading-tight">{value}</p>
        </div>
      </div>
    </div>
  );
}

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("todos");
  const [query, setQuery] = useState("");
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());

  // Copia viva de la lista para revertir actualizaciones optimistas.
  const leadsRef = useRef<Lead[]>([]);
  useEffect(() => {
    leadsRef.current = leads;
  }, [leads]);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoadError("Supabase no está configurado en este entorno.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [leadsRes, profilesRes] = await Promise.all([
        supabase
          .from("leads")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("profiles").select("id, email, full_name, role"),
      ]);
      if (leadsRes.error) throw leadsRes.error;
      setLeads((leadsRes.data as Lead[]) ?? []);
      if (!profilesRes.error && profilesRes.data) {
        setProfiles(
          (profilesRes.data as Profile[]).filter((p) => p.role !== "pending")
        );
      }
    } catch {
      setLoadError("No se pudieron cargar los leads. Revise su conexión.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Tiempo real: cada nuevo lead entra de primero, con un resaltado sutil.
  useEffect(() => {
    if (!supabase) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const channel = supabase
      .channel("leads-page")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        (payload) => {
          const row = payload.new as Lead;
          if (!row?.id) return;
          setLeads((prev) =>
            prev.some((l) => l.id === row.id) ? prev : [row, ...prev]
          );
          setFreshIds((prev) => new Set(prev).add(row.id));
          timers.push(
            setTimeout(() => {
              setFreshIds((prev) => {
                const next = new Set(prev);
                next.delete(row.id);
                return next;
              });
            }, 10_000)
          );
        }
      )
      .subscribe();
    return () => {
      timers.forEach(clearTimeout);
      void supabase?.removeChannel(channel);
    };
  }, []);

  // Actualización optimista (status / assigned_to / notes).
  const updateLead = useCallback(
    async (id: string, patch: Partial<Lead>): Promise<boolean> => {
      if (!supabase) return false;
      const prev = leadsRef.current.find((l) => l.id === id);
      setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
      const { error } = await supabase.from("leads").update(patch).eq("id", id);
      if (error) {
        if (prev) setLeads((ls) => ls.map((l) => (l.id === id ? prev : l)));
        return false;
      }
      return true;
    },
    []
  );

  const kpis = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now).getTime();
    const week = startOfWeek(now).getTime();
    const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    let hoy = 0;
    let semana = 0;
    let mes = 0;
    let sinAtender = 0;
    for (const l of leads) {
      const t = new Date(l.created_at).getTime();
      if (!Number.isFinite(t)) continue;
      if (t >= today) hoy++;
      if (t >= week) semana++;
      if (t >= month) mes++;
      if (l.status === "nuevo") sinAtender++;
    }
    return { hoy, semana, mes, sinAtender };
  }, [leads]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of leads) counts[l.status] = (counts[l.status] ?? 0) + 1;
    return counts;
  }, [leads]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== "todos" && l.status !== statusFilter) return false;
      if (typeFilter !== "todos" && leadType(l) !== typeFilter) return false;
      if (!q) return true;
      return (
        (l.property_code ?? "").toLowerCase().includes(q) ||
        (l.property_title ?? "").toLowerCase().includes(q) ||
        (l.name ?? "").toLowerCase().includes(q) ||
        (l.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [leads, statusFilter, typeFilter, query]);

  const chipCls = (active: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
      active
        ? "bg-[#163126] text-white"
        : "border border-[#e6ddc9] bg-white text-[#5d7268] hover:bg-[#f7f2e8] hover:text-[#163126]"
    }`;

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
              Clientes interesados · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
              Leads
            </h1>
            <p className="nakma-body mt-2 text-[15px] text-[#5d7268]">
              Cada clic a WhatsApp y cada formulario del sitio queda registrado
              aquí, con su propiedad.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadLeadsCsv(visible, profiles)}
              disabled={visible.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e6ddc9] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#8b6d3b]" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e6ddc9] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </div>

        {/* Mini-KPIs */}
        <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard icon={Sun} label="Hoy" value={loading ? "…" : kpis.hoy} />
          <KpiCard
            icon={CalendarDays}
            label="Esta semana"
            value={loading ? "…" : kpis.semana}
          />
          <KpiCard
            icon={CalendarRange}
            label="Este mes"
            value={loading ? "…" : kpis.mes}
          />
          <KpiCard
            icon={BellRing}
            label="Sin atender"
            value={loading ? "…" : kpis.sinAtender}
            highlight={kpis.sinAtender > 0}
          />
        </div>

        {/* Filtros */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("todos")}
            className={chipCls(statusFilter === "todos")}
          >
            Todos{leads.length > 0 ? ` (${leads.length})` : ""}
          </button>
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={chipCls(statusFilter === s)}
            >
              {STATUS_META[s].label}
              {statusCounts[s] ? ` (${statusCounts[s]})` : ""}
            </button>
          ))}
          <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              aria-label="Filtrar por tipo de lead"
              className="rounded-xl border border-[#e6ddc9] bg-white px-3 py-2.5 text-[13px] text-[#163126] outline-none transition focus:border-[#8b6d3b]"
            >
              <option value="todos">Todos los tipos</option>
              {LEAD_TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {LEAD_TYPE_META[t].label}
                </option>
              ))}
            </select>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ba0a4]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre, código o propiedad…"
                className="w-full rounded-xl border border-[#e6ddc9] bg-white py-2.5 pl-9 pr-3 text-[13px] text-[#163126] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
              />
            </div>
          </div>
        </div>

        {/* Lista */}
        <div className="mt-6 space-y-3">
          {loading &&
            leads.length === 0 &&
            [0, 1, 2].map((i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border border-[#e6ddc9] bg-white p-5"
              >
                <div className="h-3 w-40 rounded bg-[#f0ece3]" />
                <div className="mt-3 h-4 w-2/3 rounded bg-[#f0ece3]" />
                <div className="mt-2 h-3 w-1/3 rounded bg-[#f0ece3]" />
              </div>
            ))}

          {!loading && loadError && (
            <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-14 text-center">
              <p className="text-[15px] text-[#5d7268]">{loadError}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#163126] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#132a20]"
              >
                <RefreshCw className="h-4 w-4" /> Reintentar
              </button>
            </div>
          )}

          {!loading && !loadError && leads.length === 0 && (
            <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f7f2e8]">
                <Inbox className="h-5 w-5 text-[#8b6d3b]" />
              </span>
              <p className="mt-4 text-[15px] font-medium text-[#163126]">
                Todavía no hay leads registrados
              </p>
              <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[#5d7268]">
                Cuando un visitante toque el botón de WhatsApp o envíe un
                formulario en el sitio, su interés aparecerá aquí al instante.
              </p>
            </div>
          )}

          {!loading && !loadError && leads.length > 0 && visible.length === 0 && (
            <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-12 text-center">
              <p className="text-[14px] text-[#5d7268]">
                Ningún lead coincide con el filtro actual.
              </p>
            </div>
          )}

          {!loadError &&
            visible.map((lead) => (
              <LeadCard
                key={lead.id}
                lead={lead}
                profiles={profiles}
                fresh={freshIds.has(lead.id)}
                onUpdate={updateLead}
              />
            ))}
        </div>

        {!loading && !loadError && leads.length >= 200 && (
          <p className="mt-4 text-center text-[12px] text-[#9ba0a4]">
            Se muestran los 200 leads más recientes.
          </p>
        )}
      </div>
    </section>
  );
}
