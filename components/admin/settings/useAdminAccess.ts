"use client";

// Hook compartido de las secciones nuevas de Configuración: obtiene el
// access_token de la sesión de Supabase (para llamar a /api/admin/*) y el
// rol del usuario actual (para mostrar u ocultar secciones).
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Role } from "@/lib/profile";

export type AdminAccess = {
  /** undefined = cargando; null = sin sesión. */
  token: string | null | undefined;
  userId: string | null;
  /** undefined = cargando; null = no se pudo leer el perfil. */
  role: Role | null | undefined;
};

export function useAdminAccess(): AdminAccess {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) {
        setToken(null);
        setRole(null);
        return;
      }
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!alive) return;
      if (!session) {
        setToken(null);
        setRole(null);
        return;
      }
      setToken(session.access_token);
      setUserId(session.user.id);
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();
      if (!alive) return;
      setRole((profile?.role as Role | undefined) ?? null);
    }
    void load();
    return () => {
      alive = false;
    };
  }, []);

  return { token, userId, role };
}
