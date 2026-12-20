"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AdminShell from "@/components/admin/AdminShell";
import type { Profile } from "@/lib/profile";

/** Etiquetas PWA del panel — React las eleva al <head>. Solo en /admin. */
function PwaTags() {
  return (
    <>
      <link rel="manifest" href="/admin-manifest.json" />
      <meta name="theme-color" content="#132a20" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      <meta name="apple-mobile-web-app-title" content="NAKMA" />
      <link rel="apple-touch-icon" href="/icons/panel-192.png" />
    </>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Service worker del panel (push + instalable como app).
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      return;
    }
    // Never hang on a loading screen: if Supabase is unreachable fall back to
    // the login screen instead of spinning forever.
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null));
    const safety = setTimeout(
      () => setSession((s) => (s === undefined ? null : s)),
      8000
    );
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      clearTimeout(safety);
      sub.subscription.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async (s: Session) => {
    if (!supabase) return;
    const { data, error: err } = await supabase
      .from("profiles")
      .select("id,email,full_name,role")
      .eq("id", s.user.id)
      .single();
    if (err || !data) {
      // Perfil aún no disponible (p. ej. recién confirmó el correo) —
      // lo tratamos como pendiente para no bloquear la pantalla.
      setProfile({
        id: s.user.id,
        email: s.user.email ?? null,
        full_name: "",
        role: "pending",
      });
      return;
    }
    setProfile(data as Profile);
  }, []);

  // CRÍTICO: solo recargar el perfil cuando cambia EL USUARIO, no en cada
  // refresco de token (Supabase dispara onAuthStateChange al volver a la
  // pestaña; si aquí reseteáramos el perfil, el panel mostraría "Loading…"
  // un instante y React desmontaría los formularios, borrando lo escrito).
  const loadedForUser = useRef<string | null>(null);
  useEffect(() => {
    if (!session) {
      loadedForUser.current = null;
      setProfile(undefined);
      return;
    }
    if (loadedForUser.current === session.user.id) return;
    loadedForUser.current = session.user.id;
    void loadProfile(session);
  }, [session, loadProfile]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      if (error) {
        setError(error.message);
      } else if (!data.session) {
        setNotice(
          "Cuenta creada. Revisá tu correo para confirmarla; después un administrador te asignará el rol."
        );
        setMode("login");
      }
    }
    setBusy(false);
  }

  async function logout() {
    await supabase?.auth.signOut();
    setProfile(undefined);
  }

  // Loading
  if (session === undefined || (session && profile === undefined)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f2e8]">
        <PwaTags />
        <p className="nakma-body text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
          Loading…
        </p>
      </div>
    );
  }

  // Login / registro
  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f2e8] px-6">
        <PwaTags />
        <form
          onSubmit={submit}
          className="w-full max-w-md rounded-[28px] bg-white p-8 shadow-xl sm:p-10"
        >
          <p className="nakma-body text-[11px] uppercase tracking-[0.32em] text-[#8b6d3b]">
            NAKMA Realty
          </p>
          <h1 className="nakma-display mt-3 text-3xl text-[#163126]">
            {mode === "login" ? "Panel NAKMA" : "Crear cuenta"}
          </h1>
          <p className="nakma-body mt-2 text-sm text-[#5d7268]">
            {mode === "login"
              ? "Iniciá sesión para entrar al panel del equipo."
              : "Creá tu cuenta; un administrador te asignará el rol."}
          </p>

          <div className="mt-8 space-y-4">
            {mode === "signup" && (
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nombre completo"
                required
                className="w-full rounded-2xl border border-[#dfe5e0] px-4 py-3 outline-none focus:border-[#8b6d3b]"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo"
              required
              className="w-full rounded-2xl border border-[#dfe5e0] px-4 py-3 outline-none focus:border-[#8b6d3b]"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              required
              minLength={8}
              className="w-full rounded-2xl border border-[#dfe5e0] px-4 py-3 outline-none focus:border-[#8b6d3b]"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            {notice && <p className="text-sm text-[#2e7d4f]">{notice}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-[#163126] py-3.5 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {busy
                ? "Un momento…"
                : mode === "login"
                  ? "Iniciar sesión"
                  : "Crear cuenta"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
                setNotice("");
              }}
              className="nakma-body w-full text-center text-[13px] text-[#8b6d3b] underline-offset-4 hover:underline"
            >
              {mode === "login"
                ? "¿Sos del equipo y no tenés cuenta? Creala aquí"
                : "Ya tengo cuenta — iniciar sesión"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Cuenta pendiente de aprobación
  if (!profile || profile.role === "pending") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f2e8] px-6">
        <PwaTags />
        <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center shadow-xl sm:p-10">
          <p className="nakma-body text-[11px] uppercase tracking-[0.32em] text-[#8b6d3b]">
            NAKMA Realty
          </p>
          <h1 className="nakma-display mt-3 text-3xl text-[#163126]">
            Cuenta en revisión
          </h1>
          <p className="nakma-body mt-3 text-sm leading-relaxed text-[#5d7268]">
            Tu cuenta {profile?.email ? <strong>{profile.email}</strong> : null} está
            creada. Un administrador debe asignarte un rol para que puedas entrar
            al panel.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => session && loadProfile(session)}
              className="rounded-xl bg-[#163126] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:opacity-90"
            >
              Volver a verificar
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#dfe5e0] px-5 py-2.5 text-[13px] font-semibold text-[#5d7268] transition hover:bg-[#f7f2e8]"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Autenticado y con rol — panel completo.
  return (
    <>
      <PwaTags />
      <AdminShell onLogout={logout} profile={profile}>
        {children}
      </AdminShell>
    </>
  );
}
