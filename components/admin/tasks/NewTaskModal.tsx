"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ROLE_LABELS, type Profile } from "@/lib/profile";
import {
  AREAS,
  AREA_LABELS,
  type TaskArea,
  type TaskPriority,
} from "./types";

export type NewTaskInput = {
  title: string;
  description: string | null;
  area: TaskArea;
  priority: TaskPriority;
  due_date: string | null;
  property_code: string | null;
  assigned_to: string | null;
};

const fieldCls =
  "w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[#132a20] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]";
const labelCls = "mb-1.5 block text-[12px] font-semibold text-[#132a20]";

export default function NewTaskModal({
  profiles,
  onClose,
  onSave,
}: {
  profiles: Profile[];
  onClose: () => void;
  onSave: (input: NewTaskInput) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [area, setArea] = useState<TaskArea>("general");
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [dueDate, setDueDate] = useState("");
  const [propertyCode, setPropertyCode] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      setError("El título es requerido.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: t.slice(0, 200),
        description: description.trim() || null,
        area,
        priority,
        due_date: dueDate || null,
        property_code: propertyCode.trim().toUpperCase() || null,
        assigned_to: assignedTo || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la tarea. Intente de nuevo."
      );
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#132a20]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Nueva tarea"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-[#e6ddc9] bg-white p-6 shadow-[0_24px_60px_rgba(19,42,32,0.25)] sm:max-w-lg sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b]">
              NAKMA Panel
            </p>
            <h2 className="nakma-display mt-1 text-xl font-semibold text-[#132a20]">
              Nueva tarea
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#5d7268] transition hover:bg-[#f7f2e8] hover:text-[#132a20]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="task-title" className={labelCls}>
              Título <span className="text-[#9c3d2e]">*</span>
            </label>
            <input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              autoFocus
              placeholder="Ej.: Preparar fotos de la finca en Guanacaste"
              className={fieldCls}
            />
          </div>

          <div>
            <label htmlFor="task-desc" className={labelCls}>
              Descripción
            </label>
            <textarea
              id="task-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Detalles, contexto o pasos a seguir (opcional)"
              className={`${fieldCls} resize-y`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-area" className={labelCls}>
                Área
              </label>
              <select
                id="task-area"
                value={area}
                onChange={(e) => setArea(e.target.value as TaskArea)}
                className={fieldCls}
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {AREA_LABELS[a]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-priority" className={labelCls}>
                Prioridad
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={fieldCls}
              >
                <option value="alta">Alta</option>
                <option value="media">Media</option>
                <option value="baja">Baja</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-due" className={labelCls}>
                Fecha límite
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={fieldCls}
              />
            </div>
            <div>
              <label htmlFor="task-code" className={labelCls}>
                Código de propiedad
              </label>
              <input
                id="task-code"
                value={propertyCode}
                onChange={(e) => setPropertyCode(e.target.value)}
                placeholder="NK__"
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="task-assignee" className={labelCls}>
              Asignar a
            </label>
            <select
              id="task-assignee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className={fieldCls}
            >
              <option value="">Sin asignar</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} · {ROLE_LABELS[p.role]}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p className="rounded-xl bg-[#f6e7e2] px-3.5 py-2.5 text-[12px] font-medium text-[#9c3d2e]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-[#e6ddc9] px-4 py-2.5 text-[13px] font-semibold text-[#5d7268] transition hover:bg-[#f7f2e8] disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-xl bg-[#163126] px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {saving ? "Guardando…" : "Guardar tarea"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
