"use client";

// Fase 6 — Calculadora de inversión (/invest · /es/invertir)
// Supuestos por zona desde `calculator_defaults` (Supabase); si el cliente es
// null o la consulta falla, se usan los mismos valores hardcodeados de la
// migración 20261227000003. Resultados EN VIVO (sin botón) + gate de informe
// completo que crea un lead buyer/calculator con todos los inputs y outputs.
// OJO: página NUEVA — no toca las claves i18n "invest.*" del home. Textos
// locales EN/ES (patrón de PrivacyClient); forceLang fija español en /es/invertir.

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { mkCalculatorResult } from "@/lib/analytics";
import { submitLead, isValidEmail } from "@/components/forms/lead-submit";
import { HoneypotField, ConsentCheckbox } from "@/components/forms/LeadFormFields";

/* ------------------------- supuestos por zona ------------------------- */

type ZoneDefaults = {
  occupancy: number; // 0..1
  nightly_rate: number; // USD/noche
  mgmt_pct: number; // 0..1
  maintenance_annual: number;
  insurance_annual: number;
  muni_tax_pct: number; // 0..1 (0.0025 = 0.25%)
  appreciation_pct: number; // 0..1
};

// Idénticos a la migración 20261227000003_calculator_sell.sql
const FALLBACK_DEFAULTS: Record<string, ZoneDefaults> = {
  tamarindo: { occupancy: 0.65, nightly_rate: 185, mgmt_pct: 0.2, maintenance_annual: 3600, insurance_annual: 1400, muni_tax_pct: 0.0025, appreciation_pct: 0.06 },
  "playa-negra": { occupancy: 0.55, nightly_rate: 150, mgmt_pct: 0.2, maintenance_annual: 3000, insurance_annual: 1200, muni_tax_pct: 0.0025, appreciation_pct: 0.05 },
  "playa-avellanas": { occupancy: 0.58, nightly_rate: 165, mgmt_pct: 0.2, maintenance_annual: 3000, insurance_annual: 1200, muni_tax_pct: 0.0025, appreciation_pct: 0.055 },
  escazu: { occupancy: 0.7, nightly_rate: 120, mgmt_pct: 0.15, maintenance_annual: 2400, insurance_annual: 1000, muni_tax_pct: 0.0025, appreciation_pct: 0.045 },
  "santa-ana": { occupancy: 0.7, nightly_rate: 115, mgmt_pct: 0.15, maintenance_annual: 2400, insurance_annual: 1000, muni_tax_pct: 0.0025, appreciation_pct: 0.045 },
  guanacaste: { occupancy: 0.6, nightly_rate: 160, mgmt_pct: 0.2, maintenance_annual: 3000, insurance_annual: 1200, muni_tax_pct: 0.0025, appreciation_pct: 0.055 },
};

const ZONE_OPTIONS = [
  { slug: "tamarindo", label: "Tamarindo" },
  { slug: "playa-negra", label: "Playa Negra" },
  { slug: "playa-avellanas", label: "Playa Avellanas" },
  { slug: "escazu", label: "Escazú" },
  { slug: "santa-ana", label: "Santa Ana" },
  { slug: "guanacaste", label: "Guanacaste" },
] as const;

/* --------------------------------- i18n -------------------------------- */

const COPY = {
  en: {
    kicker: "Invest in Costa Rica",
    title: "Vacation rental investment calculator",
    sub: "Pick a zone, adjust the assumptions and see your projected returns in real time.",
    zone: "Zone",
    assumptions: "Your assumptions",
    price: "Purchase price (USD)",
    downPct: "Down payment (%)",
    occupancy: "Occupancy (%)",
    nightlyRate: "Nightly rate (USD)",
    mgmtPct: "Management (%)",
    maintenance: "Maintenance / year (USD)",
    insurance: "Insurance / year (USD)",
    muniTax: "Municipal tax / year (USD)",
    muniTaxHint: "Auto: 0.25% of price — editable",
    appreciation: "Annual appreciation (%)",
    results: "Projected results",
    grossIncome: "Gross annual income",
    totalExpenses: "Total annual expenses",
    netIncome: "Net annual income",
    netYield: "Net yield",
    monthlyCashflow: "Monthly cash flow",
    value5y: "Estimated value in 5 years",
    disclaimer:
      "Estimate based on the assumptions shown; not financial advice.",
    gateTitle: "Get the full report with matching properties",
    gateSub:
      "We'll send you this projection plus current NAKMA listings that match these numbers.",
    name: "Name",
    email: "Email",
    btn: "Send me the report",
    sending: "Sending…",
    done: "We'll send it shortly.",
    errGeneric: "Something went wrong. Please try again.",
    errRate: "Too many requests. Please try again in a few minutes.",
    errFields: "Please enter your name, a valid email and accept the privacy policy.",
  },
  es: {
    kicker: "Invierta en Costa Rica",
    title: "Calculadora de inversión en alquiler vacacional",
    sub: "Elija una zona, ajuste los supuestos y vea su retorno proyectado en tiempo real.",
    zone: "Zona",
    assumptions: "Sus supuestos",
    price: "Precio de compra (USD)",
    downPct: "Pago inicial (%)",
    occupancy: "Ocupación (%)",
    nightlyRate: "Tarifa por noche (USD)",
    mgmtPct: "Administración (%)",
    maintenance: "Mantenimiento anual (USD)",
    insurance: "Seguros anual (USD)",
    muniTax: "Impuesto municipal anual (USD)",
    muniTaxHint: "Auto: 0.25% del precio — editable",
    appreciation: "Apreciación anual (%)",
    results: "Resultados proyectados",
    grossIncome: "Ingreso bruto anual",
    totalExpenses: "Gastos totales anuales",
    netIncome: "Ingreso neto anual",
    netYield: "Retorno neto",
    monthlyCashflow: "Flujo mensual",
    value5y: "Valor estimado a 5 años",
    disclaimer:
      "Estimación con los supuestos mostrados; no es asesoría financiera.",
    gateTitle: "Reciba el informe completo con propiedades que calzan",
    gateSub:
      "Le enviamos esta proyección junto con listings actuales de NAKMA que calzan con estos números.",
    name: "Nombre",
    email: "Correo",
    btn: "Enviarme el informe",
    sending: "Enviando…",
    done: "Se lo enviamos en breve.",
    errGeneric: "Algo salió mal. Intente de nuevo.",
    errRate: "Demasiadas solicitudes. Intente de nuevo en unos minutos.",
    errFields: "Ingrese su nombre, un correo válido y acepte la política de privacidad.",
  },
} as const;

/* ------------------------------ utilidades ----------------------------- */

const labelCls =
  "nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55";
const inputCls =
  "nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function fmtUsd(n: number): string {
  return Number.isFinite(n) ? usd.format(Math.round(n)) : "—";
}

function fmtPct(n: number): string {
  return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : "—";
}

function num(s: string): number {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/* ------------------------------ componente ----------------------------- */

export default function InvestCalculator({
  forceLang,
}: {
  forceLang?: "en" | "es";
}) {
  const { lang: ctxLang } = useLang();
  const lang: "en" | "es" = forceLang ?? ctxLang;
  const c = COPY[lang] ?? COPY.en;

  const [defaults, setDefaults] =
    useState<Record<string, ZoneDefaults>>(FALLBACK_DEFAULTS);

  // Inputs (strings para edición libre)
  const [zone, setZone] = useState<string>("tamarindo");
  const [price, setPrice] = useState("500000");
  const [downPct, setDownPct] = useState("30");
  const [occupancyPct, setOccupancyPct] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.occupancy * 100)
  );
  const [nightlyRate, setNightlyRate] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.nightly_rate)
  );
  const [mgmtPct, setMgmtPct] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.mgmt_pct * 100)
  );
  const [maintenance, setMaintenance] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.maintenance_annual)
  );
  const [insurance, setInsurance] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.insurance_annual)
  );
  const [muniTax, setMuniTax] = useState(
    String(500000 * FALLBACK_DEFAULTS.tamarindo.muni_tax_pct)
  );
  const [muniEdited, setMuniEdited] = useState(false);
  const [appreciationPct, setAppreciationPct] = useState(
    String(FALLBACK_DEFAULTS.tamarindo.appreciation_pct * 100)
  );

  // Gate del informe
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [gateState, setGateState] = useState<"idle" | "sending" | "done">("idle");
  const [gateError, setGateError] = useState<string | null>(null);

  function applyZone(slug: string, map: Record<string, ZoneDefaults>) {
    const d = map[slug] ?? FALLBACK_DEFAULTS.guanacaste;
    setOccupancyPct(String(Math.round(d.occupancy * 1000) / 10));
    setNightlyRate(String(d.nightly_rate));
    setMgmtPct(String(Math.round(d.mgmt_pct * 1000) / 10));
    setMaintenance(String(d.maintenance_annual));
    setInsurance(String(d.insurance_annual));
    setAppreciationPct(String(Math.round(d.appreciation_pct * 1000) / 10));
    setMuniTax(String(Math.round(num(price) * d.muni_tax_pct)));
    setMuniEdited(false);
  }

  // applyZone en un ref para que la carga asíncrona use el estado más reciente
  const applyZoneRef = useRef(applyZone);
  applyZoneRef.current = applyZone;
  const zoneRef = useRef(zone);
  zoneRef.current = zone;

  // Carga de defaults desde Supabase (fallback: hardcodeados de la migración)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from("calculator_defaults")
          .select("*");
        if (cancelled || error || !data || data.length === 0) return;
        const map: Record<string, ZoneDefaults> = { ...FALLBACK_DEFAULTS };
        for (const row of data as Array<Record<string, unknown>>) {
          const slug = String(row.zone ?? "");
          if (!slug) continue;
          map[slug] = {
            occupancy: Number(row.occupancy) || FALLBACK_DEFAULTS[slug]?.occupancy || 0.6,
            nightly_rate: Number(row.nightly_rate) || 150,
            mgmt_pct: Number(row.mgmt_pct) || 0.2,
            maintenance_annual: Number(row.maintenance_annual) || 3000,
            insurance_annual: Number(row.insurance_annual) || 1200,
            muni_tax_pct: Number(row.muni_tax_pct) || 0.0025,
            appreciation_pct: Number(row.appreciation_pct) || 0.05,
          };
        }
        setDefaults(map);
        // Refresca los supuestos visibles de la zona actual con los de la BD
        applyZoneRef.current(zoneRef.current, map);
      } catch {
        /* se quedan los fallbacks */
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  function onZoneChange(slug: string) {
    setZone(slug);
    applyZone(slug, defaults);
  }

  function onPriceChange(v: string) {
    setPrice(v);
    if (!muniEdited) {
      const d = defaults[zone] ?? FALLBACK_DEFAULTS.guanacaste;
      setMuniTax(String(Math.round(num(v) * d.muni_tax_pct)));
    }
  }

  /* ------------------------- cálculo en vivo ------------------------- */

  const out = useMemo(() => {
    const p = num(price);
    const occ = num(occupancyPct) / 100;
    const rate = num(nightlyRate);
    const mgmt = num(mgmtPct) / 100;
    const maint = num(maintenance);
    const ins = num(insurance);
    const muni = num(muniTax);
    const appr = num(appreciationPct) / 100;

    const nights = 365 * Math.min(Math.max(occ, 0), 1);
    const gross = nights * rate;
    const expenses = gross * mgmt + maint + ins + muni;
    const net = gross - expenses;
    const netYield = p > 0 ? net / p : NaN;
    const monthly = net / 12;
    const value5y = p > 0 ? p * Math.pow(1 + appr, 5) : NaN;

    return { price: p, gross, expenses, net, netYield, monthly, value5y };
  }, [price, occupancyPct, nightlyRate, mgmtPct, maintenance, insurance, muniTax, appreciationPct]);

  // Evento calculator_result con debounce (~800 ms)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!(out.price > 0)) return;
    debounceRef.current = setTimeout(() => {
      mkCalculatorResult({
        zone,
        price: out.price,
        net_yield: Number.isFinite(out.netYield)
          ? Math.round(out.netYield * 10000) / 10000
          : null,
      });
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [zone, out.price, out.netYield]);

  /* ----------------------------- gate lead ---------------------------- */

  async function submitGate(e: React.FormEvent) {
    e.preventDefault();
    if (gateState !== "idle") return;
    setGateError(null);
    if (name.trim().length < 2 || !isValidEmail(email) || !consent) {
      setGateError(c.errFields);
      return;
    }
    setGateState("sending");
    const result = await submitLead(
      {
        lead_type: "buyer",
        source: "calculator",
        name,
        email,
        language: lang,
        payload: {
          zone,
          purchase_price: num(price),
          down_payment_pct: num(downPct),
          occupancy_pct: num(occupancyPct),
          nightly_rate: num(nightlyRate),
          mgmt_pct: num(mgmtPct),
          maintenance_annual: num(maintenance),
          insurance_annual: num(insurance),
          muni_tax_annual: num(muniTax),
          appreciation_pct: num(appreciationPct),
          gross_annual_income: Math.round(out.gross),
          total_annual_expenses: Math.round(out.expenses),
          net_annual_income: Math.round(out.net),
          net_yield_pct: Number.isFinite(out.netYield)
            ? Math.round(out.netYield * 10000) / 100
            : null,
          monthly_cashflow: Math.round(out.monthly),
          value_5y: Number.isFinite(out.value5y) ? Math.round(out.value5y) : null,
        },
      },
      hp
    );
    if (result.ok) {
      setGateState("done");
    } else {
      setGateState("idle");
      setGateError(result.rateLimited ? c.errRate : c.errGeneric);
    }
  }

  /* -------------------------------- UI -------------------------------- */

  const bigCards = [
    { label: c.netIncome, value: fmtUsd(out.net) },
    { label: c.netYield, value: fmtPct(out.netYield) },
    { label: c.monthlyCashflow, value: fmtUsd(out.monthly) },
  ];
  const smallCards = [
    { label: c.grossIncome, value: fmtUsd(out.gross) },
    { label: c.totalExpenses, value: fmtUsd(out.expenses) },
    { label: c.value5y, value: fmtUsd(out.value5y) },
  ];

  return (
    <section className="bg-[var(--nakma-cream,#f7f2e8)] px-4 pb-24 pt-32 md:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Hero corto */}
        <header className="text-center">
          <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[var(--nakma-olive,#8b6d3b)]">
            {c.kicker}
          </p>
          <h1 className="nakma-display mt-2 text-4xl font-semibold leading-tight text-[var(--nakma-dark,#163126)] md:text-5xl">
            {c.title}
          </h1>
          <p className="nakma-body mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--nakma-dark,#163126)]/65">
            {c.sub}
          </p>
        </header>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
          {/* ----------------------- supuestos ----------------------- */}
          <div className="rounded-3xl border border-[#e6ddc9] bg-white p-6 md:p-8">
            <h2 className="nakma-display text-[20px] font-semibold text-[var(--nakma-dark,#163126)]">
              {c.assumptions}
            </h2>

            <label className="mt-4 block">
              <span className={labelCls}>{c.zone}</span>
              <select
                value={zone}
                onChange={(e) => onZoneChange(e.target.value)}
                className={inputCls}
              >
                {ZONE_OPTIONS.map((z) => (
                  <option key={z.slug} value={z.slug}>
                    {z.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>{c.price}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => onPriceChange(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.downPct}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  inputMode="numeric"
                  value={downPct}
                  onChange={(e) => setDownPct(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.occupancy}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  inputMode="decimal"
                  value={occupancyPct}
                  onChange={(e) => setOccupancyPct(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.nightlyRate}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={nightlyRate}
                  onChange={(e) => setNightlyRate(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.mgmtPct}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  inputMode="decimal"
                  value={mgmtPct}
                  onChange={(e) => setMgmtPct(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.maintenance}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={maintenance}
                  onChange={(e) => setMaintenance(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.insurance}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={insurance}
                  onChange={(e) => setInsurance(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>{c.muniTax}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={muniTax}
                  onChange={(e) => {
                    setMuniTax(e.target.value);
                    setMuniEdited(true);
                  }}
                  className={inputCls}
                />
                <span className="nakma-body mt-1 block text-[11.5px] text-[var(--nakma-dark,#163126)]/45">
                  {c.muniTaxHint}
                </span>
              </label>
              <label className="block">
                <span className={labelCls}>{c.appreciation}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={appreciationPct}
                  onChange={(e) => setAppreciationPct(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </div>

          {/* ----------------------- resultados ---------------------- */}
          <div className="flex flex-col gap-6">
            <div className="rounded-3xl bg-[#163126] p-6 md:p-8">
              <h2 className="nakma-display text-[20px] font-semibold text-white">
                {c.results}
              </h2>
              <div aria-live="polite" className="mt-5">
                <div className="grid gap-3">
                  {bigCards.map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl bg-white/5 px-5 py-4 ring-1 ring-white/10"
                    >
                      <p className="nakma-body text-[11px] uppercase tracking-[0.22em] text-[#d7b56d]">
                        {card.label}
                      </p>
                      <p className="nakma-display mt-1 text-[30px] font-semibold leading-none text-white">
                        {card.value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {smallCards.map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10"
                    >
                      <p className="nakma-body text-[10.5px] uppercase tracking-[0.18em] text-white/55">
                        {card.label}
                      </p>
                      <p className="nakma-display mt-1 text-[18px] font-semibold text-white">
                        {card.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="nakma-body mt-5 text-[12px] leading-relaxed text-white/55">
                {c.disclaimer}
              </p>
            </div>

            {/* --------------------- gate del informe --------------------- */}
            {gateState === "done" ? (
              <div className="rounded-3xl border border-[#e6ddc9] bg-white p-8 text-center">
                <Check className="mx-auto h-8 w-8 text-[#2e7d4f]" />
                <p className="nakma-body mt-3 text-[15px] text-[var(--nakma-dark,#163126)]">
                  {c.done}
                </p>
              </div>
            ) : (
              <form
                onSubmit={submitGate}
                className="rounded-3xl border border-[#e6ddc9] bg-white p-6 md:p-8"
                noValidate
              >
                <h2 className="nakma-display text-[20px] font-semibold text-[var(--nakma-dark,#163126)]">
                  {c.gateTitle}
                </h2>
                <p className="nakma-body mt-1 text-[13.5px] text-[var(--nakma-dark,#163126)]/65">
                  {c.gateSub}
                </p>

                <HoneypotField value={hp} onChange={setHp} />

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelCls}>{c.name} *</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={120}
                      autoComplete="name"
                      className={inputCls}
                    />
                  </label>
                  <label className="block">
                    <span className={labelCls}>{c.email} *</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      maxLength={200}
                      autoComplete="email"
                      className={inputCls}
                    />
                  </label>
                </div>

                <div className="mt-4">
                  <ConsentCheckbox
                    lang={lang}
                    checked={consent}
                    onChange={setConsent}
                  />
                </div>

                {gateError && (
                  <p
                    role="alert"
                    className="nakma-body mt-3 rounded-xl bg-[#f6e7e2] px-4 py-2.5 text-[13px] text-[#9c3d2e]"
                  >
                    {gateError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!consent || gateState === "sending"}
                  className="nakma-body mt-5 inline-flex items-center gap-2 rounded-full bg-[#163126] px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {gateState === "sending" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {gateState === "sending" ? c.sending : c.btn}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
