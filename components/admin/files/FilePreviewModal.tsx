"use client";

import { useEffect, useState } from "react";
import { X, ExternalLink, Download, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { KIND_META, formatDate, formatSize, kindOf } from "./fileUtils";

export type PreviewFile = {
  /** Ruta completa dentro del bucket "archivos". */
  path: string;
  name: string;
  size: number | null;
  updatedAt: string | null;
};

export default function FilePreviewModal({
  file,
  onClose,
  onDeleted,
}: {
  file: PreviewFile;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(true);
  const [busy, setBusy] = useState(false);

  const kind = kindOf(file.name);
  const meta = KIND_META[kind];
  const Icon = meta.icon;

  useEffect(() => {
    let alive = true;
    setUrl(null);
    setLoadingUrl(true);
    if (!supabase) {
      setLoadingUrl(false);
      return;
    }
    supabase.storage
      .from("archivos")
      .createSignedUrl(file.path, 3600)
      .then(({ data }) => {
        if (!alive) return;
        setUrl(data?.signedUrl ?? null);
        setLoadingUrl(false);
      });
    return () => {
      alive = false;
    };
  }, [file.path]);

  // Cerrar con Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleOpen() {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleDownload() {
    if (!supabase) return;
    setBusy(true);
    const { data } = await supabase.storage
      .from("archivos")
      .createSignedUrl(file.path, 3600, { download: true });
    setBusy(false);
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      window.alert("No fue posible generar el enlace de descarga.");
    }
  }

  async function handleDelete() {
    if (!supabase) return;
    if (
      !window.confirm(
        `¿Eliminar "${file.name}" de forma permanente? Esta acción no se puede deshacer.`
      )
    )
      return;
    setBusy(true);
    const { data, error } = await supabase.storage
      .from("archivos")
      .remove([file.path]);
    setBusy(false);
    if (error || !data || data.length === 0) {
      window.alert("Solo Dueño/Administración pueden eliminar archivos.");
      return;
    }
    onDeleted();
  }

  const btn =
    "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[12px] font-semibold transition disabled:opacity-40";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Encabezado */}
        <div className="flex items-center justify-between border-b border-[#eef2ed] px-5 py-3.5">
          <div className="min-w-0">
            <p className="nakma-body truncate text-[14px] font-semibold text-[#163126]">
              {file.name}
            </p>
            <p className="text-[11px] text-[#5d7268]">
              {meta.label} · {formatSize(file.size)}
              {file.updatedAt ? ` · ${formatDate(file.updatedAt)}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5d7268] transition hover:bg-[#f7f2e8] hover:text-[#163126]"
            title="Cerrar"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Vista previa */}
        <div className="flex min-h-[260px] items-center justify-center bg-[#f7f2e8] p-6">
          {loadingUrl ? (
            <Loader2 className="h-7 w-7 animate-spin text-[#8b6d3b]" />
          ) : kind === "image" && url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={file.name}
              className="max-h-[55vh] w-auto max-w-full rounded-xl object-contain shadow-[0_8px_24px_rgba(22,49,38,0.12)]"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#e6ddc9] bg-white">
                <Icon className={`h-10 w-10 ${meta.className}`} />
              </span>
              <p className="max-w-sm text-[13px] text-[#5d7268]">
                Este tipo de archivo no tiene vista previa. Puede abrirlo en una
                pestaña nueva o descargarlo.
              </p>
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef2ed] px-5 py-4">
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className={`${btn} border border-red-200 text-red-600 hover:bg-red-50`}
          >
            <Trash2 className="h-4 w-4" /> Eliminar
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={busy || loadingUrl}
              className={`${btn} border border-[#dfe5e0] text-[#163126] hover:bg-[#f7f2e8]`}
            >
              <Download className="h-4 w-4" /> Descargar
            </button>
            <button
              type="button"
              onClick={handleOpen}
              disabled={!url}
              className={`${btn} bg-[#163126] text-white hover:opacity-90`}
            >
              <ExternalLink className="h-4 w-4" /> Abrir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
