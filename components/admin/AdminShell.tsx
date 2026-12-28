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

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, roles: STAFF },
  { href: "/admin/stats", label: "Analítica", icon: BarChart3, roles: ["owner", "admin", "broker", "marketing", "dev"] },
  { href: "/admin/leads", label: "Leads", icon: MessageCircle, roles: ["owner", "admin", "broker", "marketing"] },
  { href: "/admin/captacion", label: "Captación", icon: Radar, roles: ["owner", "admin", "broker"] },
  { href: "/admin/alertas", label: "Alertas", icon: BellRing, roles: ["owner", "admin", "broker", "marketing"] },
  { href: "/admin/mercado", label: "Mercado", icon: TrendingUp, roles: ["owner", "admin", "broker", "marketing"] },
  { href: "/admin/properties", label: "Propiedades", icon: Building2, roles: ["owner", "admin", "broker"] },
  { href: "/admin/archived", label: "Archivadas", icon: Archive, roles: ["owner", "admin", "broker"] },
  { href: "/admin/tasks", label: "Tareas", icon: ClipboardList, roles: STAFF },
  { href: "/admin/chat", label: "Chat", icon: MessagesSquare, roles: STAFF },
  { href: "/admin/files", label: "Archivos", icon: FolderOpen, roles: STAFF },
  { href: "/admin/guide", label: "Guía", icon: BookOpen, roles: STAFF },
  { href: "/admin/testimonials", label: "Testimonios", icon: Quote, roles: ["owner", "admin", "marketing"] },
  { href: "/admin/team", label: "Equipo", icon: Users, roles: ADMINS },
  { href: "/admin/settings", label: "Datos del negocio", icon: Settings, roles: ADMINS },
  { href: "/admin/activity", label: "Historial", icon: History, roles: ADMINS },
];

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

  const visibleNav = NAV.filter((n) => n.roles.includes(profile.role));
  const allowed = canAccess(profile.role, pathname ?? "/admin");
  const canManageProps = (["owner", "admin", "broker"] as Role[]).includes(profile.role);

  const initials =
    (profile.full_name || profile.email || "N")
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "N";

  const NavLinks = (
    <nav className="flex flex-1 flex-col gap-1">
      {visibleNav.map(({ href, label, icon: Icon, exact }) => {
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
      })}
    </nav>
  );

  const SidebarInner = (
    <div className="flex h-full flex-col overflow-y-auto bg-[#132a20] px-4 py-6">
      <div className="px-2.5">
        <p className="nakma-brand text-[20px] tracking-[0.28em] text-white">NAKMA</p>
        <p className="nakma-body mt-1 text-[10px] uppercase tracking-[0.32em] text-[#d7b56d]">
          Panel administrativo
        </p>
      </div>

      <div className="mt-8 flex-1">{NavLinks}</div>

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
        {SidebarInner}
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
            {SidebarInner}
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
