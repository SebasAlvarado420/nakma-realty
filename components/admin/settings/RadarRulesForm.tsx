"use client";

// Sección "Reglas del radar" de Configuración (solo owner/admin).
// Edita la fila única (id = 1) de radar_rules: zonas y tipos permitidos,
// rango de precios y umbral de afinidad. El radar externo lee estas reglas
// antes de cada corrida.
import { useEffect, useState } from "react";
import { Check, Save, SlidersHorizontal } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { AdminAccess } from "./useAdminAccess";

const ZONES: { slug: string; label: string }[] = [
  { slug: "tamarindo", label: "Tamarindo" },
  { slug: "playa-negra", label: "Playa Negra" },
  { slug: "avellanas", label: "Avellanas" },
  { slug: "huacas", label: "Huacas" },
  { slug: "santa-rosa", label: "Santa Rosa" },
  { slug: "punta-leona", label: "Punta Leona" },
  { slug: "escazu", label: "Escazú" },
  { slug: "santa-ana", label: "Santa Ana" },
  { slug: "belen", label: "Belén" },
  { slug: "ciudad-colon", label: "Ciudad Colón" },
  { slug: "atenas", label: "Atenas" },
  { slug: "grecia", label: "Grecia" },
  { slug: "heredia", label: "Heredia" },
];

const TYPES: { slug: string; label: string }[] = [
  { slug: "lot", label: "Lote" },
  { slug: "house", label: "Casa" },
  { slug: "condo", label: "Condominio" },
  { slug: "apartment", label: "Apartamento" },
  { slug: "commercial", label: "Comercial" },
  { slug: "land", label: "Finca / terreno" },
];

type Rules = {
  allowed_zones: string[];
  allowed_types: string[];
  min_price: number;
  max_price: number;
  fit_threshold: number;
};

/** "1,250,000" ⇄ 1250000 — input de texto con separador de miles. */
function formatThousands(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "";
  return n.toLocaleString("en-US");
}

function parseThousands(s: string): number | null {
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition ${
        active
          ? "border-[#163126] bg-[#163126] text-white"
          : "border-[#dfe5e0] bg-white text-[#5d7268] hover:border-[#8b6d3b] hover:text-[#163126]"
      }`}
    >
      {label}
    </button>
  );
}

export default function RadarRulesForm({ access }: { access: AdminAccess }) {
  const [rules, setRules] = useState<Rules | null>(null);
  const [minPriceText, setMinPriceText] = useState("");
  const [maxPriceText, setMaxPriceText] = useState("");
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError("Supabase no está configurado.");
      return;
    }
    let alive = true;
    void supabase
      .from("radar_rules")
      .select("allowed_zones, allowed_types, min_price, max_price, fit_threshold")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (!alive) return;
        setLoading(false);
        if (err) {
          // 42P01 = la tabla no existe todavía.
          setMissingTable(true);
          return;
        }
        if (!data) {
          setMissingTable(true);
          return;
        }
        const next: Rules = {
          allowed_zones: (data.allowed_zones as string[] | null) ?? [],
          allowed_types: (data.allowed_types as string[] | null) ?? [],
          min_price: Number(data.min_price ?? 0),
          max_price: Number(data.max_price ?? 0),
          fit_threshold: Number(data.fit_threshold ?? 70),
        };
        setRules(next);
        setMinPriceText(formatThousands(next.min_price));
        setMaxPriceText(formatThousands(next.max_price));
      });
    return () => {
      alive = false;
    };
  }, []);

  function toggle(field: "allowed_zones" | "allowed_types", slug: string) {
    setRules((prev) => {
      if (!prev) return prev;
      const list = prev[field];
      const next = list.includes(slug)
        ? list.filter((s) => s !== slug)
        : [...list, slug];
      return { ...prev, [field]: next };
    });
    setSaved(false);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !rules) return;
    const min = parseThousands(minPriceText);
    const max = parseThousands(maxPriceText);
    if (min === null || max === null) {
      setError("Ingresá precio mínimo y máximo válidos.");
      return;
    }
    if (min > max) {
      setError("El precio mínimo no puede ser mayor que el máximo.");
      return;
    }
    if (rules.fit_threshold < 0 || rules.fit_threshold > 100) {
      setError("El umbral de afinidad debe estar entre 0 y 100.");
      return;
    }
    if (rules.allowed_zones.length === 0 || rules.allowed_types.length === 0) {
      setError("Dejá al menos una zona y un tipo permitidos.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: err } = await supabase
      .from("radar_rules")
      .update({
        allowed_zones: rules.allowed_zones,
        allowed_types: rules.allowed_types,
        min_price: min,
        max_price: max,
        fit_threshold: Math.round(rules.fit_threshold),
        updated_at: new Date().toISOString(),
        updated_by: access.userId,
      })
      .eq("id", 1);
    setSaving(false);
    if (err) {
      setError("No se pudo guardar: " + err.message);
      return;
    }
    setRules({ ...rules, min_price: min, max_price: max });
    setSaved(true);
  }

  // Solo owner/admin ven y editan las reglas.
  if (access.role !== undefined && access.role !== null && !["owner", "admin"].includes(access.role)) {
    return null;
  }

  return (
    <section className="mt-10 rounded-[22px] border border-[#ece6da] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)] md:p-8">
      <div className="flex items-center gap-2.5">
        <SlidersHorizontal className="h-5 w-5 text-[#8b6d3b]" />
        <h2 className="text-xl font-semibold text-[#163126]">Reglas del radar</h2>
      </div>
      <p className="mt-1.5 text-[13.5px] text-[#5d7268]">
        El radar de vendedores lee estas reglas antes de cada corrida: solo trae
        anuncios dentro de las zonas, tipos y precios permitidos.
      </p>

      {loading && <p className="mt-5 text-[13px] text-[#9ba0a4]">Cargando…</p>}

      {missingTable && !loading && (
        <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          Corré la migración 0005 en Supabase
          (supabase/migrations/20261228000005_radar_vendedores.sql) para habilitar
          las reglas del radar.
        </p>
      )}

      {rules && !loading && (
        <form onSubmit={onSave} className="mt-6 space-y-6">
          <div>
            <label className="block text-[13px] font-semibold text-[#163126]">
              Zonas permitidas
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ZONES.map(({ slug, label }) => (
                <Chip
                  key={slug}
                  label={label}
                  active={rules.allowed_zones.includes(slug)}
                  onClick={() => toggle("allowed_zones", slug)}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#163126]">
              Tipos de propiedad permitidos
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {TYPES.map(({ slug, label }) => (
                <Chip
                  key={slug}
                  label={label}
                  active={rules.allowed_types.includes(slug)}
                  onClick={() => toggle("allowed_types", slug)}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#163126]">
                Precio mínimo (USD)
              </label>
              <input
                inputMode="numeric"
                value={minPriceText}
                onChange={(e) => {
                  setMinPriceText(formatThousands(parseThousands(e.target.value)));
                  setSaved(false);
                }}
                placeholder="45,000"
                className="mt-2 w-full rounded-xl border border-[#dfe5e0] px-4 py-3 text-[14px] text-[#163126] outline-none focus:border-[#8b6d3b]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#163126]">
                Precio máximo (USD)
              </label>
              <input
                inputMode="numeric"
                value={maxPriceText}
                onChange={(e) => {
                  setMaxPriceText(formatThousands(parseThousands(e.target.value)));
                  setSaved(false);
                }}
                placeholder="3,000,000"
                className="mt-2 w-full rounded-xl border border-[#dfe5e0] px-4 py-3 text-[14px] text-[#163126] outline-none focus:border-[#8b6d3b]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#163126]">
              Umbral de afinidad (0–100)
            </label>
            <p className="mt-0.5 text-[11.5px] text-[#9ba0a4]">
              El radar solo trae candidatas con afinidad ≥ este valor.
            </p>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={rules.fit_threshold}
              onChange={(e) => {
                const n = Number(e.target.value);
                setRules((prev) =>
                  prev ? { ...prev, fit_threshold: Number.isFinite(n) ? n : 0 } : prev
                );
                setSaved(false);
              }}
              className="mt-2 w-32 rounded-xl border border-[#dfe5e0] px-4 py-3 text-[14px] text-[#163126] outline-none focus:border-[#8b6d3b]"
            />
          </div>

          {error && <p className="text-[13px] text-red-600">{error}</p>}

          <div className="flex items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-6 py-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saving ? "Guardando…" : saved ? "Guardado" : "Guardar reglas"}
            </button>
            {saved && (
              <span className="text-[13px] font-medium text-emerald-600">
                El radar usará estas reglas en su próxima corrida.
              </span>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
