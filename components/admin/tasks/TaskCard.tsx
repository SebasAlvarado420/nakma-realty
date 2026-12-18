"use client";

import { CalendarDays, Tag, Trash2 } from "lucide-react";
import type { Profile } from "@/lib/profile";
import {
  AREA_LABELS,
  PRIORITY_META,
  STATUS_META,
  STATUSES,
  formatDueDate,
  initialsOf,
  isOverdue,
  type Task,
  type TaskStatus,
} from "./types";

export default function TaskCard({
  task,
  profiles,
  busy,
  onStatusChange,
  onDelete,
}: {
  task: Task;
  profiles: Profile[];
  busy: boolean;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onDelete: (task: Task) => void;
}) {
  const assignee = task.assigned_to
    ? profiles.find((p) => p.id === task.assigned_to) ?? null
    : null;
  const overdue = isOverdue(task);
  const priority = PRIORITY_META[task.priority];

  return (
    <div
      className={`rounded-2xl border border-[#e6ddc9] bg-white p-4 shadow-[0_6px_18px_rgba(22,49,38,0.05)] transition hover:shadow-[0_10px_28px_rgba(22,49,38,0.09)] ${
        busy ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3
          className={`text-[14px] font-semibold leading-snug text-[#132a20] ${
            task.status === "hecha" ? "line-through opacity-60" : ""
          }`}
        >
          {task.title}
        </h3>
        <button
          type="button"
          onClick={() => onDelete(task)}
          disabled={busy}
          title="Eliminar tarea"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5d7268] transition hover:bg-[#f7f2e8] hover:text-[#9c3d2e] disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {task.description && (
        <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-[#5d7268]">
          {task.description}
        </p>
      )}

      {/* Badges */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span
          className={`nakma-body rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${priority.badge}`}
        >
          {priority.label}
        </span>
        <span className="nakma-body rounded-full border border-[#e6ddc9] bg-[#faf7f0] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#5d7268]">
          {AREA_LABELS[task.area]}
        </span>
        {task.property_code && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#163126] px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-white">
            <Tag className="h-2.5 w-2.5" /> {task.property_code}
          </span>
        )}
      </div>

      {/* Asignado + fecha límite */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {assignee ? (
          <span className="flex items-center gap-1.5 text-[11px] text-[#5d7268]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f3ead7] text-[9px] font-bold text-[#8b6d3b]">
              {initialsOf(assignee.full_name)}
            </span>
            <span className="max-w-[140px] truncate">{assignee.full_name}</span>
          </span>
        ) : (
          <span className="text-[11px] italic text-[#9ba0a4]">Sin asignar</span>
        )}
        {task.due_date && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] ${
              overdue ? "font-semibold text-[#b3362a]" : "text-[#5d7268]"
            }`}
          >
            <CalendarDays className="h-3 w-3" />
            {formatDueDate(task.due_date)}
            {overdue && " · vencida"}
          </span>
        )}
      </div>

      {/* Mover de estado */}
      <div className="mt-3 border-t border-[#f0ece3] pt-2.5">
        <select
          value={task.status}
          disabled={busy}
          onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
          className="w-full rounded-lg border border-[#e6ddc9] bg-[#faf7f0] px-2.5 py-1.5 text-[12px] font-medium text-[#132a20] outline-none transition focus:border-[#8b6d3b] disabled:opacity-40"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
