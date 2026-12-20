"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/profile";
import ChatManager from "@/components/admin/chat/ChatManager";

export default function AdminChatPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoadError("Supabase no está configurado en este entorno.");
      setLoading(false);
      return;
    }
    const sb = supabase;
    let alive = true;
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!alive) return;
      const uid = auth.user?.id ?? null;
      if (!uid) {
        setLoadError("No hay una sesión activa. Volvé a iniciar sesión.");
        setLoading(false);
        return;
      }
      const { data: prof } = await sb
        .from("profiles")
        .select("id, email, full_name, role")
        .eq("id", uid)
        .single();
      if (!alive) return;
      setUserId(uid);
      setMe((prof as Profile | null) ?? null);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#8b6d3b]" />
      </div>
    );
  }

  if (loadError || !userId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-[#e6ddc9] bg-white p-8 text-center">
          <p className="nakma-body text-[15px] text-[#5d7268]">
            {loadError ?? "No se pudo cargar el chat."}
          </p>
        </div>
      </div>
    );
  }

  return <ChatManager userId={userId} me={me} />;
}
