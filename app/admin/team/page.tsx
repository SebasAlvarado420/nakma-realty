"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Users,
  Clock,
  Check,
  UserPlus,
  ShieldCheck,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ROLE_LABELS, type Profile, type Role } from "@/lib/profile";

// La tabla profiles también trae la fecha de alta.
type TeamMember = Profile & { created_at: string | null };

/** Roles asignables desde esta pantalla (todos menos 'pending'). */
const ASSIGNABLE: Role[] = ["owner", "admin", "broker", "marketing", "legal", "dev"];

/** Botones rápidos para aprobar cuentas pendientes. */
const QUICK_ROLES: Role[] = ["broker", "marketing", "legal", "admin", "dev"];

/** Qué ve cada rol dentro del panel (tarjeta informativa). */
const ROLE_SCOPES: { who: string; what: string }[] = [
  { who: "Dueño / Administración", what: "Todo el panel" },
  { who: "Broker", what: "Propiedades, leads, tareas y estadísticas" },
  { who: "Marketing", what: "Estadísticas, leads y tareas" },
  { who: "Legal", what: "Tareas y dashboard" },
  { who: "Desarrollo", what: "Estadísticas y tareas" },
];

function initialsOf(m: TeamMember): string {
  const source = m.full_name?.trim() || m.email || "?";
  const parts = source.replace(/@.*$/, "").split(/[\s._-]+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "?";
  const b = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (a + b).toUpperCase();
}

function displayName(m: TeamMember): string {
  return m.full_name?.trim() || m.email || "Sin nombre";
}

function joinedOn(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString("es-CR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Avatar({ member }: { member: TeamMember }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#8b6d3b] text-[14px] font-semibold tracking-wide text-white">
      {initialsOf(member)}
    </span>
  );
}

export default function AdminTeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase no está configurado; no se puede cargar el equipo.");
      setLoading(false);
      return;
    }
    const { data, error: err } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at");
    if (err) {
      setError("No se pudo cargar el equipo. Revisá la conexión e intentá de nuevo.");
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as TeamMember[];
    rows.sort((a, b) => {
      const aPending = a.role === "pending" ? 0 : 1;
      const bPending = b.role === "pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      const at = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bt = b.created_at ? new Date(b.created_at).getTime() : 0;
      return at - bt;
    });
    setMembers(rows);
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    if (supabase) {
      void supabase.auth
        .getUser()
        .then(({ data }) => setCurrentUserId(data.user?.id ?? null));
    }
    return () => {
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
    };
  }, [load]);

  async function changeRole(target: TeamMember, newRole: Role) {
    if (!supabase || newRole === target.role) return;
    setSavingId(target.id);
    setError("");
    try {
      const { error: err } = await supabase.rpc("set_user_role", {
        target: target.id,
        new_role: newRole,
      });
      if (err) {
        setError(
          `No se pudo cambiar el rol de ${displayName(target)}. ${err.message ?? ""}`.trim()
        );
        return;
      }
      await load();
      setConfirmedId(target.id);
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirmedId(null), 2800);
    } finally {
      setSavingId(null);
    }
  }

  const pending = members.filter((m) => m.role === "pending");
  const team = members.filter((m) => m.role !== "pending");

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
          Roles y accesos · NAKMA Panel
        </p>
        <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
          Equipo
        </h1>
        <p className="mt-2 text-[15px] text-[#5d7268]">
          Asigná el rol de cada persona; el rol define qué secciones del panel puede usar.
        </p>

        {error && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p className="text-[13px] text-red-700">{error}</p>
          </div>
        )}

        {loading && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#8b6d3b]" />
            <p className="text-[14px] text-[#5d7268]">Cargando el equipo…</p>
          </div>
        )}

        {/* Esperando aprobación */}
        {!loading && pending.length > 0 && (
          <div className="mt-8 rounded-2xl border border-[#d7b56d] bg-[#fdfaf3] p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#163126]">
              <Clock className="h-4 w-4 text-[#8b6d3b]" /> Esperando aprobación
            </h2>
            <p className="mt-1 text-[13px] text-[#5d7268]">
              Estas cuentas ya confirmaron su correo. Asignales un rol para darles acceso al
              panel; mientras tanto no pueden entrar.
            </p>
            <div className="mt-5 space-y-4">
              {pending.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#ece2cb] bg-white p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar member={m} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[#163126]">
                        {displayName(m)}
                      </p>
                      <p className="truncate text-[12px] text-[#5d7268]">
                        {m.email ?? "—"}
                        {joinedOn(m.created_at) && ` · se registró el ${joinedOn(m.created_at)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={savingId === m.id}
                        onClick={() => void changeRole(m, r)}
                        className="rounded-lg border border-[#d7b56d] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#8b6d3b] transition hover:bg-[#8b6d3b] hover:text-white disabled:opacity-50"
                      >
                        {ROLE_LABELS[r]}
                      </button>
                    ))}
                    {savingId === m.id && (
                      <Loader2 className="h-4 w-4 animate-spin text-[#8b6d3b]" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lista del equipo */}
        {!loading && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#163126]">
              <Users className="h-4 w-4 text-[#8b6d3b]" /> Equipo
            </h2>
            {team.length === 0 ? (
              <p className="mt-4 text-[14px] text-[#5d7268]">
                Todavía no hay personas con rol asignado. Cuando alguien cree su cuenta,
                aparecerá aquí para que le asignés un rol.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#f0ece3]">
                {team.map((m) => {
                  const isSelf = m.id === currentUserId;
                  const options = ASSIGNABLE.includes(m.role)
                    ? ASSIGNABLE
                    : [m.role, ...ASSIGNABLE];
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar member={m} />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[#163126]">
                            {displayName(m)}
                            {isSelf && (
                              <span className="ml-2 text-[12px] font-normal text-[#8b6d3b]">
                                (vos)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[12px] text-[#5d7268]">
                            {m.email ?? "—"}
                            {joinedOn(m.created_at) && ` · alta: ${joinedOn(m.created_at)}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {confirmedId === m.id && (
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-600">
                            <Check className="h-3.5 w-3.5" /> Rol actualizado
                          </span>
                        )}
                        {savingId === m.id && (
                          <Loader2 className="h-4 w-4 animate-spin text-[#8b6d3b]" />
                        )}
                        <select
                          value={m.role}
                          disabled={isSelf || savingId === m.id}
                          onChange={(e) => void changeRole(m, e.target.value as Role)}
                          title={
                            isSelf
                              ? "Por seguridad no podés cambiar tu propio rol."
                              : undefined
                          }
                          className="rounded-xl border border-[#dfe5e0] bg-white px-3 py-2 text-[13px] text-[#163126] outline-none focus:border-[#8b6d3b] disabled:cursor-not-allowed disabled:bg-[#f7f5ef] disabled:text-[#9ba0a4]"
                        >
                          {options.map((r) => (
                            <option key={r} value={r} disabled={r === "pending"}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Cómo agregar a alguien */}
        <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#163126]">
            <UserPlus className="h-4 w-4 text-[#8b6d3b]" /> Cómo agregar a alguien del equipo
          </h2>
          <ol className="mt-4 space-y-3">
            {[
              <>
                La persona entra a{" "}
                <span className="font-semibold text-[#163126]">nakmarealty.com/admin</span> y
                toca «Crear cuenta».
              </>,
              <>Confirma su correo desde el enlace que recibe.</>,
              <>Aquí le asignás su rol y queda con acceso al panel.</>,
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-[14px] text-[#5d7268]">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f7f2e8] text-[12px] font-semibold text-[#8b6d3b]">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="mt-6 overflow-hidden rounded-xl border border-[#f0ece3]">
            <div className="flex items-center gap-2 bg-[#163126] px-4 py-2.5">
              <ShieldCheck className="h-4 w-4 text-[#d7b56d]" />
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white">
                Qué ve cada rol
              </p>
            </div>
            <table className="w-full text-left">
              <tbody className="divide-y divide-[#f0ece3]">
                {ROLE_SCOPES.map(({ who, what }) => (
                  <tr key={who}>
                    <td className="w-[45%] px-4 py-2.5 text-[13px] font-semibold text-[#163126]">
                      {who}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[#5d7268]">{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
