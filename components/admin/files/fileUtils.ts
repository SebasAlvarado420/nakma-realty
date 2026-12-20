// Utilidades del gestor de archivos del panel NAKMA.
import {
  File,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";

export type FileKind = "image" | "excel" | "pdf" | "word" | "video" | "other";

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
const EXCEL_EXT = ["xls", "xlsx", "csv"];
const WORD_EXT = ["doc", "docx"];
const VIDEO_EXT = ["mp4", "mov", "webm", "avi", "mkv", "m4v"];

export function extOf(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export function kindOf(name: string): FileKind {
  const ext = extOf(name);
  if (IMAGE_EXT.includes(ext)) return "image";
  if (EXCEL_EXT.includes(ext)) return "excel";
  if (ext === "pdf") return "pdf";
  if (WORD_EXT.includes(ext)) return "word";
  if (VIDEO_EXT.includes(ext)) return "video";
  return "other";
}

export const KIND_META: Record<
  FileKind,
  { icon: LucideIcon; className: string; label: string }
> = {
  image: { icon: ImageIcon, className: "text-[#8b6d3b]", label: "Imagen" },
  excel: { icon: FileSpreadsheet, className: "text-emerald-600", label: "Excel" },
  pdf: { icon: FileText, className: "text-[#b3402a]", label: "PDF" },
  word: { icon: FileText, className: "text-sky-700", label: "Word" },
  video: { icon: Film, className: "text-[#163126]", label: "Video" },
  other: { icon: File, className: "text-[#5d7268]", label: "Archivo" },
};

/** Tamaño legible: B / KB / MB / GB. */
export function formatSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0 || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString("es-CR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Normaliza un nombre de carpeta: minúsculas, sin acentos,
 * espacios → guiones, solo caracteres seguros para Storage.
 */
export function normalizeSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
}

/** Sanitiza el nombre de un archivo conservando su extensión. */
export function sanitizeFileName(raw: string): string {
  const idx = raw.lastIndexOf(".");
  const base = idx > 0 ? raw.slice(0, idx) : raw;
  const ext = idx > 0 ? raw.slice(idx + 1) : "";
  const cleanBase = normalizeSegment(base) || "archivo";
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, "");
  return cleanExt ? `${cleanBase}.${cleanExt}` : cleanBase;
}

/** Entrada de Storage ya aplanada para la UI. */
export type StorageEntry = {
  name: string;
  /** null = subcarpeta (así lo devuelve Storage.list). */
  id: string | null;
  updatedAt: string | null;
  size: number | null;
};

export const HIDDEN_FILES = [".keep", ".emptyFolderPlaceholder"];

export const DEFAULT_FOLDERS = [
  "propiedades",
  "marketing",
  "administrativo",
  "legal",
  "exceles",
];
