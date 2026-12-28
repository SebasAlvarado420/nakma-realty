// Roles del panel administrativo de NAKMA.
export type Role =
  | "owner"
  | "admin"
  | "broker"
  | "marketing"
  | "legal"
  | "dev"
  | "pending";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  role: Role;
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Dueño",
  admin: "Administración",
  broker: "Broker",
  marketing: "Marketing",
  legal: "Legal",
  dev: "Desarrollo",
  pending: "Pendiente",
};

export const STAFF: Role[] = ["owner", "admin", "broker", "marketing", "legal", "dev"];
export const ADMINS: Role[] = ["owner", "admin"];

/** Qué roles pueden entrar a cada sección (prefijo de ruta más largo gana). */
export const ACCESS: Record<string, Role[]> = {
  "/admin": STAFF,
  "/admin/stats": ["owner", "admin", "broker", "marketing", "dev"],
  "/admin/leads": ["owner", "admin", "broker", "marketing"],
  "/admin/captacion": ["owner", "admin", "broker"],
  "/admin/alertas": ["owner", "admin", "broker", "marketing"],
  "/admin/mercado": ["owner", "admin", "broker", "marketing"],
  "/admin/tasks": STAFF,
  "/admin/chat": STAFF,
  "/admin/files": STAFF,
  "/admin/guide": STAFF,
  "/admin/properties": ["owner", "admin", "broker"],
  "/admin/archived": ["owner", "admin", "broker"],
  "/admin/testimonials": ["owner", "admin", "marketing"],
  "/admin/team": ADMINS,
  "/admin/settings": ADMINS,
  "/admin/activity": ADMINS,
};

export function canAccess(role: Role, pathname: string): boolean {
  if (role === "pending") return false;
  let best: string | null = null;
  for (const prefix of Object.keys(ACCESS)) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) {
      if (!best || prefix.length > best.length) best = prefix;
    }
  }
  if (!best) return ADMINS.includes(role);
  return ACCESS[best].includes(role);
}
