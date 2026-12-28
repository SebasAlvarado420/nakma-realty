"use client";

// Búsqueda global del panel: leads, propiedades y candidatas del radar.
// Busca al escribir (debounce 400 ms, mínimo 2 caracteres). Cada consulta es
// tolerante a errores: si una tabla no existe o la RLS la niega, ese grupo
// simplemente queda vacío sin romper el dashboard.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, Users, Building2, Radar, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type LeadHit = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  property_title: string | null;
};

type PropertyHit = {
  id: string;
  title: string | null;
  code: string | null;
  location: string | null;
};

type ProspectHit = {
  id: string;
  title: string | null;
  zone: string | null;
  price_usd: number | null;
};

type Results = {
  leads: LeadHit[];
  properties: PropertyHit[];
  prospects: ProspectHit[];
};

const EMPTY: Results = { leads: [], properties: [], prospects: [] };

/**
 * Patrón seguro para ilike dentro de .or(): escapa los comodines de SQL
 * (%, _, \) y quita los caracteres que rompen la sintaxis de PostgREST
 * (comas y paréntesis).
 */
function likePattern(q: string): string {
  const safe = q
    .replace(/[\\%_]/g, (m) => `\\${m}`)
    .replace(/[,()]/g, " ")
    .trim();
  return `%${safe}%`;
}

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

function GroupHeader({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <p className="flex items-center gap-1.5 px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8b6d3b]">
      <Icon className="h-3 w-3" /> {label}
    </p>
  );
}

const rowCls =
  "block rounded-lg px-3 py-2 transition hover:bg-[#f7f2e8] focus:bg-[#f7f2e8] focus:outline-none";

export default function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>(EMPTY);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);
  const boxRef = useRef<HTMLDivElement | null>(null);

  // Cerrar el panel al hacer clic fuera.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || !supabase) {
      setResults(EMPTY);
      setSearching(false);
      return;
    }
    setSearching(true);
    const mySeq = ++seq.current;
    const timer = setTimeout(async () => {
      const sb = supabase;
      if (!sb) return;
      const pat = likePattern(q);

      const [leads, properties, prospects] = await Promise.all([
        sb
          .from("leads")
          .select("id,name,email,phone,whatsapp,property_title")
          .or(
            `name.ilike.${pat},email.ilike.${pat},phone.ilike.${pat},whatsapp.ilike.${pat},property_title.ilike.${pat}`
          )
          .order("created_at", { ascending: false })
          .limit(5)
          .then((r) => (r.error ? [] : ((r.data ?? []) as LeadHit[])))
          .then(
            (v) => v,
            () => [] as LeadHit[]
          ),
        sb
          .from("properties")
          .select("id,title,code,location")
          .or(`title.ilike.${pat},code.ilike.${pat},location.ilike.${pat}`)
          .limit(5)
          .then((r) => (r.error ? [] : ((r.data ?? []) as PropertyHit[])))
          .then(
            (v) => v,
            () => [] as PropertyHit[]
          ),
        // Tolerante: la tabla del radar puede no existir todavía.
        sb
          .from("prospect_properties")
          .select("id,title,zone,price_usd")
          .ilike("title", pat)
          .limit(5)
          .then((r) => (r.error ? [] : ((r.data ?? []) as ProspectHit[])))
          .then(
            (v) => v,
            () => [] as ProspectHit[]
          ),
      ]);

      // Evitar que una respuesta vieja pise una búsqueda más reciente.
      if (seq.current !== mySeq) return;
      setResults({ leads, properties, prospects });
      setSearching(false);
      setOpen(true);
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const hasAny =
    results.leads.length > 0 ||
    results.properties.length > 0 ||
    results.prospects.length > 0;
  const showPanel = open && q.length >= 2;

  return (
    <div ref={boxRef} className="relative max-w-xl">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ba0a4]" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar leads, propiedades o candidatas del radar…"
          aria-label="Búsqueda global del panel"
          className="w-full rounded-2xl border border-[#e6ddc9] bg-white py-3 pl-10 pr-10 text-[14px] text-[#163126] shadow-[0_8px_24px_rgba(22,49,38,0.05)] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
        />
        {searching && (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#8b6d3b]" />
        )}
      </div>

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[420px] overflow-y-auto rounded-2xl border border-[#e6ddc9] bg-white p-1.5 shadow-[0_16px_40px_rgba(22,49,38,0.14)]">
          {!searching && !hasAny && (
            <p className="px-3 py-4 text-center text-[13px] text-[#5d7268]">
              Sin resultados para “{q}”.
            </p>
          )}
          {searching && !hasAny && (
            <p className="px-3 py-4 text-center text-[13px] text-[#5d7268]">
              Buscando…
            </p>
          )}

          {results.leads.length > 0 && (
            <div>
              <GroupHeader icon={Users} label="Leads" />
              {results.leads.map((l) => (
                <Link key={l.id} href="/admin/leads" className={rowCls}>
                  <p className="truncate text-[13.5px] font-medium text-[#163126]">
                    {l.name?.trim() || l.email?.trim() || l.phone?.trim() || l.whatsapp?.trim() || "Lead sin nombre"}
                  </p>
                  <p className="truncate text-[11.5px] text-[#5d7268]">
                    {l.property_title?.trim() || l.email?.trim() || "Sin propiedad asociada"}
                  </p>
                </Link>
              ))}
            </div>
          )}

          {results.properties.length > 0 && (
            <div>
              <GroupHeader icon={Building2} label="Propiedades" />
              {results.properties.map((p) => (
                <Link
                  key={p.id}
                  href={`/admin/properties/${p.id}/edit`}
                  className={rowCls}
                >
                  <p className="truncate text-[13.5px] font-medium text-[#163126]">
                    {p.code && (
                      <span className="font-semibold text-[#8b6d3b]">{p.code}</span>
                    )}
                    {p.code && p.title && " · "}
                    {p.title}
                  </p>
                  {p.location && (
                    <p className="truncate text-[11.5px] text-[#5d7268]">
                      {p.location}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}

          {results.prospects.length > 0 && (
            <div>
              <GroupHeader icon={Radar} label="Radar de vendedores" />
              {results.prospects.map((c) => (
                <Link key={c.id} href="/admin/captacion" className={rowCls}>
                  <p className="truncate text-[13.5px] font-medium text-[#163126]">
                    {c.title?.trim() || "Candidata sin título"}
                  </p>
                  <p className="truncate text-[11.5px] text-[#5d7268]">
                    {[c.zone, c.price_usd != null ? usd(c.price_usd) : null]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
