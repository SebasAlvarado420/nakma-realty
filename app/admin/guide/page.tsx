"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  Settings,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ROLE_LABELS, type Role } from "@/lib/profile";

type Section = {
  icon: typeof Building2;
  title: string;
  href?: string;
  steps: string[];
  roles: Role[];
};

const ALL: Role[] = ["owner", "admin", "broker", "marketing", "legal", "dev"];

const SECTIONS: Section[] = [
  {
    icon: Smartphone,
    title: "1. Instalá el panel como app en tu celular",
    href: "/admin",
    roles: ALL,
    steps: [
      "En el Dashboard vas a ver la tarjeta “Instalar NAKMA Panel”. En Android/Chrome: tocá “Instalar app”. En iPhone (Safari): botón Compartir → “Agregar a pantalla de inicio”.",
      "Te queda el ícono de NAKMA como cualquier app — sin App Store.",
    ],
  },
  {
    icon: Bell,
    title: "2. Activá las notificaciones",
    href: "/admin",
    roles: ALL,
    steps: [
      "Dentro de la app, tocá “Activar notificaciones” (en el Dashboard o abajo en el menú) y aceptá el permiso.",
      "Con eso te suena el celular al instante cuando entra un lead de WhatsApp o te asignan una tarea. En iPhone es OBLIGATORIO instalar la app primero (paso 1).",
    ],
  },
  {
    icon: Building2,
    title: "Propiedades: crear y mantener fichas",
    href: "/admin/properties",
    roles: ["owner", "admin", "broker"],
    steps: [
      "“Nueva propiedad” → solo Título y Provincia son obligatorios; llená lo demás según aplique. El código NK se asigna solo.",
      "Subí las fotos ahí mismo (la primera queda de portada). Escribí la descripción en español O en inglés — el sistema la traduce solo al otro idioma al guardar.",
      "Todo lo que escribís se guarda como borrador automáticamente: si se cierra el navegador, al volver seguís donde quedaste.",
      "¿Se vendió o alquiló? Editá la propiedad y cambiale el estado — o archivala si ya no se publica.",
    ],
  },
  {
    icon: MessageCircle,
    title: "Leads: atender a los interesados",
    href: "/admin/leads",
    roles: ["owner", "admin", "broker", "marketing"],
    steps: [
      "Cada clic a WhatsApp del sitio aparece aquí al instante, con la propiedad, el país y el dispositivo del cliente.",
      "Cuando atendés uno: cambiale el estado (Nuevo → Contactado → En proceso → Cerrado) para que el resto del equipo sepa que ya está en manos de alguien.",
      "Usá “Asignar a” para ponerle dueño al lead, y las notas para dejar contexto (qué preguntó, qué se le envió).",
      "Regla de oro: ningún lead se queda en “Nuevo” más de 1 hora en horario laboral.",
    ],
  },
  {
    icon: BarChart3,
    title: "Estadísticas: qué está funcionando",
    href: "/admin/stats",
    roles: ["owner", "admin", "broker", "marketing", "dev"],
    steps: [
      "Elegí el rango (Hoy / 7 / 30 / 90 días) y revisá: visitas, propiedades más vistas, lo más buscado y de dónde llega la gente.",
      "Para brokers: “WhatsApp por propiedad” te dice cuáles fichas están generando interés real.",
      "Para marketing: “Lo más buscado” y “De dónde llegan” dicen qué contenido crear y qué canal está trayendo gente.",
    ],
  },
  {
    icon: ClipboardList,
    title: "Tareas: la organización del equipo",
    href: "/admin/tasks",
    roles: ALL,
    steps: [
      "Revisá tus tareas todos los días con el filtro “Mis tareas” — si te asignan una, te llega notificación al celular.",
      "Movelas de estado cuando avances: Pendiente → En progreso → Hecha.",
      "¿Necesitás algo de otra persona? Creá una tarea con “Nueva tarea”, elegí el área y asignásela — queda registrado y con fecha límite.",
    ],
  },
  {
    icon: MessagesSquare,
    title: "Chat: la comunicación del equipo",
    href: "/admin/chat",
    roles: ALL,
    steps: [
      "En “General” habla todo el equipo; tocá a un compañero para escribirle por mensaje directo.",
      "Los mensajes te llegan como notificación al celular (si activaste las notificaciones) y como aviso dentro del panel.",
      "¿Lo conversado se convirtió en trabajo? Usá el botón “+ Tarea” del chat para dejarlo asignado con responsable y fecha.",
    ],
  },
  {
    icon: FolderOpen,
    title: "Archivos: el Drive de NAKMA",
    href: "/admin/files",
    roles: ALL,
    steps: [
      "Aquí viven las fotos de propiedades, los Exceles y los documentos de la empresa — organizados por carpetas.",
      "Las fotos de cada propiedad van en propiedades/NKxx. Lo de campañas y diseños, en marketing/. Los Exceles, en exceles/.",
      "Subí con el botón “Subir archivos” o arrastrando los archivos a la pantalla. Todo queda respaldado y accesible para el equipo.",
      "La carpeta legal/ es privada: solo la ven Legal y Administración.",
    ],
  },
  {
    icon: Users,
    title: "Equipo: roles y accesos (solo Administración)",
    href: "/admin/team",
    roles: ["owner", "admin"],
    steps: [
      "Cuando alguien nuevo crea su cuenta, aparece aquí. Si su correo estaba pre-aprobado, entra con rol automático; si no, asignáselo vos.",
      "El rol define qué secciones ve cada quien — cambiarlo toma un clic.",
    ],
  },
  {
    icon: Settings,
    title: "Datos del negocio e Historial (solo Administración)",
    href: "/admin/settings",
    roles: ["owner", "admin"],
    steps: [
      "En “Datos del negocio” se edita el WhatsApp oficial, correo, redes y horario que muestra el sitio público.",
      "En “Historial” queda registrado quién hizo qué en el panel.",
    ],
  },
  {
    icon: ShieldCheck,
    title: "Tu rol: Legal",
    roles: ["legal"],
    steps: [
      "Tu día a día vive en Tareas (lo que el equipo te pide: revisiones, contratos, due diligence) y en Archivos → carpeta legal/, que solo ven Legal y Administración.",
      "Cuando termines una revisión, marcá la tarea como Hecha y subí el documento final a legal/ — así queda trazable.",
    ],
  },
];

export default function GuidePage() {
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      const id = data.user?.id;
      if (!id || !supabase) return;
      const { data: p } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", id)
        .single();
      if (p) {
        setRole(p.role as Role);
        setName((p.full_name as string) || "");
      }
    });
  }, []);

  const visible = role
    ? SECTIONS.filter((s) => s.roles.includes(role))
    : SECTIONS;

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-4xl">
        <p className="nakma-body text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
          Bienvenida al equipo · NAKMA Panel
        </p>
        <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
          Guía {name ? `para ${name.split(" ")[0]}` : "del panel"}
        </h1>
        <p className="nakma-body mt-2 text-[15px] text-[#5d7268]">
          {role ? (
            <>
              Esta guía está armada para tu rol:{" "}
              <span className="font-semibold text-[#8b6d3b]">
                {ROLE_LABELS[role]}
              </span>
              . Seguí los pasos en orden la primera vez; después queda de
              referencia.
            </>
          ) : (
            "Cargando tu rol…"
          )}
        </p>

        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#d7b56d] bg-[#faf6ec] p-5">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#8b6d3b]" />
          <p className="nakma-body text-[13.5px] leading-relaxed text-[#163126]">
            <strong>Lo esencial en una línea:</strong> instalá la app, activá
            las notificaciones, y revisá <strong>Tareas</strong> y{" "}
            <strong>Leads</strong> todos los días. El resto de esta guía te
            explica cada sección de tu menú.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {visible.map((s) => (
            <div
              key={s.title}
              className="rounded-2xl border border-[#e6ddc9] bg-white p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2.5 text-[16px] font-semibold text-[#163126]">
                  <s.icon className="h-5 w-5 text-[#8b6d3b]" /> {s.title}
                </h2>
                {s.href && (
                  <Link
                    href={s.href}
                    className="nakma-body shrink-0 text-[12.5px] font-semibold text-[#8b6d3b] underline-offset-4 hover:underline"
                  >
                    Abrir sección →
                  </Link>
                )}
              </div>
              <ul className="mt-4 space-y-2.5">
                {s.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2e7d4f]" />
                    <span className="nakma-body text-[13.5px] leading-relaxed text-[#163126]">
                      {step}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="nakma-body mt-8 text-center text-[13px] text-[#5d7268]">
          ¿Dudas o algo que no funciona? Escribile a Administración o creá una
          tarea en el área Desarrollo.
        </p>
      </div>
    </section>
  );
}
