"use client";

// Tutorial interactivo de primera entrada: se muestra una sola vez por usuario
// (se marca en profiles.onboarded_at + localStorage como respaldo).
import { useEffect, useMemo, useState } from "react";
import {
  Smartphone,
  Bell,
  Building2,
  MessageCircle,
  MessagesSquare,
  BarChart3,
  ClipboardList,
  FolderOpen,
  Users,
  BookOpen,
  Sparkles,
  ChevronLeft,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ROLE_LABELS, type Profile, type Role } from "@/lib/profile";

type Step = {
  icon: typeof Sparkles;
  title: string;
  text: string;
  roles?: Role[]; // sin roles = para todos
};

const STEPS: Step[] = [
  {
    icon: Sparkles,
    title: "¡Bienvenida al panel de NAKMA!",
    text: "Este es el centro de operaciones del equipo: propiedades, leads, tareas, archivos y chat en un solo lugar. Te mostramos lo esencial en un minuto.",
  },
  {
    icon: Smartphone,
    title: "Instalá el panel como app",
    text: "En el Dashboard está la tarjeta “Instalar NAKMA Panel”. En Android: botón “Instalar app”. En iPhone (Safari): Compartir → “Agregar a pantalla de inicio”. Te queda como una app normal, sin App Store.",
  },
  {
    icon: Bell,
    title: "Activá las notificaciones",
    text: "Tocá “Activar notificaciones” en el menú y aceptá el permiso. Así te suena el celular al instante con leads nuevos, tareas asignadas y mensajes del chat. En iPhone primero hay que instalar la app.",
  },
  {
    icon: Building2,
    title: "Propiedades",
    text: "Creá y editá fichas con “Nueva propiedad”. Solo Título y Provincia son obligatorios, las fotos se suben ahí mismo y la traducción al otro idioma es automática. Todo se guarda como borrador mientras escribís.",
    roles: ["owner", "admin", "broker"],
  },
  {
    icon: MessageCircle,
    title: "Leads",
    text: "Cada clic a WhatsApp del sitio cae aquí al instante. Cambiá el estado cuando atendés uno, asignale dueño y dejá notas. Regla de oro: ningún lead se queda en “Nuevo” más de 1 hora.",
    roles: ["owner", "admin", "broker", "marketing"],
  },
  {
    icon: BarChart3,
    title: "Estadísticas",
    text: "Visitas, propiedades más vistas, lo más buscado y de dónde llega la gente. Es la brújula para saber qué está funcionando.",
    roles: ["owner", "admin", "broker", "marketing", "dev"],
  },
  {
    icon: ClipboardList,
    title: "Tareas",
    text: "Revisá “Mis tareas” todos los días y movelas de estado al avanzar. ¿Necesitás algo de alguien? Creá una tarea y asignásela — le llega notificación al celular.",
  },
  {
    icon: MessagesSquare,
    title: "Chat del equipo",
    text: "Escribile al equipo en el canal General o por mensaje directo a cualquier compañero. Los mensajes también llegan como notificación al celular.",
  },
  {
    icon: FolderOpen,
    title: "Archivos",
    text: "El Drive de NAKMA: fotos de propiedades, Exceles y documentos por carpetas. Subí con el botón o arrastrando archivos. La carpeta legal/ es privada.",
  },
  {
    icon: Users,
    title: "Equipo y datos del negocio",
    text: "Como administración, en “Equipo” asignás roles a quienes se registran, y en “Datos del negocio” editás el WhatsApp, correo y redes que muestra el sitio público.",
    roles: ["owner", "admin"],
  },
  {
    icon: BookOpen,
    title: "¿Dudas después? Está la Guía",
    text: "En el menú siempre vas a tener la sección “Guía” con este tutorial completo para tu rol, paso a paso. ¡Listo, a trabajar! 🎉",
  },
];

export default function OnboardingTour({ profile }: { profile: Profile }) {
  const [show, setShow] = useState(false);
  const [i, setI] = useState(0);
  const lsKey = `nk_tour_${profile.id}`;

  const steps = useMemo(
    () => STEPS.filter((s) => !s.roles || s.roles.includes(profile.role)),
    [profile.role]
  );

  useEffect(() => {
    if (profile.role === "pending") return;
    if (typeof window === "undefined") return;
    if (localStorage.getItem(lsKey)) return;
    if (!supabase) return;
    // ¿Ya lo vio en otro dispositivo?
    supabase
      .from("profiles")
      .select("onboarded_at")
      .eq("id", profile.id)
      .single()
      .then(({ data }) => {
        if (data && !data.onboarded_at) setShow(true);
        else localStorage.setItem(lsKey, "1");
      });
  }, [profile.id, profile.role, lsKey]);

  const finish = () => {
    setShow(false);
    try {
      localStorage.setItem(lsKey, "1");
    } catch {
      /* sin localStorage no pasa nada */
    }
    void supabase
      ?.from("profiles")
      .update({ onboarded_at: new Date().toISOString() })
      .eq("id", profile.id);
  };

  if (!show || steps.length === 0) return null;

  const step = steps[Math.min(i, steps.length - 1)];
  const Icon = step.icon;
  const last = i >= steps.length - 1;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#132a20]/70 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="bg-[#132a20] px-7 py-5">
          <div className="flex items-center justify-between">
            <p className="nakma-brand text-[16px] tracking-[0.28em] text-white">NAKMA</p>
            <button
              type="button"
              onClick={finish}
              aria-label="Saltar tutorial"
              className="rounded-lg p-1 text-white/50 transition hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="nakma-body mt-1 text-[10px] uppercase tracking-[0.3em] text-[#d7b56d]">
            Tutorial · {ROLE_LABELS[profile.role]}
          </p>
        </div>

        <div className="px-7 pb-7 pt-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#faf6ec] ring-1 ring-[#e6ddc9]">
            <Icon className="h-6 w-6 text-[#8b6d3b]" />
          </span>
          <h2 className="nakma-display mt-4 text-[22px] font-semibold leading-snug text-[#163126]">
            {step.title}
          </h2>
          <p className="nakma-body mt-2 min-h-[96px] text-[14px] leading-relaxed text-[#5d7268]">
            {step.text}
          </p>

          <div className="mt-4 flex items-center gap-1.5">
            {steps.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === i ? "w-6 bg-[#8b6d3b]" : "w-1.5 bg-[#e6ddc9]"
                }`}
              />
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={finish}
              className="nakma-body text-[12.5px] font-medium text-[#5d7268] underline-offset-4 hover:underline"
            >
              Saltar
            </button>
            <div className="flex items-center gap-2">
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setI(i - 1)}
                  className="flex items-center gap-1 rounded-xl border border-[#e6ddc9] px-4 py-2.5 text-[13px] font-semibold text-[#163126] transition hover:bg-[#faf6ec]"
                >
                  <ChevronLeft className="h-4 w-4" /> Atrás
                </button>
              )}
              <button
                type="button"
                onClick={() => (last ? finish() : setI(i + 1))}
                className="rounded-xl bg-[#8b6d3b] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#9c7c45]"
              >
                {last ? "¡Empezar!" : "Siguiente"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
