"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ImagePlus, Loader2, Save, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { uploadMedia } from "@/lib/properties-api";

/** Fila de la tabla public.testimonials. */
export type Testimonial = {
  id: string;
  created_at: string;
  name: string;
  country: string | null;
  text_en: string;
  text_es: string;
  photo_url: string | null;
  property_code: string | null;
  happened_at: string | null;
  visible: boolean;
  sort: number;
};

type Props = {
  /** Testimonio a editar, o null para crear uno nuevo. */
  initial: Testimonial | null;
  onCancel: () => void;
  /** Se llama después de guardar con éxito (para recargar la lista). */
  onSaved: () => Promise<void> | void;
};

const inputClass =
  "w-full rounded-xl border border-[#dfe5e0] bg-white px-3 py-2 text-[14px] text-[#163126] outline-none transition focus:border-[#8b6d3b] placeholder:text-[#9ba0a4]";

const labelClass = "block text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5d7268]";

export default function TestimonialForm({ initial, onCancel, onSaved }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [country, setCountry] = useState(initial?.country ?? "");
  const [textEn, setTextEn] = useState(initial?.text_en ?? "");
  const [textEs, setTextEs] = useState(initial?.text_es ?? "");
  const [propertyCode, setPropertyCode] = useState(initial?.property_code ?? "");
  const [happenedAt, setHappenedAt] = useState(initial?.happened_at ?? "");
  const [visible, setVisible] = useState(initial?.visible ?? true);
  const [sort, setSort] = useState(String(initial?.sort ?? 0));

  // Foto: URL ya guardada (si la hay) o archivo nuevo elegido.
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial?.photo_url ?? null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Vista previa local del archivo elegido (y limpieza del object URL).
  useEffect(() => {
    if (!photoFile) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const shownPhoto = preview ?? photoUrl;

  function pickPhoto(files: FileList | null) {
    const file = files?.[0] ?? null;
    if (file) setPhotoFile(file);
  }

  function removePhoto() {
    setPhotoFile(null);
    setPhotoUrl(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!name.trim() || !textEn.trim() || !textEs.trim()) {
      setError("Completá el nombre y el texto en inglés y en español — son obligatorios.");
      return;
    }
    if (!supabase) {
      setError("Supabase no está configurado; no se puede guardar.");
      return;
    }

    setSaving(true);
    try {
      let finalPhotoUrl = photoUrl;
      if (photoFile) {
        try {
          finalPhotoUrl = await uploadMedia(photoFile);
        } catch {
          setError("No se pudo subir la foto. Probá con otra imagen o guardá sin foto.");
          return;
        }
      }

      const parsedSort = Number.parseInt(sort, 10);
      const payload = {
        name: name.trim(),
        country: country.trim() || null,
        text_en: textEn.trim(),
        text_es: textEs.trim(),
        photo_url: finalPhotoUrl,
        property_code: propertyCode.trim() || null,
        happened_at: happenedAt || null,
        visible,
        sort: Number.isFinite(parsedSort) ? parsedSort : 0,
      };

      const { error: err } = initial
        ? await supabase.from("testimonials").update(payload).eq("id", initial.id)
        : await supabase.from("testimonials").insert(payload);

      if (err) {
        setError(`No se pudo guardar el testimonio. ${err.message ?? ""}`.trim());
        return;
      }
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-2xl border border-[#d7b56d] bg-[#fdfaf3] p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="nakma-display text-[18px] font-semibold text-[#163126]">
          {initial ? "Editar testimonio" : "Nuevo testimonio"}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cerrar formulario"
          className="rounded-lg p-1.5 text-[#5d7268] transition hover:bg-[#f0ece3] hover:text-[#163126]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p className="text-[13px] text-red-700">{error}</p>
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="t-name" className={labelClass}>
            Nombre del cliente *
          </label>
          <input
            id="t-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: John & Mary Smith"
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor="t-country" className={labelClass}>
            País
          </label>
          <input
            id="t-country"
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder="Ej: Estados Unidos"
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="t-text-en" className={labelClass}>
          Texto en inglés *
        </label>
        <textarea
          id="t-text-en"
          value={textEn}
          onChange={(e) => setTextEn(e.target.value)}
          rows={3}
          placeholder="What the client said, in English…"
          className={`mt-1.5 ${inputClass} resize-y`}
        />
      </div>

      <div className="mt-4">
        <label htmlFor="t-text-es" className={labelClass}>
          Texto en español *
        </label>
        <textarea
          id="t-text-es"
          value={textEs}
          onChange={(e) => setTextEs(e.target.value)}
          rows={3}
          placeholder="Lo que dijo el cliente, en español…"
          className={`mt-1.5 ${inputClass} resize-y`}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="t-code" className={labelClass}>
            Código de propiedad
          </label>
          <input
            id="t-code"
            type="text"
            value={propertyCode}
            onChange={(e) => setPropertyCode(e.target.value)}
            placeholder="Ej: NK12"
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor="t-date" className={labelClass}>
            Fecha
          </label>
          <input
            id="t-date"
            type="date"
            value={happenedAt}
            onChange={(e) => setHappenedAt(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor="t-sort" className={labelClass}>
            Orden
          </label>
          <input
            id="t-sort"
            type="number"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />
          <p className="mt-1 text-[11px] text-[#9ba0a4]">Menor número = aparece primero.</p>
        </div>
      </div>

      {/* Foto del cliente */}
      <div className="mt-4">
        <span className={labelClass}>Foto del cliente (opcional)</span>
        <div className="mt-2 flex items-center gap-4">
          {shownPhoto ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shownPhoto}
                alt="Foto del cliente"
                className="h-16 w-16 rounded-full border border-[#e6ddc9] object-cover"
              />
              <button
                type="button"
                onClick={removePhoto}
                aria-label="Quitar foto"
                className="absolute -right-1.5 -top-1.5 rounded-full border border-[#e6ddc9] bg-white p-0.5 text-[#5d7268] shadow-sm transition hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[#d7b56d] bg-white text-[#8b6d3b]">
              <ImagePlus className="h-5 w-5" />
            </span>
          )}
          <label className="cursor-pointer rounded-lg border border-[#d7b56d] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#8b6d3b] transition hover:bg-[#8b6d3b] hover:text-white">
            {shownPhoto ? "Cambiar foto" : "Subir foto"}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => pickPhoto(e.target.files)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#ece2cb] pt-5">
        <label className="flex cursor-pointer items-center gap-2 text-[14px] text-[#163126]">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => setVisible(e.target.checked)}
            className="h-4 w-4 accent-[#8b6d3b]"
          />
          Visible en el sitio público
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-xl border border-[#dfe5e0] bg-white px-4 py-2 text-[13px] font-semibold text-[#5d7268] transition hover:border-[#8b6d3b] hover:text-[#163126] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#132a20] disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Guardando…
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> {initial ? "Guardar cambios" : "Crear testimonio"}
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
