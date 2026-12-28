"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellRing, Play, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Role } from "@/lib/profile";
import AlertCard, {
  STATUS_META,
  STATUS_ORDER,
  alertStatus,
  type AlertRow,
  type AlertSend,
  type AlertStatus,
} from "@/components/admin/alertas/AlertCard";
import RunAlertsModal from "@/components/admin/alertas/RunAlertsModal";

type StatusFilter = "todos" | AlertStatus;

export default function AdminAlertasPage() {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [sends, setSends] = useState<AlertSend[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  // Rol propio (mismo patrón que las demás páginas del panel).
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      const id = data.user?.id;
      if (!id || !supabase) return;
      const { data: p } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", id)
        .single();
      if (p) setRole(p.role as Role);
    });
  }, []);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoadError("Supabase no está configurado en este entorno.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      // Una sola query de envíos; se agrupan por alerta en el cliente.
      const [alertsRes, sendsRes] = await Promise.all([
        supabase
          .from("property_alerts")
          .select(
            "id,created_at,email,name,phone,language,zones,types,min_price,max_price,bedrooms_min,status,last_sent_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("alert_sends")
          .select("id,alert_id,sent_at,property_codes")
          .order("sent_at", { ascending: false }),
      ]);
      if (alertsRes.error) throw alertsRes.error;
      setAlerts((alertsRes.data as AlertRow[]) ?? []);
      if (!sendsRes.error && sendsRes.data) {
        setSends(sendsRes.data as AlertSend[]);
      }
    } catch {
      setLoadError(
        "No se pudieron cargar las suscripciones. Revisá la conexión e intentá de nuevo."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sendsByAlert = useMemo(() => {
    const map = new Map<string, AlertSend[]>();
    for (const s of sends) {
      const list = map.get(s.alert_id);
      if (list) list.push(s);
      else map.set(s.alert_id, [s]);
    }
    return map;
  }, [sends]);

  const statusCounts = useMemo(() => {
    const counts: Record<AlertStatus, number> = {
      pending: 0,
      active: 0,
      unsubscribed: 0,
    };
    for (const a of alerts) counts[alertStatus(a)]++;
    return counts;
  }, [alerts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((a) => {
      if (statusFilter !== "todos" && alertStatus(a) !== statusFilter)
        return false;
      if (!q) return true;
      return (
        a.email.toLowerCase().includes(q) ||
        (a.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [alerts, statusFilter, query]);

  // "Convertir en lead": solo si no existe ya un lead con ese correo.
  const convertToLead = useCallback(
    async (a: AlertRow) => {
      if (!supabase) {
        showToast("Supabase no está configurado en este entorno.");
        return;
      }
      const { data: existing, error: qErr } = await supabase
        .from("leads")
        .select("id")
        .eq("email", a.email)
        .limit(1);
      if (qErr) {
        showToast("No se pudo verificar el correo. Intentá de nuevo.");
        return;
      }
      if (existing && existing.length > 0) {
        showToast("Ya existe un lead con este correo.");
        return;
      }
      const { error: insErr } = await supabase.from("leads").insert({
        id: crypto.randomUUID(),
        lead_type: "alert",
        source: "alert",
        name: a.name,
        email: a.email,
        phone: a.phone,
        lang: a.language,
      });
      if (insErr) {
        showToast("No se pudo crear el lead. Intentá de nuevo.");
        return;
      }
      showToast("Lead creado a partir de la suscripción.");
    },
    [showToast]
  );

  const canRun = role === "owner" || role === "admin";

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
              Suscriptores · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
              Alertas
            </h1>
            <p className="nakma-body mt-2 text-[15px] text-[#5d7268]">
              Personas suscritas a &ldquo;Avíseme de propiedades nuevas&rdquo;,
              con sus criterios y el historial de correos enviados.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canRun && (
              <button
                type="button"
                onClick={() => setRunOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20]"
              >
                <Play className="h-4 w-4 text-[#d7b56d]" />
                Ejecutar envío ahora
              </button>
            )}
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

        {/* Filtros */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("todos")}
            className={chipCls(statusFilter === "todos")}
          >
            Todas{alerts.length > 0 ? ` (${alerts.length})` : ""}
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
          <div className="relative ml-auto w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ba0a4]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por correo o nombre…"
              className="w-full rounded-xl border border-[#e6ddc9] bg-white py-2.5 pl-9 pr-3 text-[13px] text-[#163126] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
            />
          </div>
        </div>

        {/* Lista */}
        <div className="mt-6 space-y-3">
          {loading &&
            alerts.length === 0 &&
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

          {!loading && !loadError && alerts.length === 0 && (
            <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f7f2e8]">
                <BellRing className="h-5 w-5 text-[#8b6d3b]" />
              </span>
              <p className="mt-4 text-[15px] font-medium text-[#163126]">
                Todavía no hay suscriptores
              </p>
              <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[#5d7268]">
                Cuando un visitante active &ldquo;Avíseme de propiedades
                nuevas&rdquo; en el sitio, su suscripción aparecerá aquí.
              </p>
            </div>
          )}

          {!loading && !loadError && alerts.length > 0 && visible.length === 0 && (
            <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-12 text-center">
              <p className="text-[14px] text-[#5d7268]">
                Ninguna suscripción coincide con el filtro actual.
              </p>
            </div>
          )}

          {!loadError &&
            visible.map((a) => (
              <AlertCard
                key={a.id}
                alert={a}
                sends={sendsByAlert.get(a.id) ?? []}
                onConvert={convertToLead}
              />
            ))}
        </div>
      </div>

      <RunAlertsModal open={runOpen} onClose={() => setRunOpen(false)} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#163126] px-5 py-3 text-[13px] font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </section>
  );
}
