"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Loader2, Plus, Send, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ROLE_LABELS, type Profile } from "@/lib/profile";
import NewTaskModal, {
  type NewTaskInput,
} from "@/components/admin/tasks/NewTaskModal";

/** Clave de la conversación general (todo el equipo). */
const GENERAL = "general";

type ChatMessage = {
  id: string;
  sender_id: string;
  recipient_id: string | null;
  body: string;
  created_at: string;
};

type ChatRead = {
  conversation: string;
  last_read_at: string;
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  const out = parts.map((w) => w[0]?.toUpperCase() ?? "").join("");
  return out || "?";
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - day.getTime()) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  return d.toLocaleDateString("es-CR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8b6d3b] text-[12px] font-semibold text-white">
      {initialsOf(name)}
    </span>
  );
}

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#d7b56d] px-1.5 text-[11px] font-bold text-[#132a20]">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export default function ChatManager({
  userId,
  me,
}: {
  userId: string;
  me: Profile | null;
}) {
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [active, setActive] = useState<string>(GENERAL);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);

  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const team = useMemo(
    () => allProfiles.filter((p) => p.id !== userId),
    [allProfiles, userId]
  );

  const profileById = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const p of allProfiles) map.set(p.id, p);
    if (me) map.set(me.id, me);
    return map;
  }, [allProfiles, me]);

  const activeProfile = active === GENERAL ? null : profileById.get(active);

  /** Marca una conversación como leída (chat_reads) y limpia su badge. */
  const markRead = useCallback(
    async (conversation: string) => {
      setUnread((prev) =>
        prev[conversation] ? { ...prev, [conversation]: 0 } : prev
      );
      if (!supabase) return;
      await supabase.from("chat_reads").upsert(
        {
          user_id: userId,
          conversation,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: "user_id,conversation" }
      );
    },
    [userId]
  );

  // Carga inicial: equipo, lecturas y conteo de no leídos.
  useEffect(() => {
    if (!supabase) {
      setLoadError("Supabase no está configurado en este entorno.");
      setLoadingList(false);
      setLoadingMessages(false);
      return;
    }
    const sb = supabase;
    let alive = true;
    (async () => {
      const [profsRes, readsRes, recentRes] = await Promise.all([
        sb
          .from("profiles")
          .select("id, email, full_name, role")
          .neq("role", "pending")
          .order("full_name"),
        sb
          .from("chat_reads")
          .select("conversation, last_read_at")
          .eq("user_id", userId),
        sb
          .from("messages")
          .select("id, sender_id, recipient_id, created_at")
          .order("created_at", { ascending: false })
          .limit(500),
      ]);
      if (!alive) return;
      if (profsRes.error) {
        setLoadError("No se pudo cargar el equipo. Revisá tu conexión.");
        setLoadingList(false);
        return;
      }
      setAllProfiles((profsRes.data ?? []) as Profile[]);

      const reads = new Map<string, number>();
      for (const r of (readsRes.data ?? []) as ChatRead[]) {
        reads.set(r.conversation, Date.parse(r.last_read_at));
      }
      const counts: Record<string, number> = {};
      const recent = (recentRes.data ?? []) as Omit<ChatMessage, "body">[];
      for (const m of recent) {
        if (m.sender_id === userId) continue;
        const conv =
          m.recipient_id === null
            ? GENERAL
            : m.recipient_id === userId
              ? m.sender_id
              : null;
        if (!conv) continue;
        const lastRead = reads.get(conv);
        if (lastRead === undefined || Date.parse(m.created_at) > lastRead) {
          counts[conv] = (counts[conv] ?? 0) + 1;
        }
      }
      setUnread(counts);
      setLoadingList(false);
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  /** Carga los últimos 100 mensajes de una conversación. */
  const loadMessages = useCallback(
    async (conversation: string) => {
      if (!supabase) return;
      setLoadingMessages(true);
      const base = supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      const { data, error } =
        conversation === GENERAL
          ? await base.is("recipient_id", null)
          : await base.or(
              `and(sender_id.eq.${userId},recipient_id.eq.${conversation}),and(sender_id.eq.${conversation},recipient_id.eq.${userId})`
            );
      if (error) {
        setLoadError("No se pudieron cargar los mensajes. Intentá de nuevo.");
      } else {
        setLoadError(null);
        setMessages(((data ?? []) as ChatMessage[]).reverse());
      }
      setLoadingMessages(false);
    },
    [userId]
  );

  // Al cambiar de conversación: cargar mensajes y marcar como leída.
  useEffect(() => {
    void loadMessages(active);
    void markRead(active);
  }, [active, loadMessages, markRead]);

  // Tiempo real: INSERT en `messages`.
  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("admin-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (!row?.id) return;
          // Guardia extra: ignorar DMs ajenos (RLS ya los filtra).
          if (
            row.recipient_id !== null &&
            row.sender_id !== userId &&
            row.recipient_id !== userId
          ) {
            return;
          }
          const conv =
            row.recipient_id === null
              ? GENERAL
              : row.sender_id === userId
                ? row.recipient_id
                : row.sender_id;
          if (conv === activeRef.current) {
            setMessages((prev) =>
              prev.some((m) => m.id === row.id) ? prev : [...prev, row]
            );
            if (row.sender_id !== userId) void markRead(conv);
          } else if (row.sender_id !== userId) {
            setUnread((prev) => ({ ...prev, [conv]: (prev[conv] ?? 0) + 1 }));
          }
        }
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [userId, markRead]);

  // Auto-scroll al final cuando cambian los mensajes.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loadingMessages]);

  function autoGrow() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  const send = useCallback(async () => {
    const body = draft.trim();
    if (!body || sending || !supabase) return;
    setSending(true);
    setSendError(null);
    const conversation = activeRef.current;
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: userId,
        recipient_id: conversation === GENERAL ? null : conversation,
        body: body.slice(0, 4000),
      })
      .select("*")
      .single();
    if (error) {
      setSendError("No se pudo enviar el mensaje. Intentá de nuevo.");
    } else {
      setDraft("");
      const el = textareaRef.current;
      if (el) el.style.height = "auto";
      if (data) {
        const row = data as ChatMessage;
        setMessages((prev) =>
          prev.some((m) => m.id === row.id) ? prev : [...prev, row]
        );
      }
      void markRead(conversation);
    }
    setSending(false);
  }, [draft, sending, userId, markRead]);

  function openConversation(conversation: string) {
    setActive(conversation);
    setMobileChatOpen(true);
    setSendError(null);
  }

  async function createTask(input: NewTaskInput) {
    if (!supabase) throw new Error("Supabase no está configurado.");
    const { error } = await supabase
      .from("tasks")
      .insert({ ...input, status: "pendiente", created_by: userId });
    if (error) throw new Error(error.message);
  }

  // Mensajes agrupados con separadores de fecha.
  const grouped = useMemo(() => {
    const out: { label: string; items: ChatMessage[] }[] = [];
    let currentKey = "";
    for (const m of messages) {
      const key = dayKey(m.created_at);
      if (key !== currentKey) {
        currentKey = key;
        out.push({ label: dayLabel(m.created_at), items: [] });
      }
      out[out.length - 1].items.push(m);
    }
    return out;
  }, [messages]);

  const rowCls = (isActive: boolean) =>
    `flex w-full items-center gap-3 px-4 py-3 text-left transition ${
      isActive ? "bg-[#f7f2e8]" : "hover:bg-[#faf7ef]"
    }`;

  return (
    <section className="flex h-[calc(100dvh-61px)] flex-col px-4 pb-4 pt-5 md:px-8 lg:h-dvh lg:pb-6 lg:pt-8">
      {/* Encabezado de página */}
      <div className="shrink-0">
        <p className="text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b] sm:text-sm">
          Comunicación interna · NAKMA Panel
        </p>
        <h1 className="nakma-display mt-1 text-2xl font-semibold text-[#163126] md:text-3xl">
          Chat del equipo
        </h1>
      </div>

      {/* Contenedor principal */}
      <div className="mt-4 flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
        {/* Columna izquierda: conversaciones */}
        <aside
          className={`${
            mobileChatOpen ? "hidden lg:flex" : "flex"
          } w-full flex-col border-[#e6ddc9] lg:w-72 lg:shrink-0 lg:border-r`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            <button
              type="button"
              onClick={() => openConversation(GENERAL)}
              className={rowCls(active === GENERAL)}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#163126] text-[#d7b56d]">
                <Users className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-[#163126]">
                  General
                </span>
                <span className="block text-[12px] text-[#5d7268]">
                  Todo el equipo
                </span>
              </span>
              <UnreadBadge count={unread[GENERAL] ?? 0} />
            </button>

            <p className="mt-3 px-4 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b6d3b]">
              Equipo
            </p>

            {loadingList && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-[#8b6d3b]" />
              </div>
            )}

            {!loadingList && team.length === 0 && (
              <p className="px-4 py-6 text-center text-[13px] text-[#5d7268]">
                Todavía no hay más miembros en el equipo.
              </p>
            )}

            {!loadingList &&
              team.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openConversation(p.id)}
                  className={rowCls(active === p.id)}
                >
                  <Avatar name={p.full_name} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold text-[#163126]">
                      {p.full_name}
                    </span>
                    <span className="block text-[12px] text-[#5d7268]">
                      {ROLE_LABELS[p.role]}
                    </span>
                  </span>
                  <UnreadBadge count={unread[p.id] ?? 0} />
                </button>
              ))}
          </div>
        </aside>

        {/* Panel derecho: conversación activa */}
        <div
          className={`${
            mobileChatOpen ? "flex" : "hidden lg:flex"
          } min-w-0 flex-1 flex-col`}
        >
          {/* Encabezado de la conversación */}
          <div className="flex shrink-0 items-center gap-3 border-b border-[#e6ddc9] px-4 py-3">
            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              aria-label="Volver a la lista"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5d7268] transition hover:bg-[#f7f2e8] hover:text-[#163126] lg:hidden"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            {active === GENERAL ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#163126] text-[#d7b56d]">
                <Users className="h-4.5 w-4.5" />
              </span>
            ) : (
              <Avatar name={activeProfile?.full_name ?? "?"} />
            )}
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-[#163126]">
                {active === GENERAL
                  ? "General"
                  : (activeProfile?.full_name ?? "Miembro del equipo")}
              </p>
              <p className="text-[12px] text-[#5d7268]">
                {active === GENERAL
                  ? "Todo el equipo"
                  : activeProfile
                    ? ROLE_LABELS[activeProfile.role]
                    : "Mensaje directo"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTaskModal(true)}
              className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#e6ddc9] bg-white px-3 py-2 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
            >
              <Plus className="h-4 w-4 text-[#8b6d3b]" />
              Tarea
            </button>
          </div>

          {/* Mensajes */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto bg-[#f7f2e8]/60 px-4 py-4"
          >
            {loadingMessages && (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#8b6d3b]" />
              </div>
            )}

            {!loadingMessages && loadError && (
              <div className="flex h-full items-center justify-center">
                <p className="text-[14px] text-[#5d7268]">{loadError}</p>
              </div>
            )}

            {!loadingMessages && !loadError && messages.length === 0 && (
              <div className="flex h-full items-center justify-center">
                <p className="text-center text-[14px] text-[#5d7268]">
                  Todavía no hay mensajes — escribí el primero 👋
                </p>
              </div>
            )}

            {!loadingMessages &&
              !loadError &&
              grouped.map((group) => (
                <div key={group.label}>
                  <div className="my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#e6ddc9]" />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b6d3b]">
                      {group.label}
                    </span>
                    <span className="h-px flex-1 bg-[#e6ddc9]" />
                  </div>
                  <div className="space-y-2">
                    {group.items.map((m) => {
                      const mine = m.sender_id === userId;
                      const sender = profileById.get(m.sender_id);
                      return (
                        <div
                          key={m.id}
                          className={`flex ${mine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 sm:max-w-[70%] ${
                              mine
                                ? "rounded-br-md bg-[#163126] text-white"
                                : "rounded-bl-md border border-[#e6ddc9] bg-white text-[#163126]"
                            }`}
                          >
                            {!mine && active === GENERAL && (
                              <p className="mb-0.5 text-[11px] font-semibold text-[#8b6d3b]">
                                {sender?.full_name ?? "Miembro del equipo"}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                              {m.body}
                            </p>
                            <p
                              className={`mt-1 text-right text-[10px] ${
                                mine ? "text-white/60" : "text-[#9ba0a4]"
                              }`}
                            >
                              {timeLabel(m.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>

          {/* Composer */}
          <div className="shrink-0 border-t border-[#e6ddc9] bg-white px-3 py-3">
            {sendError && (
              <p className="mb-2 rounded-xl bg-[#f6e7e2] px-3.5 py-2 text-[12px] font-medium text-[#9c3d2e]">
                {sendError}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  autoGrow();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder="Escribí un mensaje…"
                aria-label="Mensaje"
                className="max-h-[140px] min-h-[44px] flex-1 resize-none rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[#163126] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={sending || !draft.trim()}
                aria-label="Enviar mensaje"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#163126] text-white transition hover:bg-[#132a20] disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <Send className="h-4.5 w-4.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {showTaskModal && (
        <NewTaskModal
          profiles={allProfiles}
          onClose={() => setShowTaskModal(false)}
          onSave={createTask}
        />
      )}
    </section>
  );
}
