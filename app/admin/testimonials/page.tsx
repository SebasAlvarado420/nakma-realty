"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Globe2,
  Home,
  Loader2,
  MessageSquareQuote,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import TestimonialForm, {
  type Testimonial,
} from "@/components/admin/testimonials/TestimonialForm";

const TRUNCATE_AT = 180;

function formatDate(iso: string | null): string {
  if (!iso) return "";
  // happened_at es un `date` (YYYY-MM-DD); lo armamos como fecha local.
  const d = new Date(`${iso}T00:00:00`);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
}

function TruncatedText({
  label,
  text,
  expanded,
  onToggle,
}: {
  label: string;
  text: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const needsTruncate = text.length > TRUNCATE_AT;
  const shown = expanded || !needsTruncate ? text : `${text.slice(0, TRUNCATE_AT).trimEnd()}…`;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b6d3b]">
        {label}
      </p>
      <p className="nakma-body mt-1 whitespace-pre-line text-[14px] leading-relaxed text-[#163126]">
        “{shown}”
        {needsTruncate && (
          <button
            type="button"
            onClick={onToggle}
            className="ml-2 text-[12px] font-semibold text-[#8b6d3b] underline-offset-2 hover:underline"
          >
            {expanded ? "Ver menos" : "Ver más"}
          </button>
        )}
      </p>
    </div>
  );
}

function VisibleSwitch({
  on,
  busy,
  onToggle,
}: {
  on: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={busy}
      onClick={onToggle}
      title={on ? "Visible en el sitio público" : "Oculto del sitio público"}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
        on ? "bg-[#163126]" : "bg-[#d8d3c6]"
      } ${busy ? "opacity-60" : ""}`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition ${
          on ? "translate-x-[22px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}

export default function AdminTestimonialsPage() {
  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Formulario: cerrado, nuevo, o editando uno existente.
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Testimonial | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase no está configurado; no se pueden cargar los testimonios.");
      setLoading(false);
      return;
    }
    const { data, error: err } = await supabase
      .from("testimonials")
      .select(
        "id, created_at, name, country, text_en, text_es, photo_url, property_code, happened_at, visible, sort"
      )
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false });
    if (err) {
      setError("No se pudieron cargar los testimonios. Revisá la conexión e intentá de nuevo.");
      setLoading(false);
      return;
    }
    setItems((data ?? []) as Testimonial[]);
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
    setConfirmingDeleteId(null);
  }

  function openEdit(t: Testimonial) {
    setEditing(t);
    setFormOpen(true);
    setConfirmingDeleteId(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaved() {
    setFormOpen(false);
    setEditing(null);
    await load();
  }

  async function toggleVisible(t: Testimonial) {
    if (!supabase || togglingId) return;
    setTogglingId(t.id);
    setError("");
    const next = !t.visible;
    // Actualización optimista: el switch responde al instante.
    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, visible: next } : x)));
    const { error: err } = await supabase
      .from("testimonials")
      .update({ visible: next })
      .eq("id", t.id);
    if (err) {
      setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, visible: t.visible } : x)));
      setError(`No se pudo cambiar la visibilidad de «${t.name}». Intentá de nuevo.`);
    }
    setTogglingId(null);
  }

  async function handleDelete(t: Testimonial) {
    if (!supabase || deletingId) return;
    setDeletingId(t.id);
    setError("");
    const { error: err } = await supabase.from("testimonials").delete().eq("id", t.id);
    if (err) {
      setError(`No se pudo eliminar el testimonio de «${t.name}». ${err.message ?? ""}`.trim());
    } else {
      setItems((prev) => prev.filter((x) => x.id !== t.id));
      if (editing?.id === t.id) {
        setFormOpen(false);
        setEditing(null);
      }
    }
    setDeletingId(null);
    setConfirmingDeleteId(null);
  }

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
              Prueba social · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
              Testimonios
            </h1>
            <p className="mt-2 text-[15px] text-[#5d7268]">
              Administrá los testimonios de clientes que se muestran en el sitio público.
            </p>
          </div>
          {!formOpen && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#132a20]"
            >
              <Plus className="h-4 w-4" /> Nuevo testimonio
            </button>
          )}
        </div>

        {/* Recordatorio de autenticidad */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#d7b56d] bg-[#fdfaf3] p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8b6d3b]" />
          <p className="text-[13px] font-medium text-[#163126]">
            Solo testimonios REALES de clientes — se muestran en el sitio público y en Google.
          </p>
        </div>

        {error && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p className="text-[13px] text-red-700">{error}</p>
          </div>
        )}

        {formOpen && (
          <div className="mt-8">
            <TestimonialForm
              key={editing?.id ?? "new"}
              initial={editing}
              onCancel={() => {
                setFormOpen(false);
                setEditing(null);
              }}
              onSaved={handleSaved}
            />
          </div>
        )}

        {loading && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#8b6d3b]" />
            <p className="text-[14px] text-[#5d7268]">Cargando los testimonios…</p>
          </div>
        )}

        {!loading && items.length === 0 && !error && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white p-10 text-center shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <MessageSquareQuote className="mx-auto h-8 w-8 text-[#d7b56d]" />
            <p className="mt-3 text-[15px] font-semibold text-[#163126]">
              Todavía no hay testimonios — agregá el primero.
            </p>
            <p className="mt-1 text-[13px] text-[#5d7268]">
              Los testimonios visibles aparecen en el sitio público de NAKMA Realty.
            </p>
            {!formOpen && (
              <button
                type="button"
                onClick={openNew}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#d7b56d] bg-white px-4 py-2 text-[13px] font-semibold text-[#8b6d3b] transition hover:bg-[#8b6d3b] hover:text-white"
              >
                <Plus className="h-4 w-4" /> Nuevo testimonio
              </button>
            )}
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="mt-8 space-y-5">
            {items.map((t) => {
              const isExpanded = Boolean(expanded[t.id]);
              const toggleExpanded = () =>
                setExpanded((prev) => ({ ...prev, [t.id]: !prev[t.id] }));
              const date = formatDate(t.happened_at);
              return (
                <article
                  key={t.id}
                  className={`rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)] transition ${
                    t.visible ? "" : "opacity-70"
                  }`}
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      {t.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={t.photo_url}
                          alt={`Foto de ${t.name}`}
                          className="h-12 w-12 shrink-0 rounded-full border border-[#e6ddc9] object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f7f2e8] text-[#8b6d3b]">
                          <MessageSquareQuote className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="nakma-display truncate text-[16px] font-semibold text-[#163126]">
                          {t.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5d7268]">
                          {t.country && (
                            <span className="inline-flex items-center gap-1">
                              <Globe2 className="h-3.5 w-3.5 text-[#8b6d3b]" /> {t.country}
                            </span>
                          )}
                          {t.property_code && (
                            <span className="inline-flex items-center gap-1">
                              <Home className="h-3.5 w-3.5 text-[#8b6d3b]" /> {t.property_code}
                            </span>
                          )}
                          {date && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5 text-[#8b6d3b]" /> {date}
                            </span>
                          )}
                          <span className="rounded-full bg-[#f7f2e8] px-2 py-0.5 text-[11px] font-semibold text-[#8b6d3b]">
                            Orden {t.sort}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[12px] font-medium text-[#5d7268]">
                        {t.visible ? "Visible" : "Oculto"}
                      </span>
                      <VisibleSwitch
                        on={t.visible}
                        busy={togglingId === t.id}
                        onToggle={() => void toggleVisible(t)}
                      />
                      <span className="mx-1 h-5 w-px bg-[#f0ece3]" />
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        aria-label={`Editar el testimonio de ${t.name}`}
                        className="rounded-lg border border-[#dfe5e0] bg-white p-2 text-[#5d7268] transition hover:border-[#8b6d3b] hover:text-[#8b6d3b]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmingDeleteId === t.id ? (
                        <span className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === t.id}
                            onClick={() => void handleDelete(t)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-2 text-[12px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            {deletingId === t.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Eliminar
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === t.id}
                            onClick={() => setConfirmingDeleteId(null)}
                            className="rounded-lg border border-[#dfe5e0] bg-white px-2.5 py-2 text-[12px] font-semibold text-[#5d7268] transition hover:text-[#163126] disabled:opacity-60"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteId(t.id)}
                          aria-label={`Eliminar el testimonio de ${t.name}`}
                          className="rounded-lg border border-[#dfe5e0] bg-white p-2 text-[#5d7268] transition hover:border-red-300 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {confirmingDeleteId === t.id && (
                    <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                      ¿Seguro que querés eliminar este testimonio? Esta acción no se puede
                      deshacer.
                    </p>
                  )}

                  <div className="mt-5 grid gap-5 border-t border-[#f0ece3] pt-5 md:grid-cols-2">
                    <TruncatedText
                      label="Inglés"
                      text={t.text_en}
                      expanded={isExpanded}
                      onToggle={toggleExpanded}
                    />
                    <TruncatedText
                      label="Español"
                      text={t.text_es}
                      expanded={isExpanded}
                      onToggle={toggleExpanded}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
