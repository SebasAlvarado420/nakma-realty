// Tipos y catálogos del módulo de Tareas del panel NAKMA.

export type TaskArea =
  | "ventas"
  | "marketing"
  | "legal"
  | "administrativo"
  | "desarrollo"
  | "general";

export type TaskPriority = "alta" | "media" | "baja";

export type TaskStatus = "pendiente" | "en_progreso" | "hecha";

export type Task = {
  id: string;
  created_at: string;
  updated_at: string;
  title: string;
  description: string | null;
  area: TaskArea;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  property_code: string | null;
  assigned_to: string | null;
  created_by: string | null;
  completed_at: string | null;
};

export const AREA_LABELS: Record<TaskArea, string> = {
  ventas: "Ventas",
  marketing: "Marketing",
  legal: "Legal",
  administrativo: "Administrativo",
  desarrollo: "Desarrollo",
  general: "General",
};

export const AREAS: TaskArea[] = [
  "ventas",
  "marketing",
  "legal",
  "administrativo",
  "desarrollo",
  "general",
];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badge: string }
> = {
  alta: { label: "Alta", badge: "bg-[#f6e7e2] text-[#9c3d2e]" },
  media: { label: "Media", badge: "bg-[#f3ead7] text-[#8b6d3b]" },
  baja: { label: "Baja", badge: "bg-[#eef1ee] text-[#5d7268]" },
};

export const STATUS_META: Record<TaskStatus, { label: string; dot: string }> = {
  pendiente: { label: "Pendiente", dot: "bg-[#8b6d3b]" },
  en_progreso: { label: "En progreso", dot: "bg-sky-600" },
  hecha: { label: "Hecha", dot: "bg-emerald-600" },
};

export const STATUSES: TaskStatus[] = ["pendiente", "en_progreso", "hecha"];

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** Parsea un `date` (YYYY-MM-DD) sin corrimiento de zona horaria. */
export function parseDueDate(d: string): Date {
  return new Date(`${d}T00:00:00`);
}

export function isOverdue(task: Task): boolean {
  if (!task.due_date || task.status === "hecha") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parseDueDate(task.due_date).getTime() < today.getTime();
}

export function formatDueDate(d: string): string {
  return parseDueDate(d).toLocaleDateString("es-CR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
