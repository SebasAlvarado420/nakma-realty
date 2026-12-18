"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Plus, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/profile";
import NewTaskModal, { type NewTaskInput } from "./NewTaskModal";
import TaskCard from "./TaskCard";
import {
  AREAS,
  AREA_LABELS,
  STATUSES,
  STATUS_META,
  type Task,
  type TaskArea,
  type TaskStatus,
} from "./types";

type StatusFilter = "todas" | TaskStatus;

const PRIORITY_ORDER: Record<Task["priority"], number> = {
  alta: 0,
  media: 1,
  baja: 2,
};

function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (p !== 0) return p;
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
    if (a.due_date) return -1;
    if (b.due_date) return 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

export default function TasksBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Filtros
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todas");
  const [areaFilter, setAreaFilter] = useState<"" | TaskArea>("");
  const [onlyMine, setOnlyMine] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      setLoadError("No se pudieron cargar las tareas. Intente de nuevo.");
      return;
    }
    setLoadError(null);
    setTasks((data ?? []) as Task[]);
  }, []);

  // Carga inicial: usuario, perfiles y tareas.
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setLoadError("Supabase no está configurado.");
      return;
    }
    const sb = supabase;
    let alive = true;
    (async () => {
      const [{ data: auth }, { data: profs }] = await Promise.all([
        sb.auth.getUser(),
        sb
          .from("profiles")
          .select("id, email, full_name, role")
          .neq("role", "pending")
          .order("full_name"),
      ]);
      if (!alive) return;
      setUserId(auth.user?.id ?? null);
      setProfiles((profs ?? []) as Profile[]);
      await loadTasks();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [loadTasks]);

  // Tiempo real: ante cambios en `tasks`, recargar la lista.
  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("admin-tasks")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        () => void loadTasks()
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [loadTasks]);

  async function createTask(input: NewTaskInput) {
    if (!supabase) throw new Error("Supabase no está configurado.");
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        ...input,
        status: "pendiente",
        created_by: userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    if (data) {
      setTasks((prev) =>
        prev.some((t) => t.id === (data as Task).id)
          ? prev
          : [data as Task, ...prev]
      );
    }
  }

  async function changeStatus(task: Task, status: TaskStatus) {
    if (!supabase || status === task.status) return;
    const completed_at =
      status === "hecha" ? new Date().toISOString() : null;
    setBusyId(task.id);
    const prev = tasks;
    // Actualización optimista.
    setTasks((list) =>
      list.map((t) => (t.id === task.id ? { ...t, status, completed_at } : t))
    );
    const { error } = await supabase
      .from("tasks")
      .update({ status, completed_at })
      .eq("id", task.id);
    if (error) {
      setTasks(prev);
      window.alert("No se pudo actualizar el estado. Intente de nuevo.");
    }
    setBusyId(null);
  }

  async function deleteTask(task: Task) {
    if (!supabase) return;
    if (!window.confirm(`¿Eliminar la tarea "${task.title}"? Esta acción no se puede deshacer.`))
      return;
    setBusyId(task.id);
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", task.id)
      .select("id");
    setBusyId(null);
    if (error || !data || data.length === 0) {
      window.alert(
        "No se pudo eliminar la tarea. Solo el dueño o administración pueden borrar tareas; si necesita eliminarla, puede marcarla como hecha o pedirle a administración que la borre."
      );
      return;
    }
    setTasks((list) => list.filter((t) => t.id !== task.id));
  }

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== "todas" && t.status !== statusFilter) return false;
      if (areaFilter && t.area !== areaFilter) return false;
      if (onlyMine && userId && t.assigned_to !== userId && t.created_by !== userId)
        return false;
      return true;
    });
  }, [tasks, statusFilter, areaFilter, onlyMine, userId]);

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      pendiente: [],
      en_progreso: [],
      hecha: [],
    };
    filtered.forEach((t) => map[t.status].push(t));
    (Object.keys(map) as TaskStatus[]).forEach((s) => {
      map[s] = sortTasks(map[s]);
    });
    return map;
  }, [filtered]);

  const visibleColumns: TaskStatus[] =
    statusFilter === "todas" ? STATUSES : [statusFilter];

  const chipCls = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-[12px] font-medium transition ${
      active
        ? "border-[#163126] bg-[#163126] text-white"
        : "border-[#e6ddc9] bg-white text-[#5d7268] hover:border-[#163126]/40"
    }`;

  const statusChips: { key: StatusFilter; label: string }[] = [
    { key: "todas", label: "Todas" },
    { key: "pendiente", label: "Pendientes" },
    { key: "en_progreso", label: "En progreso" },
    { key: "hecha", label: "Hechas" },
  ];

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="nakma-body text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
              Organización del equipo · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#132a20] md:text-4xl">
              Tareas
            </h1>
            <p className="mt-2 text-[15px] text-[#5d7268]">
              Pendientes del equipo: asigne, priorice y dé seguimiento en un
              solo lugar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-[#163126] px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.12em] text-white transition hover:opacity-90 md:self-auto"
          >
            <Plus className="h-4 w-4" /> Nueva tarea
          </button>
        </div>

        {/* Filtros */}
        <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#e6ddc9] bg-white p-4 shadow-[0_8px_24px_rgba(22,49,38,0.05)] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {statusChips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setStatusFilter(c.key)}
                className={chipCls(statusFilter === c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as "" | TaskArea)}
              aria-label="Filtrar por área"
              className="rounded-xl border border-[#e6ddc9] bg-white px-3 py-2 text-[13px] text-[#132a20] outline-none transition focus:border-[#8b6d3b]"
            >
              <option value="">Todas las áreas</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {AREA_LABELS[a]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className={`inline-flex items-center gap-1.5 ${chipCls(onlyMine)}`}
              title="Ver solo las tareas asignadas a usted o creadas por usted"
            >
              <UserRound className="h-3.5 w-3.5" /> Mis tareas
            </button>
          </div>
        </div>

        {loadError && (
          <p className="mt-6 rounded-2xl bg-[#f6e7e2] px-4 py-3 text-[13px] font-medium text-[#9c3d2e]">
            {loadError}
          </p>
        )}

        {/* Contenido */}
        {loading ? (
          <p className="mt-10 text-[14px] text-[#5d7268]">Cargando tareas…</p>
        ) : tasks.length === 0 && !loadError ? (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <ClipboardList className="mx-auto h-8 w-8 text-[#d7b56d]" />
            <p className="mt-3 text-[15px] text-[#5d7268]">
              No hay tareas todavía. Creá la primera con &ldquo;Nueva
              tarea&rdquo;.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <p className="text-[15px] text-[#5d7268]">
              Ninguna tarea coincide con los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div
            className={`mt-8 grid gap-6 ${
              visibleColumns.length === 3 ? "lg:grid-cols-3" : ""
            }`}
          >
            {visibleColumns.map((status) => (
              <div key={status} className="min-w-0">
                {/* Encabezado de columna / sección */}
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${STATUS_META[status].dot}`}
                  />
                  <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.18em] text-[#132a20]">
                    {STATUS_META[status].label}
                  </h2>
                  <span className="rounded-full bg-[#f3ead7] px-2 py-0.5 text-[11px] font-semibold text-[#8b6d3b]">
                    {byStatus[status].length}
                  </span>
                </div>
                <div className="mt-3 space-y-3 rounded-2xl bg-[#f5f1e7]/60 p-3">
                  {byStatus[status].length === 0 ? (
                    <p className="px-2 py-6 text-center text-[12px] text-[#9ba0a4]">
                      Sin tareas en esta columna.
                    </p>
                  ) : (
                    byStatus[status].map((t) => (
                      <TaskCard
                        key={t.id}
                        task={t}
                        profiles={profiles}
                        busy={busyId === t.id}
                        onStatusChange={changeStatus}
                        onDelete={deleteTask}
                      />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <NewTaskModal
          profiles={profiles}
          onClose={() => setShowModal(false)}
          onSave={createTask}
        />
      )}
    </section>
  );
}
