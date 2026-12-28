"use client";

// Tablero de Captación: candidatas del radar de vendedores
// (prospect_properties) con kanban por estado, vista de tabla, filtros y
// acciones de flujo (aprobar, descartar, contactar, cita, exclusiva).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  LayoutGrid,
  Radar,
  Table2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/profile";
import { createProperty } from "@/lib/properties-api";
import ProspectCard, { type ProspectAction } from "./ProspectCard";
import ProspectTable from "./ProspectTable";
import MessageModal from "./MessageModal";
import {
  AssignModal,
  ContactModal,
  ListedModal,
  MeetingModal,
  NoteModal,
  RejectModal,
} from "./ActionModals";
import {
  CLOSED_STATUSES,
  KANBAN_STATUSES,
  PROPERTY_TYPE_LABELS,
  STATUS_META,
  STATUS_SINGULAR,
  advertiserLabel,
  firstPhoto,
  fmtDate,
  fmtUSD,
  num,
  provinceOfZone,
  typeLabel,
  zoneLabel,
  type AdvertiserType,
  type ContactChannel,
  type ProspectProperty,
  type ProspectStatus,
} from "./types";

type ViewMode = "kanban" | "tabla";

type ModalState =
  | { kind: "reject" | "note" | "contact" | "meeting" | "listed" | "assign" | "message"; prospect: ProspectProperty }
  | null;

type Toast = { id: number; text: string; tone: "ok" | "err" };

type Filters = {
  zone: string;
  type: string;
  maxPrice: number | null;
  minFit: number;
  advertiser: "" | AdvertiserType;
  minDays: number;
  status: "" | ProspectStatus;
  agent: string;
};

const EMPTY_FILTERS: Filters = {
  zone: "",
  type: "",
  maxPrice: null,
  minFit: 0,
  advertiser: "",
  minDays: 0,
  status: "",
  agent: "",
};

const PRICE_OPTIONS: { value: number; label: string }[] = [
  { value: 150000, label: "Hasta $150,000" },
  { value: 300000, label: "Hasta $300,000" },
  { value: 500000, label: "Hasta $500,000" },
  { value: 1000000, label: "Hasta $1,000,000" },
  { value: 3000000, label: "Hasta $3,000,000" },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function randomCode(): string {
  return `RDR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/** Orden dentro de cada columna: mejor afinidad primero, luego motivación. */
function sortProspects(list: ProspectProperty[]): ProspectProperty[] {
  return [...list].sort((a, b) => {
    const f = (b.fit_score ?? 0) - (a.fit_score ?? 0);
    if (f !== 0) return f;
    const m = (b.motivation_score ?? 0) - (a.motivation_score ?? 0);
    if (m !== 0) return m;
    return b.created_at.localeCompare(a.created_at);
  });
}

export default function CaptacionBoard() {
  const [items, setItems] = useState<ProspectProperty[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [ruleZones, setRuleZones] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("kanban");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [modal, setModal] = useState<ModalState>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeq = useRef(0);

  function pushToast(text: string, tone: Toast["tone"] = "ok") {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }

  const loadProspects = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("prospect_properties")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      // La tabla puede no existir todavía (migración sin aplicar): se trata
      // como "sin datos", no como error rojo.
      setLoadFailed(true);
      setItems([]);
      return;
    }
    setLoadFailed(false);
    setItems((data ?? []) as ProspectProperty[]);
  }, []);

  // Carga inicial: usuario, perfiles, reglas del radar y candidatas.
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setLoadFailed(true);
      return;
    }
    const sb = supabase;
    let alive = true;
    (async () => {
      const [{ data: auth }, { data: profs }, rules] = await Promise.all([
        sb.auth.getUser(),
        sb
          .from("profiles")
          .select("id, email, full_name, role")
          .neq("role", "pending")
          .order("full_name"),
        sb.from("radar_rules").select("allowed_zones").eq("id", 1).maybeSingle(),
      ]);
      if (!alive) return;
      setUserId(auth.user?.id ?? null);
      setProfiles((profs ?? []) as Profile[]);
      const zones = rules.data?.allowed_zones;
      if (Array.isArray(zones)) {
        setRuleZones(zones.filter((z): z is string => typeof z === "string"));
      }
      await loadProspects();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [loadProspects]);

  // Tiempo real: el radar inserta en lotes; recargar ante cualquier cambio.
  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("admin-captacion")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "prospect_properties" },
        () => void loadProspects()
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [loadProspects]);

  function patch(id: string, changes: Partial<ProspectProperty>) {
    setItems((prev) => prev.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  }

  async function logEvent(
    prospectId: string,
    type: string,
    payload: Record<string, unknown> | null
  ) {
    if (!supabase) return;
    await supabase.from("prospect_events").insert({
      prospect_property_id: prospectId,
      type,
      payload,
      actor: userId,
    });
  }

  /* -------------------------------------------------------------- */
  /* Aprobar / Descartar — vía POST /api/prospects/approve           */
  /* -------------------------------------------------------------- */

  async function decide(
    prospect: ProspectProperty,
    action: "approved" | "rejected",
    rejectedReason?: string
  ): Promise<void> {
    if (!supabase) throw new Error("Supabase no está configurado.");
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    if (!token) {
      pushToast("Su sesión expiró: vuelva a iniciar sesión.", "err");
      throw new Error("no_session");
    }
    setBusyId(prospect.id);
    try {
      const res = await fetch("/api/prospects/approve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: prospect.id,
          action,
          rejected_reason: action === "rejected" ? rejectedReason ?? null : undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; lead_id?: string | null }
        | null;
      if (!res.ok || !json?.ok) {
        pushToast("No se pudo guardar la decisión. Intente de nuevo.", "err");
        throw new Error("approve_failed");
      }
      patch(prospect.id, {
        status: action,
        rejected_reason: action === "rejected" ? rejectedReason ?? null : null,
      });
      if (action === "approved") {
        pushToast(
          json.lead_id
            ? "Candidata aprobada — Lead creado en Leads"
            : "Candidata aprobada (el lead no se pudo crear: revisá Leads)",
          json.lead_id ? "ok" : "err"
        );
      } else {
        pushToast("Candidata descartada.");
      }
    } finally {
      setBusyId(null);
    }
  }

  /* -------------------------------------------------------------- */
  /* Escrituras directas con RLS (asignar, nota, contacto, cita…)    */
  /* -------------------------------------------------------------- */

  async function updateProspect(
    prospect: ProspectProperty,
    changes: Partial<ProspectProperty>,
    eventType: string,
    payload: Record<string, unknown> | null,
    successMsg: string
  ): Promise<void> {
    if (!supabase) throw new Error("Supabase no está configurado.");
    setBusyId(prospect.id);
    try {
      const { error } = await supabase
        .from("prospect_properties")
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq("id", prospect.id);
      if (error) {
        pushToast("No se pudo guardar el cambio. Intente de nuevo.", "err");
        throw new Error(error.message);
      }
      void logEvent(prospect.id, eventType, payload);
      patch(prospect.id, changes);
      pushToast(successMsg);
    } finally {
      setBusyId(null);
    }
  }

  async function registerContact(
    prospect: ProspectProperty,
    channel: ContactChannel,
    dateISO: string
  ): Promise<void> {
    if (!supabase) throw new Error("Supabase no está configurado.");
    // Upsert del propietario en `prospects` (historial de contactos).
    const { data: existing, error: selErr } = await supabase
      .from("prospects")
      .select("id, first_contact_at, contact_attempts")
      .eq("prospect_property_id", prospect.id)
      .maybeSingle();
    if (selErr) {
      pushToast("No se pudo leer el historial de contactos.", "err");
      throw new Error(selErr.message);
    }
    const now = new Date().toISOString();
    if (existing) {
      const { error } = await supabase
        .from("prospects")
        .update({
          contact_channel: channel,
          first_contact_at: existing.first_contact_at ?? dateISO,
          last_contact_at: dateISO,
          contact_attempts: (existing.contact_attempts ?? 0) + 1,
          stage: "contacted",
          updated_at: now,
        })
        .eq("id", existing.id);
      if (error) {
        pushToast("No se pudo registrar el contacto.", "err");
        throw new Error(error.message);
      }
    } else {
      const { error } = await supabase.from("prospects").insert({
        prospect_property_id: prospect.id,
        contact_channel: channel,
        first_contact_at: dateISO,
        last_contact_at: dateISO,
        contact_attempts: 1,
        stage: "contacted",
      });
      if (error) {
        pushToast("No se pudo registrar el contacto.", "err");
        throw new Error(error.message);
      }
    }
    await updateProspect(
      prospect,
      { status: "contacted" },
      "contacted",
      { channel, date: dateISO },
      "Contacto registrado."
    );
  }

  async function markListed(
    prospect: ProspectProperty,
    createDraft: boolean
  ): Promise<void> {
    await updateProspect(
      prospect,
      { status: "listed" },
      "listed",
      createDraft ? { draft_requested: true } : null,
      "Exclusiva firmada registrada."
    );
    if (!createDraft) return;
    try {
      const title = prospect.title ?? "Propiedad del radar";
      await createProperty({
        code: randomCode(),
        slug: `${slugify(title) || "propiedad-radar"}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        title,
        location: zoneLabel(prospect.zone),
        province: prospect.province || provinceOfZone(prospect.zone),
        price: num(prospect.price_usd) !== null ? fmtUSD(prospect.price_usd) : "",
        description: prospect.description ?? "",
        bedrooms: prospect.bedrooms ?? 0,
        bathrooms: num(prospect.bathrooms) ?? 0,
        landSize: num(prospect.lot_m2) !== null ? `${num(prospect.lot_m2)} m²` : "",
        constructionSize:
          num(prospect.built_m2) !== null ? `${num(prospect.built_m2)} m²` : "",
        image: firstPhoto(prospect) ?? "",
        propertyType: prospect.property_type ?? undefined,
        archived: true,
      });
      pushToast("Borrador creado en Propiedades (archivadas).");
    } catch {
      pushToast(
        "La exclusiva quedó registrada, pero el borrador en Propiedades no se pudo crear.",
        "err"
      );
    }
  }

  /* -------------------------------------------------------------- */
  /* Enrutador de acciones de la tarjeta                             */
  /* -------------------------------------------------------------- */

  function handleAction(action: ProspectAction, prospect: ProspectProperty) {
    switch (action) {
      case "approve":
        void decide(prospect, "approved").catch(() => {});
        break;
      case "lost":
        void updateProspect(
          prospect,
          { status: "lost" },
          "lost",
          null,
          "Candidata marcada como perdida."
        ).catch(() => {});
        break;
      case "reject":
      case "assign":
      case "note":
      case "contact":
      case "meeting":
      case "listed":
      case "message":
        setModal({ kind: action, prospect });
        break;
    }
  }

  /* -------------------------------------------------------------- */
  /* Filtros                                                         */
  /* -------------------------------------------------------------- */

  const zoneOptions = useMemo(() => {
    const present = items
      .map((p) => p.zone)
      .filter((z): z is string => Boolean(z));
    return Array.from(new Set([...ruleZones, ...present])).sort();
  }, [items, ruleZones]);

  const typeOptions = useMemo(() => {
    const present = items
      .map((p) => p.property_type)
      .filter((t): t is string => Boolean(t));
    return Array.from(
      new Set([...Object.keys(PROPERTY_TYPE_LABELS).filter((k) => k !== "other"), ...present])
    );
  }, [items]);

  const agents = useMemo(
    () => profiles.filter((p) => ["owner", "admin", "broker"].includes(p.role)),
    [profiles]
  );

  const filtered = useMemo(() => {
    return items.filter((p) => {
      if (filters.zone && p.zone !== filters.zone) return false;
      if (filters.type && p.property_type !== filters.type) return false;
      if (filters.maxPrice !== null) {
        const price = num(p.price_usd);
        if (price === null || price > filters.maxPrice) return false;
      }
      if (filters.minFit > 0 && (p.fit_score ?? 0) < filters.minFit) return false;
      if (filters.advertiser && p.advertiser_type !== filters.advertiser)
        return false;
      if (filters.minDays > 0 && (p.days_on_market ?? 0) < filters.minDays)
        return false;
      if (filters.status && p.status !== filters.status) return false;
      if (filters.agent) {
        if (filters.agent === "none") {
          if (p.assigned_to) return false;
        } else if (p.assigned_to !== filters.agent) {
          return false;
        }
      }
      return true;
    });
  }, [items, filters]);

  const byStatus = useMemo(() => {
    const map = {} as Record<ProspectStatus, ProspectProperty[]>;
    for (const s of [...KANBAN_STATUSES, ...CLOSED_STATUSES]) map[s] = [];
    for (const p of filtered) {
      if (map[p.status]) map[p.status].push(p);
    }
    for (const s of KANBAN_STATUSES) map[s] = sortProspects(map[s]);
    return map;
  }, [filtered]);

  const closedCount = CLOSED_STATUSES.reduce(
    (acc, s) => acc + byStatus[s].length,
    0
  );

  const hasActiveFilters = useMemo(
    () => JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS),
    [filters]
  );

  const fieldCls =
    "rounded-xl border border-[#e6ddc9] bg-white px-3 py-2 text-[13px] text-[#132a20] outline-none transition focus:border-[#8b6d3b]";

  const visibleColumns = filters.status
    ? KANBAN_STATUSES.filter((s) => s === filters.status)
    : KANBAN_STATUSES;

  /* -------------------------------------------------------------- */
  /* Render                                                          */
  /* -------------------------------------------------------------- */

  const empty = !loading && items.length === 0;

  return (
    <section className="px-4 pt-10 pb-20 sm:px-6 md:px-10">
      <div className="mx-auto max-w-[1400px]">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="nakma-body text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
              Radar de vendedores · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#132a20] md:text-4xl">
              Captación
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] text-[#5d7268]">
              Propiedades candidatas que el radar encontró en los portales:
              aprobá las que calzan con la marca, contactá al propietario y
              llevá cada una hasta la exclusiva firmada.
            </p>
          </div>
          {/* Toggle kanban / tabla */}
          <div className="flex shrink-0 items-center gap-1 self-start rounded-xl border border-[#e6ddc9] bg-white p-1 md:self-auto">
            <button
              type="button"
              onClick={() => setView("kanban")}
              aria-pressed={view === "kanban"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition ${
                view === "kanban"
                  ? "bg-[#163126] text-white"
                  : "text-[#5d7268] hover:text-[#132a20]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Tablero
            </button>
            <button
              type="button"
              onClick={() => setView("tabla")}
              aria-pressed={view === "tabla"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition ${
                view === "tabla"
                  ? "bg-[#163126] text-white"
                  : "text-[#5d7268] hover:text-[#132a20]"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Tabla
            </button>
          </div>
        </div>

        {/* Filtros */}
        {!empty && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white p-4 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={filters.zone}
                onChange={(e) => setFilters((f) => ({ ...f, zone: e.target.value }))}
                aria-label="Filtrar por zona"
                className={fieldCls}
              >
                <option value="">Todas las zonas</option>
                {zoneOptions.map((z) => (
                  <option key={z} value={z}>
                    {zoneLabel(z)}
                  </option>
                ))}
              </select>
              <select
                value={filters.type}
                onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
                aria-label="Filtrar por tipo"
                className={fieldCls}
              >
                <option value="">Todos los tipos</option>
                {typeOptions.map((t) => (
                  <option key={t} value={t}>
                    {typeLabel(t)}
                  </option>
                ))}
              </select>
              <select
                value={filters.maxPrice ?? ""}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    maxPrice: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                aria-label="Precio máximo"
                className={fieldCls}
              >
                <option value="">Sin tope de precio</option>
                {PRICE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <select
                value={filters.minFit}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, minFit: Number(e.target.value) }))
                }
                aria-label="Afinidad mínima"
                className={fieldCls}
              >
                <option value={0}>Cualquier afinidad</option>
                <option value={40}>Afinidad ≥ 40</option>
                <option value={70}>Afinidad ≥ 70</option>
              </select>
              <select
                value={filters.advertiser}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    advertiser: e.target.value as Filters["advertiser"],
                  }))
                }
                aria-label="Tipo de anunciante"
                className={fieldCls}
              >
                <option value="">Todo anunciante</option>
                <option value="owner">{advertiserLabel("owner")}</option>
                <option value="agency">{advertiserLabel("agency")}</option>
                <option value="unknown">Sin dato</option>
              </select>
              <select
                value={filters.minDays}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, minDays: Number(e.target.value) }))
                }
                aria-label="Días en mercado mínimos"
                className={fieldCls}
              >
                <option value={0}>Cualquier antigüedad</option>
                <option value={30}>30+ días en mercado</option>
                <option value={60}>60+ días</option>
                <option value={90}>90+ días</option>
                <option value={180}>180+ días</option>
              </select>
              <select
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    status: e.target.value as Filters["status"],
                  }))
                }
                aria-label="Filtrar por estado"
                className={fieldCls}
              >
                <option value="">Todos los estados</option>
                {[...KANBAN_STATUSES, ...CLOSED_STATUSES].map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
              <select
                value={filters.agent}
                onChange={(e) => setFilters((f) => ({ ...f, agent: e.target.value }))}
                aria-label="Filtrar por agente asignado"
                className={fieldCls}
              >
                <option value="">Todos los agentes</option>
                <option value="none">Sin asignar</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </select>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="rounded-xl px-3 py-2 text-[12px] font-semibold text-[#8b6d3b] transition hover:bg-[#f7f2e8]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          </div>
        )}

        {/* Contenido */}
        {loading ? (
          <p className="mt-10 text-[14px] text-[#5d7268]">Cargando candidatas…</p>
        ) : empty ? (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <Radar className="mx-auto h-9 w-9 text-[#d7b56d]" />
            <h2 className="nakma-display mt-4 text-xl font-semibold text-[#132a20]">
              Sin candidatas todavía
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#5d7268]">
              El radar aún no ha enviado datos. Cuando el rastreador de
              portales encuentre propiedades que calcen con las reglas de
              NAKMA, van a aparecer acá para que el equipo las apruebe,
              contacte al propietario y las convierta en exclusivas.
            </p>
            {loadFailed && (
              <p className="mx-auto mt-3 max-w-md text-[12px] text-[#9ba0a4]">
                (Si el radar ya corrió, verificá que la migración del radar
                esté aplicada en Supabase.)
              </p>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <p className="text-[15px] text-[#5d7268]">
              Ninguna candidata coincide con los filtros seleccionados.
            </p>
          </div>
        ) : view === "tabla" ? (
          <ProspectTable prospects={sortProspects(filtered)} profiles={profiles} />
        ) : (
          <>
            {/* Kanban con scroll horizontal */}
            {visibleColumns.length > 0 && (
            <div className="mt-8 flex snap-x gap-4 overflow-x-auto pb-4">
              {visibleColumns.map((status) => (
                <div
                  key={status}
                  className="w-[300px] shrink-0 snap-start sm:w-[330px]"
                >
                  <div className="flex items-center gap-2 px-1">
                    <span
                      className={`h-2 w-2 rounded-full ${STATUS_META[status].dot}`}
                    />
                    <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.18em] text-[#132a20]">
                      {STATUS_META[status].label}
                    </h2>
                    <span className="rounded-full bg-[#f3ead7] px-2 py-0.5 text-[11px] font-semibold text-[#8b6d3b]">
                      {byStatus[status].length}
                    </span>
                  </div>
                  <div className="mt-3 space-y-3 rounded-2xl bg-[#f5f1e7]/60 p-3">
                    {byStatus[status].length === 0 ? (
                      <p className="px-2 py-6 text-center text-[12px] text-[#9ba0a4]">
                        Sin candidatas en esta columna.
                      </p>
                    ) : (
                      byStatus[status].map((p) => (
                        <ProspectCard
                          key={p.id}
                          prospect={p}
                          profiles={profiles}
                          busy={busyId === p.id}
                          onAction={handleAction}
                        />
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
            )}

            {/* Descartadas y perdidas */}
            {closedCount > 0 &&
              (!filters.status ||
                CLOSED_STATUSES.includes(filters.status)) && (
              <details className="group mt-6 rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="h-4 w-4 text-[#8b6d3b] transition group-open:rotate-180" />
                  <span className="nakma-body text-[12px] font-semibold uppercase tracking-[0.18em] text-[#132a20]">
                    Descartadas y perdidas
                  </span>
                  <span className="rounded-full bg-[#f3ead7] px-2 py-0.5 text-[11px] font-semibold text-[#8b6d3b]">
                    {closedCount}
                  </span>
                </summary>
                <ul className="border-t border-[#f0e9da] px-5 py-2">
                  {CLOSED_STATUSES.flatMap((s) => byStatus[s]).map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#f0e9da] py-3 last:border-b-0"
                    >
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_META[p.status].chip}`}
                      >
                        {STATUS_SINGULAR[p.status]}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#132a20]">
                        {p.title ?? "(Sin título)"}
                      </span>
                      <span className="text-[12px] text-[#5d7268]">
                        {zoneLabel(p.zone)} · {fmtUSD(p.price_usd)}
                        {p.rejected_reason ? ` · ${p.rejected_reason}` : ""}
                        {` · ${fmtDate(p.updated_at)}`}
                      </span>
                      {p.source_url && (
                        <a
                          href={p.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12px] font-semibold text-[#8b6d3b] hover:underline"
                        >
                          Ver anuncio
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>

      {/* Modales */}
      {modal?.kind === "reject" && (
        <RejectModal
          prospect={modal.prospect}
          onClose={() => setModal(null)}
          onConfirm={(reason) => decide(modal.prospect, "rejected", reason)}
        />
      )}
      {modal?.kind === "assign" && (
        <AssignModal
          prospect={modal.prospect}
          profiles={profiles}
          onClose={() => setModal(null)}
          onConfirm={(agentId) =>
            updateProspect(
              modal.prospect,
              { assigned_to: agentId },
              "assigned",
              { to: agentId },
              agentId ? "Agente asignado." : "Candidata sin asignar."
            )
          }
        />
      )}
      {modal?.kind === "note" && (
        <NoteModal
          prospect={modal.prospect}
          onClose={() => setModal(null)}
          onConfirm={(note) =>
            updateProspect(
              modal.prospect,
              { notes: note || null },
              "note",
              { note },
              "Nota guardada."
            )
          }
        />
      )}
      {modal?.kind === "contact" && (
        <ContactModal
          prospect={modal.prospect}
          onClose={() => setModal(null)}
          onConfirm={(channel, dateISO) =>
            registerContact(modal.prospect, channel, dateISO)
          }
        />
      )}
      {modal?.kind === "meeting" && (
        <MeetingModal
          prospect={modal.prospect}
          onClose={() => setModal(null)}
          onConfirm={(dateISO) =>
            updateProspect(
              modal.prospect,
              { status: "meeting" },
              "meeting",
              { date: dateISO },
              "Cita agendada."
            )
          }
        />
      )}
      {modal?.kind === "listed" && (
        <ListedModal
          prospect={modal.prospect}
          onClose={() => setModal(null)}
          onConfirm={(createDraft) => markListed(modal.prospect, createDraft)}
        />
      )}
      {modal?.kind === "message" && (
        <MessageModal prospect={modal.prospect} onClose={() => setModal(null)} />
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <p
              key={t.id}
              role="status"
              className={`pointer-events-auto max-w-md rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-[0_16px_40px_rgba(19,42,32,0.25)] ${
                t.tone === "ok"
                  ? "bg-[#163126] text-white"
                  : "bg-[#9c3d2e] text-white"
              }`}
            >
              {t.text}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
