"use client";

// Sección "Plantillas de mensajes" de Configuración (owner/admin/marketing).
// Edita message_templates: primer contacto de captación (ES/EN) y
// autorespuesta a leads (ES/EN). Guardado por plantilla con upsert
// sobre la llave compuesta (key, lang).
import { useEffect, useState } from "react";
import { Check, MessageSquareText, Save } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { AdminAccess } from "./useAdminAccess";

type TemplateKey = "first_contact" | "autoreply";
type Lang = "es" | "en";

type TemplateDef = {
  key: TemplateKey;
  lang: Lang;
  title: string;
  placeholder: string;
};

const DEFS: { heading: string; vars: string; items: TemplateDef[] }[] = [
  {
    heading: "Primer contacto de captación",
    vars: "Variables disponibles: {titulo} (título del anuncio), {zona}, {mediana_m2} (precio mediano por m² en la zona), {nombre_opt} (\", Nombre\" si se conoce; si no, vacío).",
    items: [
      {
        key: "first_contact",
        lang: "es",
        title: "Español",
        placeholder: "Mensaje de primer contacto en español…",
      },
      {
        key: "first_contact",
        lang: "en",
        title: "Inglés",
        placeholder: "First-contact message in English…",
      },
    ],
  },
  {
    heading: "Autorespuesta a leads",
    vars: "Variables disponibles: {nombre} (nombre del lead), {propiedad} (título de la propiedad consultada).",
    items: [
      {
        key: "autoreply",
        lang: "es",
        title: "Español",
        placeholder:
          "Dejalo vacío para usar la plantilla de fábrica del sistema. Escribí aquí solo si querés reemplazarla.",
      },
      {
        key: "autoreply",
        lang: "en",
        title: "Inglés",
        placeholder:
          "Leave empty to use the system's built-in template. Write here only to replace it.",
      },
    ],
  },
];

type Drafts = Record<string, string>;

const idOf = (key: TemplateKey, lang: Lang) => `${key}:${lang}`;

export default function MessageTemplates({ access }: { access: AdminAccess }) {
  const [drafts, setDrafts] = useState<Drafts>({});
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError("Supabase no está configurado.");
      return;
    }
    let alive = true;
    void supabase
      .from("message_templates")
      .select("key, lang, body")
      .in("key", ["first_contact", "autoreply"])
      .then(({ data, error: err }) => {
        if (!alive) return;
        setLoading(false);
        if (err) {
          setMissingTable(true);
          return;
        }
        const next: Drafts = {};
        for (const row of (data ?? []) as { key: string; lang: string; body: string | null }[]) {
          next[`${row.key}:${row.lang}`] = row.body ?? "";
        }
        setDrafts(next);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function save(key: TemplateKey, lang: Lang) {
    if (!supabase) return;
    const id = idOf(key, lang);
    const body = (drafts[id] ?? "").trim();
    if (!body) {
      // body es NOT NULL en la tabla: una plantilla vacía no se guarda.
      // Para autoreply, vacío significa "usar la de fábrica" (no crear fila).
      setError(
        key === "autoreply"
          ? "La autorespuesta quedó vacía: se seguirá usando la plantilla de fábrica (no se guardó nada)."
          : "La plantilla de primer contacto no puede quedar vacía."
      );
      return;
    }
    setSavingId(id);
    setError("");
    const { error: err } = await supabase
      .from("message_templates")
      .upsert(
        { key, lang, body, updated_at: new Date().toISOString() },
        { onConflict: "key,lang" }
      );
    setSavingId(null);
    if (err) {
      setError("No se pudo guardar: " + err.message);
      return;
    }
    setSavedId(id);
  }

  // Visible para owner, admin y marketing (RLS también lo exige al escribir).
  if (
    access.role !== undefined &&
    access.role !== null &&
    !["owner", "admin", "marketing"].includes(access.role)
  ) {
    return null;
  }

  return (
    <section className="mt-10 rounded-[22px] border border-[#ece6da] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)] md:p-8">
      <div className="flex items-center gap-2.5">
        <MessageSquareText className="h-5 w-5 text-[#8b6d3b]" />
        <h2 className="text-xl font-semibold text-[#163126]">
          Plantillas de mensajes
        </h2>
      </div>
      <p className="mt-1.5 text-[13.5px] text-[#5d7268]">
        Textos que usa el sistema al contactar propietarios del radar y al
        responder automáticamente a los leads. Las variables entre llaves se
        reemplazan al enviar.
      </p>

      {loading && <p className="mt-5 text-[13px] text-[#9ba0a4]">Cargando…</p>}

      {missingTable && !loading && (
        <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          Corré la migración 0005 en Supabase
          (supabase/migrations/20261228000005_radar_vendedores.sql) para habilitar
          las plantillas de mensajes.
        </p>
      )}

      {!loading && !missingTable && (
        <div className="mt-6 space-y-8">
          {DEFS.map(({ heading, vars, items }) => (
            <div key={heading}>
              <h3 className="text-[15px] font-semibold text-[#163126]">{heading}</h3>
              <p className="mt-1 text-[12px] text-[#9ba0a4]">{vars}</p>
              <div className="mt-3 space-y-5">
                {items.map(({ key, lang, title, placeholder }) => {
                  const id = idOf(key, lang);
                  return (
                    <div key={id}>
                      <label className="block text-[13px] font-semibold text-[#163126]">
                        {title}
                      </label>
                      <textarea
                        value={drafts[id] ?? ""}
                        onChange={(e) => {
                          setDrafts((prev) => ({ ...prev, [id]: e.target.value }));
                          if (savedId === id) setSavedId(null);
                        }}
                        placeholder={placeholder}
                        rows={5}
                        className="mt-2 w-full rounded-xl border border-[#dfe5e0] px-4 py-3 text-[14px] leading-relaxed text-[#163126] outline-none focus:border-[#8b6d3b]"
                      />
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void save(key, lang)}
                          disabled={savingId === id}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white transition hover:opacity-90 disabled:opacity-50"
                        >
                          {savedId === id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          {savingId === id
                            ? "Guardando…"
                            : savedId === id
                              ? "Guardado"
                              : "Guardar"}
                        </button>
                        {savedId === id && (
                          <span className="text-[12.5px] font-medium text-emerald-600">
                            Plantilla actualizada.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {error && <p className="text-[13px] text-red-600">{error}</p>}
        </div>
      )}
    </section>
  );
}
