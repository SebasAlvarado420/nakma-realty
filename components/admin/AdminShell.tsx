"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Archive,
  Settings,
  History,
  LogOut,
  Menu,
  X,
  Plus,
  BarChart3,
  MessageCircle,
  ClipboardList,
  Users,
  ShieldAlert,
  FolderOpen,
  MessagesSquare,
  BookOpen,
  Quote,
  Radar,
  BellRing,
  TrendingUp,
  ChevronDown,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  ROLE_LABELS,
  canAccess,
  type Profile,
  type Role,
  STAFF,
  ADMINS,
} from "@/lib/profile";
import NotificationsToggle from "@/components/admin/NotificationsToggle";
import OnboardingTour from "@/components/admin/OnboardingTour";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  roles: Role[];
};

type NavGroup = {
  id: string;
  /** null = sin encabezado (siempre visible arriba, no colapsable). */
  title: string | null;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "principal",
    title: null,
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, roles: STAFF },
      { href: "/admin/stats", label: "Analítica", icon: BarChart3, roles: ["owner", "admin", "broker", "marketing", "dev"] },
    ],
  },
  {
    id: "ventas",
    title: "Ventas",
    items: [
      { href: "/admin/leads", label: "Leads", icon: MessageCircle, roles: ["owner", "admin", "broker", "marketing"] },
      { href: "/admin/captacion", label: "Captación", icon: Radar, roles: ["owner", "admin", "broker"] },
      { href: "/admin/alertas", label: "Alertas", icon: BellRing, roles: ["owner", "admin", "broker", "marketing"] },
      { href: "/admin/mercado", label: "Mercado", icon: TrendingUp, roles: ["owner", "admin", "broker", "marketing"] },
    ],
  },
  {
    id: "propiedades",
    title: "Propiedades",
    items: [
      { href: "/admin/properties", label: "Propiedades", icon: Building2, roles: ["owner", "admin", "broker"] },
      { href: "/admin/archived", label: "Archivadas", icon: Archive, roles: ["owner", "admin", "broker"] },
      { href: "/admin/testimonials", label: "Testimonios", icon: Quote, roles: ["owner", "admin", "marketing"] },
    ],
  },
  {
    id: "equipo",
    title: "Equipo",
    items: [
      { href: "/admin/tasks", label: "Tareas", icon: ClipboardList, roles: STAFF },
      { href: "/admin/chat", label: "Chat", icon: MessagesSquare, roles: STAFF },
      { href: "/admin/files", label: "Archivos", icon: FolderOpen, roles: STAFF },
      { href: "/admin/guide", label: "Guía", icon: BookOpen, roles: STAFF },
      { href: "/admin/team", label: "Equipo", icon: Users, roles: ADMINS },
    ],
  },
  {
    id: "sistema",
    title: "Sistema",
    items: [
      { href: "/admin/settings", label: "Datos del negocio", icon: Settings, roles: ADMINS },
      { href: "/admin/activity", label: "Historial", icon: History, roles: ADMINS },
    ],
  },
];

const NAV_OPEN_KEY = "nk_nav_open";

type Toast = { id: number; text: string };

export default function AdminShell({
  children,
  onLogout,
  profile,
}: {
  children: React.ReactNode;
  onLogout: () => void;
  profile: Profile;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // Estado de secciones colapsables en móvil (recordado en localStorage).
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(NAV_OPEN_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, boolean>)
        : {};
    } catch {
      return {};
    }
  });

  const toggleGroup = (id: string, next: boolean) => {
    setOpenGroups((prev) => {
      const updated = { ...prev, [id]: next };
      try {
        window.localStorage.setItem(NAV_OPEN_KEY, JSON.stringify(updated));
      } catch {
        // localStorage puede no estar disponible (modo privado); el estado vive en memoria.
      }
      return updated;
    });
  };

  // Notificaciones en vivo dentro del panel (además del push del celular):
  // nuevos leads para todos; tareas solo para quien las recibe.
  useEffect(() => {
    if (!supabase) return;
    const show = (text: string) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { id, text }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 7000);
    };
    const channel = supabase
      .channel("panel-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        (payload) => {
          const r = payload.new as { property_code?: string; property_title?: string };
          show(
            `🏠 Nuevo lead de WhatsApp${
              r.property_title ? `: ${r.property_code ?? ""} ${r.property_title}` : ""
            }`
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "tasks" },
        (payload) => {
          const r = payload.new as { title?: string; assigned_to?: string };
          if (r.assigned_to === profile.id) {
            show(`📋 Tarea asignada: ${r.title ?? ""}`);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "prospect_properties" },
        (payload) => {
          const r = payload.new as { title?: string; zone?: string };
          if (!(["owner", "admin", "broker"] as Role[]).includes(profile.role)) return;
          show(
            `📡 Candidata nueva del radar${r.title ? `: ${r.title.slice(0, 60)}` : ""}${
              r.zone ? ` (${r.zone})` : ""
            }`
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const r = payload.new as {
            sender_id?: string;
            recipient_id?: string | null;
            body?: string;
          };
          // No avisar por mis propios mensajes ni si ya estoy en el chat.
          if (r.sender_id === profile.id) return;
          if (window.location.pathname.startsWith("/admin/chat")) return;
          const text = (r.body ?? "").slice(0, 80);
          show(`💬 Nuevo mensaje${r.recipient_id ? " directo" : " en General"}: ${text}`);
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [profile.id, profile.role]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  // Misma lógica ACCESS de siempre: se filtra cada grupo por rol y los
  // grupos que quedan vacíos no se muestran (ni su encabezado).
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((n) => n.roles.includes(profile.role)),
  })).filter((g) => g.items.length > 0);
  const allowed = canAccess(profile.role, pathname ?? "/admin");
  const canManageProps = (["owner", "admin", "broker"] as Role[]).includes(profile.role);

  const initials =
    (profile.full_name || profile.email || "N")
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "N";

  const renderNav = (collapsible: boolean) => (
    <nav className="flex flex-1 flex-col">
      {visibleGroups.map((group) => {
        const hasActive = group.items.some((n) => isActive(n.href, n.exact));
        // En desktop (y en el grupo sin encabezado) siempre expandido; en móvil,
        // abierta la sección guardada o, si no hay preferencia, la de la ruta activa.
        const expanded =
          !collapsible || group.title === null || (openGroups[group.id] ?? hasActive);
        const links = group.items.map(({ href, label, icon: Icon, exact }) => {
          const active = isActive(href, exact);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition ${
                active
                  ? "bg-white/12 text-white"
                  : "text-white/60 hover:bg-white/6 hover:text-white"
              }`}
            >
              <Icon className={`h-[18px] w-[18px] ${active ? "text-[#d7b56d]" : ""}`} />
              {label}
            </Link>
          );
        });
        return (
          <div key={group.id} className="mb-1">
            {group.title !== null &&
              (collapsible ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id, !expanded)}
                  aria-expanded={expanded}
                  className="flex w-full items-center justify-between px-3.5 pb-1.5 pt-3.5 text-left"
                >
                  <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#d7b56d]/80">
                    {group.title}
                    {!expanded && hasActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#d7b56d]" />
                    )}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-white/40 transition-transform ${
                      expanded ? "" : "-rotate-90"
                    }`}
                  />
                </button>
              ) : (
                <p className="px-3.5 pb-1.5 pt-3.5 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#d7b56d]/80">
                  {group.title}
                </p>
              ))}
            {expanded && <div className="flex flex-col gap-1">{links}</div>}
          </div>
        );
      })}
    </nav>
  );

  const renderSidebar = (collapsible: boolean) => (
    <div className="flex h-full flex-col overflow-y-auto bg-[#132a20] px-4 py-6">
      <div className="px-2.5">
        <p className="nakma-brand text-[20px] tracking-[0.28em] text-white">NAKMA</p>
        <p className="nakma-body mt-1 text-[10px] uppercase tracking-[0.32em] text-[#d7b56d]">
          Panel administrativo
        </p>
      </div>

      <div className="mt-6 flex-1">{renderNav(collapsible)}</div>

      {canManageProps && (
        <Link
          href="/admin/properties/new"
          onClick={() => setOpen(false)}
          className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-[#8b6d3b] px-3.5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#9c7c45]"
        >
          <Plus className="h-4 w-4" /> Nueva propiedad
        </Link>
      )}

      <NotificationsToggle userId={profile.id} compact />

      <div className="mt-2 flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8b6d3b] text-[12px] font-bold text-white">
          {initials}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[12.5px] font-medium text-white">
            {profile.full_name || profile.email}
          </span>
          <span className="block text-[10px] uppercase tracking-[0.18em] text-[#d7b56d]">
            {ROLE_LABELS[profile.role]}
          </span>
        </span>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-1 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-white/55 transition hover:bg-white/6 hover:text-white"
      >
        <LogOut className="h-[18px] w-[18px]" /> Cerrar sesión
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f7f2e8]">
      {/* Desktop sidebar (fixed) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] lg:block">
        {renderSidebar(false)}
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#e6ddc9] bg-[#132a20] px-4 py-3 lg:hidden">
        <span className="nakma-brand text-[17px] tracking-[0.26em] text-white">NAKMA</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menú"
          className="rounded-lg p-1.5 text-white"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Mobile slide-over */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[260px]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar menú"
              className="absolute right-3 top-4 z-10 rounded-lg p-1 text-white/70"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="lg:pl-[248px]">
        {allowed ? (
          children
        ) : (
          <div className="flex min-h-[70vh] items-center justify-center px-6">
            <div className="max-w-md rounded-2xl border border-[#e6ddc9] bg-white p-8 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-[#8b6d3b]" />
              <h2 className="nakma-display mt-3 text-2xl text-[#163126]">
                Sin acceso a esta sección
              </h2>
              <p className="nakma-body mt-2 text-sm text-[#5d7268]">
                Tu rol ({ROLE_LABELS[profile.role]}) no tiene permisos aquí. Si
                lo necesitás, pedile a un administrador que te lo habilite.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Tutorial de primera entrada */}
      <OnboardingTour profile={profile} />

      {/* Toasts en vivo */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(92vw,360px)] flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto rounded-xl bg-[#132a20] px-4 py-3 text-[13px] text-white shadow-2xl ring-1 ring-white/10"
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
