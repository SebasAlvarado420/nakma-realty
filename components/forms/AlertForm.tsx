"use client";

// "Avíseme de propiedades nuevas" — crea una alerta con doble opt-in.
// Reutilizable: en /listings (toma filtros activos), páginas de zona y fichas.
import { useState } from "react";
import Link from "next/link";
import { BellRing, Check, Loader2 } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { CONSENT_TEXT_VERSION } from "@/lib/consent";
import { attributionFields } from "@/lib/attribution";
import { mkAlertSubscribe } from "@/lib/analytics";
import { getVisitorId } from "@/lib/track";
import { zones } from "@/data/zones";

const COPY = {
  en: {
    title: "Get new properties first",
    sub: "Tell us what you're looking for and we'll email you new listings that match — before anyone else.",
    name: "Name",
    email: "Email",
    zone: "Zone",
    anyZone: "Any zone",
    type: "Property type",
    anyType: "Any type",
    maxPrice: "Max price (USD)",
    consent: "I agree to receive property alerts and accept the",
    privacy: "privacy policy",
    btn: "Create my alert",
    sending: "Creating…",
    done: "Almost there! Check your inbox and confirm your alert.",
    error: "Something went wrong. Please try again.",
    types: { home: "Home", condo: "Condo", land: "Land", commercial: "Commercial" },
  },
  es: {
    title: "Reciba propiedades nuevas primero",
    sub: "Cuéntenos qué busca y le enviaremos por correo los listings nuevos que calcen — antes que nadie.",
    name: "Nombre",
    email: "Correo",
    zone: "Zona",
    anyZone: "Cualquier zona",
    type: "Tipo de propiedad",
    anyType: "Cualquier tipo",
    maxPrice: "Precio máximo (USD)",
    consent: "Acepto recibir alertas de propiedades y la",
    privacy: "política de privacidad",
    btn: "Crear mi alerta",
    sending: "Creando…",
    done: "¡Casi listo! Revise su correo y confirme la alerta.",
    error: "Algo salió mal. Intente de nuevo.",
    types: { home: "Casa", condo: "Condominio", land: "Lote", commercial: "Comercial" },
  },
} as const;

const TYPE_KEYS = ["home", "condo", "land", "commercial"] as const;

export default function AlertForm({
  defaultZone,
  defaultType,
  defaultMaxPrice,
  compact = false,
}: {
  defaultZone?: string;
  defaultType?: string;
  defaultMaxPrice?: number;
  compact?: boolean;
}) {
  const { lang } = useLang();
  const c = COPY[lang] ?? COPY.en;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [zone, setZone] = useState(defaultZone ?? "");
  const [type, setType] = useState(defaultType ?? "");
  const [maxPrice, setMaxPrice] = useState(
    defaultMaxPrice ? String(defaultMaxPrice) : ""
  );
  const [consent, setConsentBox] = useState(false);
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent || state === "sending") return;
    setState("sending");
    try {
      const event_id = mkAlertSubscribe({
        zones: zone ? [zone] : [],
        types: type ? [type] : [],
      });
      const r = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name: name || null,
          language: lang,
          zones: zone ? [zone] : [],
          types: type ? [type] : [],
          max_price: maxPrice ? Number(maxPrice.replace(/[^0-9]/g, "")) || null : null,
          consent: true,
          consent_text_version: CONSENT_TEXT_VERSION,
          ...attributionFields(),
          event_id,
          visitor_id: getVisitorId(),
          website: hp,
        }),
      });
      const out = (await r.json()) as { ok?: boolean };
      setState(out.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-3xl border border-[#e6ddc9] bg-white p-8 text-center">
        <Check className="mx-auto h-8 w-8 text-[#2e7d4f]" />
        <p className="nakma-body mt-3 text-[15px] text-[var(--nakma-dark,#163126)]">
          {c.done}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className={`rounded-3xl border border-[#e6ddc9] bg-white ${compact ? "p-6" : "p-8 md:p-10"}`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#163126] text-[#d7b56d]">
          <BellRing className="h-4.5 w-4.5" />
        </span>
        <div>
          <h3 className="nakma-display text-[20px] font-semibold text-[var(--nakma-dark,#163126)]">
            {c.title}
          </h3>
          <p className="nakma-body mt-1 text-[13.5px] text-[var(--nakma-dark,#163126)]/65">
            {c.sub}
          </p>
        </div>
      </div>

      {/* honeypot */}
      <input
        type="text"
        name="website"
        value={hp}
        onChange={(e) => setHp(e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55">
            {c.name}
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            className="nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]"
          />
        </label>
        <label className="block">
          <span className="nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55">
            {c.email} *
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={200}
            className="nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]"
          />
        </label>
        <label className="block">
          <span className="nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55">
            {c.zone}
          </span>
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]"
          >
            <option value="">{c.anyZone}</option>
            {zones.map((z) => (
              <option key={z.slug} value={z.slug}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55">
            {c.type}
          </span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]"
          >
            <option value="">{c.anyType}</option>
            {TYPE_KEYS.map((k) => (
              <option key={k} value={k}>
                {c.types[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55">
            {c.maxPrice}
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="500000"
            className="nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]"
          />
        </label>
      </div>

      <label className="mt-4 flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsentBox(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#8b6d3b]"
        />
        <span className="nakma-body text-[12.5px] leading-relaxed text-[var(--nakma-dark,#163126)]/70">
          {c.consent}{" "}
          <Link href="/privacy" className="underline underline-offset-2">
            {c.privacy}
          </Link>
          .
        </span>
      </label>

      {state === "error" && (
        <p
          role="alert"
          className="nakma-body mt-3 rounded-xl bg-[#f6e7e2] px-4 py-2.5 text-[13px] text-[#9c3d2e]"
        >
          {c.error}
        </p>
      )}

      <button
        type="submit"
        disabled={!consent || state === "sending"}
        className="nakma-body mt-5 inline-flex items-center gap-2 rounded-full bg-[#163126] px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-white transition hover:opacity-90 disabled:opacity-40"
      >
        {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
        {state === "sending" ? c.sending : c.btn}
      </button>
    </form>
  );
}
