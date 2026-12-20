"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Folder,
  FolderPlus,
  Upload,
  Search,
  Home,
  ChevronRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  FolderOpen,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Role } from "@/lib/profile";
import FilePreviewModal, { type PreviewFile } from "./FilePreviewModal";
import {
  DEFAULT_FOLDERS,
  HIDDEN_FILES,
  KIND_META,
  type StorageEntry,
  formatDate,
  formatSize,
  kindOf,
  normalizeSegment,
  sanitizeFileName,
} from "./fileUtils";

const BUCKET = "archivos";

/** Roles que pueden ver la carpeta raíz `legal/` (la RLS lo exige server-side). */
const LEGAL_ROLES: Role[] = ["legal", "admin", "owner"];

type UploadItem = {
  name: string;
  status: "pending" | "uploading" | "done" | "error";
  message?: string;
};

type SearchRow = {
  name: string;
  updated_at: string | null;
  size: number | null;
};

export default function FilesManager() {
  const [path, setPath] = useState<string[]>([]);
  const [folders, setFolders] = useState<StorageEntry[]>([]);
  const [files, setFiles] = useState<StorageEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [role, setRole] = useState<Role | null>(null);

  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [creatingStructure, setCreatingStructure] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchRow[] | null>(null);

  const [preview, setPreview] = useState<PreviewFile | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const prefix = path.join("/");

  // ── Rol propio (para ocultar `legal/` a quien no corresponde) ──────────────
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let alive = true;
    client.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid || !alive) return;
      const { data: prof } = await client
        .from("profiles")
        .select("role")
        .eq("id", uid)
        .single();
      if (alive && prof?.role) setRole(prof.role as Role);
    });
    return () => {
      alive = false;
    };
  }, []);

  // ── Listar carpeta actual ──────────────────────────────────────────────────
  const load = useCallback(async () => {
    if (!supabase) {
      setErrorMsg("Supabase no está configurado en este entorno.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(prefix, { limit: 200, sortBy: { column: "name", order: "asc" } });
    if (error) {
      setFolders([]);
      setFiles([]);
      setErrorMsg(
        "No fue posible cargar esta carpeta. Verifique su conexión o sus permisos."
      );
      setLoading(false);
      return;
    }
    const entries: StorageEntry[] = (data ?? []).map((item) => ({
      name: item.name,
      id: item.id ?? null,
      updatedAt: item.updated_at ?? null,
      size:
        (item.metadata as { size?: number } | null | undefined)?.size ?? null,
    }));
    setFolders(entries.filter((e) => e.id === null));
    setFiles(
      entries.filter((e) => e.id !== null && !HIDDEN_FILES.includes(e.name))
    );
    setLoading(false);
  }, [prefix]);

  useEffect(() => {
    void load();
  }, [load]);

  // ── Miniaturas (URLs firmadas) para imágenes de la carpeta actual ──────────
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const imagePaths = files
      .filter((f) => kindOf(f.name) === "image")
      .map((f) => (prefix ? `${prefix}/${f.name}` : f.name));
    if (imagePaths.length === 0) return;
    let alive = true;
    client.storage
      .from(BUCKET)
      .createSignedUrls(imagePaths, 3600)
      .then(({ data }) => {
        if (!alive || !data) return;
        setThumbs((prev) => {
          const next = { ...prev };
          for (const row of data) {
            if (row.signedUrl && row.path) next[row.path] = row.signedUrl;
          }
          return next;
        });
      });
    return () => {
      alive = false;
    };
  }, [files, prefix]);

  // ── Búsqueda global (RPC search_files) ─────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const term = search.trim();
    if (term.length < 2) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const { data, error } = await client.rpc("search_files", { term });
      setSearching(false);
      if (error || !Array.isArray(data)) {
        setSearchResults([]);
        return;
      }
      const rows = (data as SearchRow[]).filter(
        (r) => !HIDDEN_FILES.some((h) => r.name.endsWith(`/${h}`) || r.name === h)
      );
      setSearchResults(rows);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  // ── Subidas ────────────────────────────────────────────────────────────────
  const uploadFiles = useCallback(
    async (incoming: FileList | File[]) => {
      if (!supabase) return;
      const client = supabase;
      const list = Array.from(incoming);
      if (list.length === 0) return;
      setUploads(list.map((f) => ({ name: f.name, status: "pending" })));
      setUploading(true);
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        if (!file) continue;
        setUploads((u) =>
          u.map((x, idx) => (idx === i ? { ...x, status: "uploading" } : x))
        );
        const clean = sanitizeFileName(file.name);
        const target = prefix ? `${prefix}/${clean}` : clean;
        const { error } = await client.storage
          .from(BUCKET)
          .upload(target, file, { upsert: false });
        setUploads((u) =>
          u.map((x, idx) =>
            idx === i
              ? {
                  ...x,
                  status: error ? "error" : "done",
                  message: error
                    ? error.message.toLowerCase().includes("exist") ||
                      error.message.toLowerCase().includes("duplicate")
                      ? "Ya existe un archivo con ese nombre."
                      : error.message
                    : undefined,
                }
              : x
          )
        );
      }
      setUploading(false);
      await load();
    },
    [prefix, load]
  );

  // ── Carpetas nuevas ────────────────────────────────────────────────────────
  async function createFolder() {
    if (!supabase) return;
    const raw = window.prompt("Nombre de la nueva carpeta:");
    if (!raw) return;
    const name = normalizeSegment(raw);
    if (!name) {
      window.alert("El nombre de la carpeta no es válido.");
      return;
    }
    setCreatingFolder(true);
    const target = prefix ? `${prefix}/${name}/.keep` : `${name}/.keep`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(target, new Blob([""]), { upsert: false });
    setCreatingFolder(false);
    if (error) {
      window.alert(
        error.message.toLowerCase().includes("exist") ||
          error.message.toLowerCase().includes("duplicate")
          ? "Ya existe una carpeta o archivo con ese nombre."
          : "No fue posible crear la carpeta. Verifique sus permisos."
      );
      return;
    }
    await load();
  }

  async function createInitialStructure() {
    if (!supabase) return;
    const client = supabase;
    setCreatingStructure(true);
    let failures = 0;
    for (const folder of DEFAULT_FOLDERS) {
      const { error } = await client.storage
        .from(BUCKET)
        .upload(`${folder}/.keep`, new Blob([""]), { upsert: false });
      if (error) failures++;
    }
    setCreatingStructure(false);
    if (failures === DEFAULT_FOLDERS.length) {
      window.alert(
        "No fue posible crear la estructura inicial. Verifique sus permisos."
      );
    }
    await load();
  }

  // ── Drag & drop ────────────────────────────────────────────────────────────
  function onDragEnter(e: React.DragEvent) {
    e.preventDefault();
    dragDepth.current++;
    if (e.dataTransfer.types.includes("Files")) setDragActive(true);
  }
  function onDragLeave(e: React.DragEvent) {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadFiles(e.dataTransfer.files);
    }
  }

  // ── Derivados ──────────────────────────────────────────────────────────────
  const visibleFolders = useMemo(() => {
    if (path.length > 0) return folders;
    return folders.filter(
      (f) => f.name !== "legal" || (role !== null && LEGAL_ROLES.includes(role))
    );
  }, [folders, path, role]);

  const isSearchMode = search.trim().length >= 2;
  const rootEmpty =
    !loading &&
    !errorMsg &&
    path.length === 0 &&
    folders.length === 0 &&
    files.length === 0;

  function openSearchResultFolder(fullPath: string) {
    const segments = fullPath.split("/").filter(Boolean);
    segments.pop(); // quitar el nombre del archivo
    setPath(segments);
    setSearch("");
  }

  function openPreview(file: StorageEntry) {
    setPreview({
      path: prefix ? `${prefix}/${file.name}` : file.name,
      name: file.name,
      size: file.size,
      updatedAt: file.updatedAt,
    });
  }

  const actionBtn =
    "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[12px] font-semibold transition disabled:opacity-40";

  const uploadsDone = uploads.filter((u) => u.status === "done").length;
  const uploadsTotal = uploads.length;

  if (!supabase) {
    return (
      <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-14 text-center">
        <p className="text-[15px] text-[#5d7268]">
          Supabase no está configurado en este entorno, por lo que el gestor de
          archivos no está disponible.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Barra de acciones */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e6ddc9] bg-white p-4 shadow-[0_10px_30px_rgba(22,49,38,0.05)] md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#dfe5e0] px-3">
          <Search className="h-4 w-4 shrink-0 text-[#8b6d3b]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en todas las carpetas…"
            className="h-[42px] w-full bg-transparent text-[14px] text-[#163126] outline-none placeholder:text-[#9ba0a4]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-[#9ba0a4] transition hover:text-[#163126]"
              title="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={createFolder}
            disabled={creatingFolder || uploading}
            className={`${actionBtn} border border-[#dfe5e0] text-[#163126] hover:bg-[#f7f2e8]`}
          >
            <FolderPlus className="h-4 w-4" />
            {creatingFolder ? "Creando…" : "Nueva carpeta"}
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className={`${actionBtn} bg-[#163126] uppercase tracking-[0.12em] text-white hover:opacity-90`}
          >
            <Upload className="h-4 w-4" />
            {uploading ? "Subiendo…" : "Subir archivos"}
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void uploadFiles(e.target.files);
              }
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Progreso de subidas */}
      {uploadsTotal > 0 && (
        <div className="rounded-2xl border border-[#e6ddc9] bg-white p-4 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-[#163126]">
              {uploading
                ? `Subiendo archivos… ${uploadsDone}/${uploadsTotal}`
                : `Subida finalizada: ${uploadsDone}/${uploadsTotal} archivos`}
            </p>
            {!uploading && (
              <button
                type="button"
                onClick={() => setUploads([])}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5d7268] transition hover:bg-[#f7f2e8]"
                title="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#f0ece3]">
            <div
              className="h-full rounded-full bg-[#8b6d3b] transition-all duration-300"
              style={{
                width: `${
                  uploadsTotal ? (uploadsDone / uploadsTotal) * 100 : 0
                }%`,
              }}
            />
          </div>
          <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto">
            {uploads.map((u, i) => (
              <div key={`${u.name}-${i}`} className="flex items-center gap-2">
                {u.status === "uploading" ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#8b6d3b]" />
                ) : u.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : u.status === "error" ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                ) : (
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#dfe5e0]" />
                )}
                <span className="truncate text-[12px] text-[#163126]">
                  {u.name}
                </span>
                {u.message && (
                  <span className="truncate text-[11px] text-red-500">
                    {u.message}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resultados de búsqueda global */}
      {isSearchMode ? (
        <div className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
          <p className="text-[13px] font-semibold text-[#163126]">
            Resultados de la búsqueda
          </p>
          {searching && (
            <p className="mt-3 flex items-center gap-2 text-[13px] text-[#5d7268]">
              <Loader2 className="h-4 w-4 animate-spin text-[#8b6d3b]" />
              Buscando…
            </p>
          )}
          {!searching && searchResults && searchResults.length === 0 && (
            <p className="mt-3 text-[13px] text-[#5d7268]">
              No se encontraron archivos para “{search.trim()}”.
            </p>
          )}
          {!searching && searchResults && searchResults.length > 0 && (
            <div className="mt-3 divide-y divide-[#eef2ed]">
              {searchResults.map((r) => {
                const segments = r.name.split("/").filter(Boolean);
                const fileName = segments[segments.length - 1] ?? r.name;
                const dir = segments.slice(0, -1).join("/") || "Inicio";
                const meta = KIND_META[kindOf(fileName)];
                const Icon = meta.icon;
                return (
                  <div
                    key={r.name}
                    className="flex items-center gap-3 py-2.5"
                  >
                    <Icon className={`h-5 w-5 shrink-0 ${meta.className}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#163126]">
                        {fileName}
                      </p>
                      <p className="truncate text-[11px] text-[#5d7268]">
                        {dir} · {formatSize(r.size)}
                        {r.updated_at ? ` · ${formatDate(r.updated_at)}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSearchResultFolder(r.name)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#dfe5e0] px-3 py-1.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[#8b6d3b]" />
                      Abrir carpeta
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Breadcrumbs */}
          <nav className="flex flex-wrap items-center gap-1 text-[13px]">
            <button
              type="button"
              onClick={() => setPath([])}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition hover:bg-white ${
                path.length === 0
                  ? "font-semibold text-[#163126]"
                  : "text-[#5d7268] hover:text-[#163126]"
              }`}
            >
              <Home className="h-3.5 w-3.5 text-[#8b6d3b]" /> Inicio
            </button>
            {path.map((segment, i) => (
              <span key={`${segment}-${i}`} className="flex items-center gap-1">
                <ChevronRight className="h-3.5 w-3.5 text-[#9ba0a4]" />
                <button
                  type="button"
                  onClick={() => setPath(path.slice(0, i + 1))}
                  className={`rounded-lg px-2 py-1 transition hover:bg-white ${
                    i === path.length - 1
                      ? "font-semibold text-[#163126]"
                      : "text-[#5d7268] hover:text-[#163126]"
                  }`}
                >
                  {segment}
                </button>
              </span>
            ))}
          </nav>

          {/* Zona principal: cuadrícula con drag & drop */}
          <div
            onDragEnter={onDragEnter}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`relative rounded-2xl transition ${
              dragActive
                ? "outline-dashed outline-2 outline-offset-4 outline-[#8b6d3b]"
                : ""
            }`}
          >
            {dragActive && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-[#f7f2e8]/85">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-[#163126]">
                  <Upload className="h-5 w-5 text-[#8b6d3b]" />
                  Suelte aquí para subir a{" "}
                  {path.length ? `“${path[path.length - 1]}”` : "Inicio"}
                </p>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center rounded-2xl border border-[#e6ddc9] bg-white px-6 py-20">
                <Loader2 className="h-6 w-6 animate-spin text-[#8b6d3b]" />
                <span className="ml-3 text-[14px] text-[#5d7268]">
                  Cargando archivos…
                </span>
              </div>
            ) : errorMsg ? (
              <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
                <AlertCircle className="mx-auto h-8 w-8 text-red-400" />
                <p className="mt-3 text-[14px] text-[#5d7268]">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#dfe5e0] px-4 py-2.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
                >
                  <RefreshCw className="h-4 w-4" /> Reintentar
                </button>
              </div>
            ) : rootEmpty ? (
              <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f2e8]">
                  <Sparkles className="h-8 w-8 text-[#8b6d3b]" />
                </span>
                <h2 className="nakma-display mt-5 text-[22px] font-semibold text-[#163126]">
                  Bienvenido al gestor de archivos
                </h2>
                <p className="mx-auto mt-2 max-w-md text-[14px] text-[#5d7268]">
                  Aún no hay carpetas. Cree la estructura inicial para organizar
                  fotos de propiedades, documentos administrativos, material de
                  marketing, archivos legales y Exceles.
                </p>
                <button
                  type="button"
                  onClick={() => void createInitialStructure()}
                  disabled={creatingStructure}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#163126] px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.12em] text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {creatingStructure ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FolderPlus className="h-4 w-4" />
                  )}
                  {creatingStructure ? "Creando…" : "Crear estructura inicial"}
                </button>
              </div>
            ) : visibleFolders.length === 0 && files.length === 0 ? (
              <div className="rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
                <FolderOpen className="mx-auto h-8 w-8 text-[#8b6d3b]" />
                <p className="mt-3 text-[14px] text-[#5d7268]">
                  Esta carpeta está vacía. Suba archivos o cree una subcarpeta.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {/* Carpetas primero */}
                {visibleFolders.map((folder) => (
                  <button
                    key={folder.name}
                    type="button"
                    onClick={() => setPath([...path, folder.name])}
                    className="group flex flex-col items-start gap-3 rounded-2xl border border-[#e6ddc9] bg-white p-4 text-left shadow-[0_8px_24px_rgba(22,49,38,0.05)] transition hover:-translate-y-0.5 hover:border-[#8b6d3b]/50 hover:shadow-[0_14px_32px_rgba(22,49,38,0.10)]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f7f2e8]">
                      <Folder className="h-5.5 w-5.5 fill-[#d7b56d]/40 text-[#8b6d3b]" />
                    </span>
                    <span className="w-full">
                      <span className="block truncate text-[13px] font-semibold text-[#163126]">
                        {folder.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#5d7268]">
                        Carpeta
                      </span>
                    </span>
                  </button>
                ))}

                {/* Archivos */}
                {files.map((file) => {
                  const fullPath = prefix ? `${prefix}/${file.name}` : file.name;
                  const kind = kindOf(file.name);
                  const meta = KIND_META[kind];
                  const Icon = meta.icon;
                  const thumb = kind === "image" ? thumbs[fullPath] : undefined;
                  return (
                    <button
                      key={file.name}
                      type="button"
                      onClick={() => openPreview(file)}
                      className="group overflow-hidden rounded-2xl border border-[#e6ddc9] bg-white text-left shadow-[0_8px_24px_rgba(22,49,38,0.05)] transition hover:-translate-y-0.5 hover:border-[#8b6d3b]/50 hover:shadow-[0_14px_32px_rgba(22,49,38,0.10)]"
                    >
                      <span className="relative block aspect-[4/3] overflow-hidden bg-[#f7f2e8]">
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb}
                            alt={file.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center">
                            <Icon className={`h-9 w-9 ${meta.className}`} />
                          </span>
                        )}
                      </span>
                      <span className="block p-3">
                        <span className="block truncate text-[13px] font-semibold text-[#163126]">
                          {file.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-[#5d7268]">
                          {formatSize(file.size)}
                          {file.updatedAt
                            ? ` · ${formatDate(file.updatedAt)}`
                            : ""}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!loading && !errorMsg && !rootEmpty && (
            <p className="text-[12px] text-[#5d7268]">
              {visibleFolders.length}{" "}
              {visibleFolders.length === 1 ? "carpeta" : "carpetas"} ·{" "}
              {files.length} {files.length === 1 ? "archivo" : "archivos"}.
              También puede arrastrar y soltar archivos sobre la cuadrícula para
              subirlos.
            </p>
          )}
        </>
      )}

      {/* Vista previa */}
      {preview && (
        <FilePreviewModal
          file={preview}
          onClose={() => setPreview(null)}
          onDeleted={() => {
            setPreview(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
