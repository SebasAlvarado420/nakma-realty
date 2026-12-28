"use client";

// Fase 6 — "¿Cuánto vale su propiedad?" (/sell · /es/vender)
// Wizard de 3 pasos para captar vendedores: ubicación/tipo → detalles/fotos →
// contacto. Las fotos (opcionales, máx. 6) se suben al bucket PRIVADO
// 'seller-uploads' y solo se guardan los paths (el staff las ve desde el panel).
// La valuación la genera un sistema externo: aquí NO se calcula ningún valor.
// Textos locales EN/ES (patrón de PrivacyClient); forceLang fija el idioma en
// la ruta /es/vender.

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Lock,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import { useLang } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { zones } from "@/data/zones";
import { submitLead, isValidEmail } from "@/components/forms/lead-submit";
import { HoneypotField, ConsentCheckbox } from "@/components/forms/LeadFormFields";

/* --------------------------------- i18n -------------------------------- */

const COPY = {
  en: {
    kicker: "Sell with NAKMA",
    title: "How much is your property worth?",
    sub: "Tell us about your property in 3 short steps and receive a professional price report — free of charge.",
    bullets: [
      { icon: TrendingUp, text: "Valuation based on real market data" },
      { icon: ShieldCheck, text: "No commitment — you decide what's next" },
      { icon: Lock, text: "100% confidential" },
    ],
    stepLabel: (n: number) => `Step ${n} of 3`,
    steps: ["Location & type", "Property details", "Your contact"],
    zone: "Zone",
    zonePlaceholder: "Select a zone",
    otherZone: "Other / not listed",
    exactLocation: "Exact location",
    exactLocationPh: "Neighborhood, community or address reference",
    propertyType: "Property type",
    types: { home: "Home", condo: "Condo", land: "Land", commercial: "Commercial" },
    landM2: "Land area (m²)",
    constructionM2: "Construction area (m²)",
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    condition: "Overall condition",
    conditions: {
      excellent: "Excellent",
      good: "Good",
      "needs-work": "Needs work",
    },
    photos: "Photos (optional)",
    photosHint: "Up to 6 images. They help us refine your report.",
    addPhotos: "Add photos",
    removePhoto: "Remove photo",
    name: "Name",
    email: "Email",
    whatsapp: "WhatsApp",
    back: "Back",
    next: "Continue",
    submit: "Request my price report",
    sending: "Sending…",
    uploading: "Uploading photos…",
    doneTitle: "Request received!",
    done: "You'll receive your price report within 24 hours.",
    errGeneric: "Something went wrong. Please try again.",
    errRate: "Too many requests. Please try again in a few minutes.",
    errStep1: "Please choose a zone and a property type.",
    errStep2: "Please complete the required fields.",
    errStep3: "Please enter your name, a valid email and accept the privacy policy.",
  },
  es: {
    kicker: "Venda con NAKMA",
    title: "¿Cuánto vale su propiedad?",
    sub: "Cuéntenos sobre su propiedad en 3 pasos cortos y reciba un informe profesional de precio — sin costo.",
    bullets: [
      { icon: TrendingUp, text: "Valoración con datos reales del mercado" },
      { icon: ShieldCheck, text: "Sin compromiso — usted decide el siguiente paso" },
      { icon: Lock, text: "100% confidencial" },
    ],
    stepLabel: (n: number) => `Paso ${n} de 3`,
    steps: ["Ubicación y tipo", "Detalles de la propiedad", "Su contacto"],
    zone: "Zona",
    zonePlaceholder: "Seleccione una zona",
    otherZone: "Otra / no está en la lista",
    exactLocation: "Ubicación exacta",
    exactLocationPh: "Barrio, residencial o referencia de dirección",
    propertyType: "Tipo de propiedad",
    types: { home: "Casa", condo: "Condominio", land: "Lote", commercial: "Comercial" },
    landM2: "Terreno (m²)",
    constructionM2: "Construcción (m²)",
    bedrooms: "Habitaciones",
    bathrooms: "Baños",
    condition: "Estado general",
    conditions: {
      excellent: "Excelente",
      good: "Bueno",
      "needs-work": "Necesita trabajo",
    },
    photos: "Fotos (opcional)",
    photosHint: "Hasta 6 imágenes. Nos ayudan a afinar su informe.",
    addPhotos: "Agregar fotos",
    removePhoto: "Quitar foto",
    name: "Nombre",
    email: "Correo",
    whatsapp: "WhatsApp",
    back: "Atrás",
    next: "Continuar",
    submit: "Solicitar mi informe de precio",
    sending: "Enviando…",
    uploading: "Subiendo fotos…",
    doneTitle: "¡Solicitud recibida!",
    done: "Recibirá su informe de precio en 24 horas.",
    errGeneric: "Algo salió mal. Intente de nuevo.",
    errRate: "Demasiadas solicitudes. Intente de nuevo en unos minutos.",
    errStep1: "Elija una zona y un tipo de propiedad.",
    errStep2: "Complete los campos requeridos.",
    errStep3: "Ingrese su nombre, un correo válido y acepte la política de privacidad.",
  },
} as const;

const TYPE_KEYS = ["home", "condo", "land", "commercial"] as const;
const CONDITION_KEYS = ["excellent", "good", "needs-work"] as const;
const MAX_PHOTOS = 6;

type PropertyType = (typeof TYPE_KEYS)[number];
type Condition = (typeof CONDITION_KEYS)[number];

/* ------------------------------ estilos base ---------------------------- */

const labelCls =
  "nakma-body text-[11px] uppercase tracking-[0.2em] text-[var(--nakma-dark,#163126)]/55";
const inputCls =
  "nakma-body mt-1 w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[var(--nakma-dark,#163126)] outline-none focus:border-[#8b6d3b]";

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9.-]/g, "_").replace(/\.\.+/g, ".").slice(0, 60);
}

/* -------------------------------- wizard -------------------------------- */

export default function SellWizard({ forceLang }: { forceLang?: "en" | "es" }) {
  const { lang: ctxLang } = useLang();
  const lang: "en" | "es" = forceLang ?? ctxLang;
  const c = COPY[lang] ?? COPY.en;

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Paso 1
  const [zone, setZone] = useState("");
  const [exactLocation, setExactLocation] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType | "">("");

  // Paso 2
  const [landM2, setLandM2] = useState("");
  const [constructionM2, setConstructionM2] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [condition, setCondition] = useState<Condition | "">("");
  const [files, setFiles] = useState<File[]>([]);

  // Paso 3
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");

  const [state, setState] = useState<"idle" | "uploading" | "sending" | "done">(
    "idle"
  );
  const [error, setError] = useState<string | null>(null);

  const isLand = propertyType === "land";
  const busy = state === "uploading" || state === "sending";

  function onPickFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list).filter((f) => f.type.startsWith("image/"));
    setFiles((prev) => [...prev, ...incoming].slice(0, MAX_PHOTOS));
  }

  function goNext() {
    setError(null);
    if (step === 1) {
      if (!zone || !propertyType) {
        setError(c.errStep1);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const needsConstruction = !isLand;
      if (
        !landM2.trim() ||
        (needsConstruction && !constructionM2.trim()) ||
        !condition
      ) {
        setError(c.errStep2);
        return;
      }
      setStep(3);
    }
  }

  function goBack() {
    setError(null);
    if (step === 2) setStep(1);
    if (step === 3) setStep(2);
  }

  async function uploadPhotos(): Promise<string[]> {
    if (!supabase || files.length === 0) return [];
    const paths: string[] = [];
    for (const file of files) {
      try {
        const path = `${Date.now()}-${sanitizeFileName(file.name)}`;
        const { data, error: upErr } = await supabase.storage
          .from("seller-uploads")
          .upload(path, file);
        // Bucket privado: guardamos SOLO el path (nada de getPublicUrl).
        if (!upErr && data?.path) paths.push(data.path);
      } catch {
        // Las fotos son opcionales: una subida fallida no bloquea el lead.
      }
    }
    return paths;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || state === "done") return;
    setError(null);
    if (name.trim().length < 2 || !isValidEmail(email) || !consent) {
      setError(c.errStep3);
      return;
    }

    setState("uploading");
    const photoPaths = await uploadPhotos();

    setState("sending");
    const result = await submitLead(
      {
        lead_type: "seller",
        source: "valuation",
        name,
        email,
        whatsapp,
        language: lang,
        payload: {
          zone,
          exact_location: exactLocation.trim(),
          property_type: propertyType,
          land_m2: Number(landM2) || null,
          construction_m2: isLand ? null : Number(constructionM2) || null,
          bedrooms: isLand ? null : Number(bedrooms) || null,
          bathrooms: isLand ? null : Number(bathrooms) || null,
          condition,
          photo_paths: photoPaths,
        },
      },
      hp
    );

    if (result.ok) {
      setState("done");
    } else {
      setState("idle");
      setError(result.rateLimited ? c.errRate : c.errGeneric);
    }
  }

  /* ------------------------------- éxito ------------------------------- */

  if (state === "done") {
    return (
      <section className="bg-[var(--nakma-cream,#f7f2e8)] px-4 pb-24 pt-32 md:px-10">
        <div className="mx-auto max-w-xl rounded-3xl border border-[#e6ddc9] bg-white p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#163126]">
            <Check className="h-7 w-7 text-[#d7b56d]" />
          </span>
          <h1 className="nakma-display mt-5 text-3xl font-semibold text-[var(--nakma-dark,#163126)]">
            {c.doneTitle}
          </h1>
          <p className="nakma-body mt-3 text-[15px] leading-relaxed text-[var(--nakma-dark,#163126)]/70">
            {c.done}
          </p>
        </div>
      </section>
    );
  }

  /* ------------------------------- wizard ------------------------------ */

  return (
    <section className="bg-[var(--nakma-cream,#f7f2e8)] px-4 pb-24 pt-32 md:px-10">
      <div className="mx-auto max-w-2xl">
        {/* Hero corto */}
        <header className="text-center">
          <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[var(--nakma-olive,#8b6d3b)]">
            {c.kicker}
          </p>
          <h1 className="nakma-display mt-2 text-4xl font-semibold leading-tight text-[var(--nakma-dark,#163126)] md:text-5xl">
            {c.title}
          </h1>
          <p className="nakma-body mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--nakma-dark,#163126)]/65">
            {c.sub}
          </p>
          <ul className="mx-auto mt-6 flex max-w-xl flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-center sm:gap-6">
            {c.bullets.map((b) => (
              <li key={b.text} className="flex items-center gap-2">
                <b.icon className="h-4 w-4 shrink-0 text-[var(--nakma-olive,#8b6d3b)]" />
                <span className="nakma-body text-[13px] text-[var(--nakma-dark,#163126)]/75">
                  {b.text}
                </span>
              </li>
            ))}
          </ul>
        </header>

        {/* Indicador de progreso */}
        <div className="mt-10" aria-label={c.stepLabel(step)}>
          <div className="flex items-center justify-between">
            {c.steps.map((label, i) => {
              const n = i + 1;
              const active = n === step;
              const done = n < step;
              return (
                <div key={label} className="flex flex-1 flex-col items-center gap-1.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] ${
                      done
                        ? "bg-[#163126] text-[#d7b56d]"
                        : active
                          ? "border-2 border-[#163126] bg-white text-[#163126]"
                          : "border border-[#e6ddc9] bg-white text-[var(--nakma-dark,#163126)]/40"
                    }`}
                    aria-current={active ? "step" : undefined}
                  >
                    {done ? <Check className="h-4 w-4" /> : n}
                  </span>
                  <span
                    className={`nakma-body text-center text-[11px] leading-tight ${
                      active
                        ? "text-[var(--nakma-dark,#163126)]"
                        : "text-[var(--nakma-dark,#163126)]/45"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#e6ddc9]">
            <div
              className="h-full rounded-full bg-[var(--nakma-olive,#8b6d3b)] transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <form
          onSubmit={submit}
          className="mt-6 rounded-3xl border border-[#e6ddc9] bg-white p-6 md:p-10"
          noValidate
        >
          <HoneypotField value={hp} onChange={setHp} />

          {/* ------------------------- PASO 1 ------------------------- */}
          {step === 1 && (
            <div className="grid gap-4">
              <label className="block">
                <span className={labelCls}>{c.zone} *</span>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  required
                  className={inputCls}
                >
                  <option value="">{c.zonePlaceholder}</option>
                  {zones.map((z) => (
                    <option key={z.slug} value={z.slug}>
                      {z.name}
                    </option>
                  ))}
                  <option value="other">{c.otherZone}</option>
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>{c.exactLocation}</span>
                <input
                  type="text"
                  value={exactLocation}
                  onChange={(e) => setExactLocation(e.target.value)}
                  maxLength={200}
                  placeholder={c.exactLocationPh}
                  className={inputCls}
                />
              </label>
              <fieldset>
                <legend className={labelCls}>{c.propertyType} *</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TYPE_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPropertyType(k)}
                      aria-pressed={propertyType === k}
                      className={`nakma-body rounded-xl border px-3 py-2.5 text-[13.5px] transition ${
                        propertyType === k
                          ? "border-[#163126] bg-[#163126] text-white"
                          : "border-[#e6ddc9] bg-white text-[var(--nakma-dark,#163126)] hover:border-[#8b6d3b]"
                      }`}
                    >
                      {c.types[k]}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {/* ------------------------- PASO 2 ------------------------- */}
          {step === 2 && (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelCls}>{c.landM2} *</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={landM2}
                    onChange={(e) => setLandM2(e.target.value)}
                    required
                    className={inputCls}
                  />
                </label>
                {!isLand && (
                  <label className="block">
                    <span className={labelCls}>{c.constructionM2} *</span>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={constructionM2}
                      onChange={(e) => setConstructionM2(e.target.value)}
                      required
                      className={inputCls}
                    />
                  </label>
                )}
                {!isLand && (
                  <label className="block">
                    <span className={labelCls}>{c.bedrooms}</span>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(e.target.value)}
                      className={inputCls}
                    />
                  </label>
                )}
                {!isLand && (
                  <label className="block">
                    <span className={labelCls}>{c.bathrooms}</span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      inputMode="decimal"
                      value={bathrooms}
                      onChange={(e) => setBathrooms(e.target.value)}
                      className={inputCls}
                    />
                  </label>
                )}
              </div>

              <fieldset>
                <legend className={labelCls}>{c.condition} *</legend>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {CONDITION_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCondition(k)}
                      aria-pressed={condition === k}
                      className={`nakma-body rounded-xl border px-3 py-2.5 text-[13.5px] transition ${
                        condition === k
                          ? "border-[#163126] bg-[#163126] text-white"
                          : "border-[#e6ddc9] bg-white text-[var(--nakma-dark,#163126)] hover:border-[#8b6d3b]"
                      }`}
                    >
                      {c.conditions[k]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <span className={labelCls}>{c.photos}</span>
                <p className="nakma-body mt-1 text-[12.5px] text-[var(--nakma-dark,#163126)]/55">
                  {c.photosHint}
                </p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#8b6d3b]/50 bg-[#f7f2e8] px-4 py-3 transition hover:border-[#8b6d3b]">
                  <ImagePlus className="h-4 w-4 text-[var(--nakma-olive,#8b6d3b)]" />
                  <span className="nakma-body text-[13.5px] text-[var(--nakma-dark,#163126)]">
                    {c.addPhotos} ({files.length}/{MAX_PHOTOS})
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    disabled={files.length >= MAX_PHOTOS}
                    onChange={(e) => {
                      onPickFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
                {files.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {files.map((f, i) => (
                      <li
                        key={`${f.name}-${i}`}
                        className="flex items-center gap-1.5 rounded-full border border-[#e6ddc9] bg-[#f7f2e8] py-1 pl-3 pr-1.5"
                      >
                        <span className="nakma-body max-w-[140px] truncate text-[12px] text-[var(--nakma-dark,#163126)]/75">
                          {f.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`${c.removePhoto}: ${f.name}`}
                          onClick={() =>
                            setFiles((prev) => prev.filter((_, j) => j !== i))
                          }
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--nakma-dark,#163126)]/50 hover:bg-[#e6ddc9] hover:text-[var(--nakma-dark,#163126)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* ------------------------- PASO 3 ------------------------- */}
          {step === 3 && (
            <div className="grid gap-4">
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
              <div className="grid gap-4 sm:grid-cols-2">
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
                <label className="block">
                  <span className={labelCls}>{c.whatsapp}</span>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    maxLength={40}
                    autoComplete="tel"
                    placeholder="+506 8888 8888"
                    className={inputCls}
                  />
                </label>
              </div>
              <ConsentCheckbox lang={lang} checked={consent} onChange={setConsent} />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="nakma-body mt-4 rounded-xl bg-[#f6e7e2] px-4 py-2.5 text-[13px] text-[#9c3d2e]"
            >
              {error}
            </p>
          )}

          {/* ----------------------- navegación ----------------------- */}
          <div className="mt-6 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                disabled={busy}
                className="nakma-body inline-flex items-center gap-2 rounded-full border border-[#e6ddc9] px-6 py-3 text-[12px] uppercase tracking-[0.18em] text-[var(--nakma-dark,#163126)] transition hover:border-[#8b6d3b] disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                {c.back}
              </button>
            ) : (
              <span />
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                className="nakma-body inline-flex items-center gap-2 rounded-full bg-[#163126] px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-white transition hover:opacity-90"
              >
                {c.next}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!consent || busy}
                className="nakma-body inline-flex items-center gap-2 rounded-full bg-[#163126] px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {state === "uploading"
                  ? c.uploading
                  : state === "sending"
                    ? c.sending
                    : c.submit}
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
