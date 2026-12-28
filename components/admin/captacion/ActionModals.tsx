"use client";

// Modales de acción del módulo de Captación: descartar, asignar, nota,
// registrar contacto, agendar cita y exclusiva firmada.

import { useState } from "react";
import { X } from "lucide-react";
import { ROLE_LABELS, type Profile } from "@/lib/profile";
import {
  CONTACT_CHANNELS,
  REJECT_REASONS,
  zoneLabel,
  type ContactChannel,
  type ProspectProperty,
} from "./types";

const fieldCls =
  "w-full rounded-xl border border-[#e6ddc9] bg-white px-3.5 py-2.5 text-[14px] text-[#132a20] outline-none transition placeholder:text-[#9ba0a4] focus:border-[#8b6d3b]";
const labelCls = "mb-1.5 block text-[12px] font-semibold text-[#132a20]";

export function ModalShell({
  title,
  prospect,
  saving,
  onClose,
  children,
  wide,
}: {
  title: string;
  prospect: ProspectProperty;
  saving: boolean;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#132a20]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-[#e6ddc9] bg-white p-6 shadow-[0_24px_60px_rgba(19,42,32,0.25)] sm:rounded-3xl ${
          wide ? "sm:max-w-xl" : "sm:max-w-lg"
        }`}
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0 pr-3">
            <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b]">
              Captación · NAKMA Panel
            </p>
            <h2 className="nakma-display mt-1 text-xl font-semibold text-[#132a20]">
              {title}
            </h2>
            <p className="mt-1 truncate text-[13px] text-[#5d7268]">
              {prospect.title ?? "(Sin título)"} · {zoneLabel(prospect.zone)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5d7268] transition hover:bg-[#f7f2e8] hover:text-[#132a20]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FooterButtons({
  saving,
  disabled,
  confirmLabel,
  onClose,
  danger,
}: {
  saving: boolean;
  disabled?: boolean;
  confirmLabel: string;
  onClose: () => void;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-2.5 pt-1">
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="rounded-xl border border-[#e6ddc9] px-4 py-2.5 text-[13px] font-semibold text-[#5d7268] transition hover:bg-[#f7f2e8] disabled:opacity-40"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={saving || disabled}
        className={`rounded-xl px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white transition hover:opacity-90 disabled:opacity-40 ${
          danger ? "bg-[#9c3d2e]" : "bg-[#163126]"
        }`}
      >
        {saving ? "Guardando…" : confirmLabel}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Descartar candidata                                               */
/* ---------------------------------------------------------------- */

export function RejectModal({
  prospect,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState<string>(REJECT_REASONS[0]);
  const [other, setOther] = useState("");
  const [saving, setSaving] = useState(false);
  const isOther = reason === "otro";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const finalReason = isOther ? other.trim() : reason;
    if (!finalReason) return;
    setSaving(true);
    try {
      await onConfirm(finalReason.slice(0, 200));
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Descartar candidata" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="reject-reason" className={labelCls}>
            Motivo del descarte
          </label>
          <select
            id="reject-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={fieldCls}
          >
            {REJECT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value="otro">Otro…</option>
          </select>
        </div>
        {isOther && (
          <div>
            <label htmlFor="reject-other" className={labelCls}>
              Detalle del motivo
            </label>
            <input
              id="reject-other"
              value={other}
              onChange={(e) => setOther(e.target.value)}
              maxLength={200}
              autoFocus
              placeholder="Ej.: anuncio duplicado"
              className={fieldCls}
            />
          </div>
        )}
        <p className="rounded-xl bg-[#f7f2e8] px-3.5 py-2.5 text-[12px] text-[#5d7268]">
          El radar usa estos motivos para recalibrar futuras candidatas.
        </p>
        <FooterButtons
          saving={saving}
          disabled={isOther && !other.trim()}
          confirmLabel="Descartar"
          onClose={onClose}
          danger
        />
      </form>
    </ModalShell>
  );
}

/* ---------------------------------------------------------------- */
/* Asignar agente                                                    */
/* ---------------------------------------------------------------- */

export function AssignModal({
  prospect,
  profiles,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  profiles: Profile[];
  onClose: () => void;
  onConfirm: (agentId: string | null) => Promise<void>;
}) {
  const agents = profiles.filter((p) =>
    ["owner", "admin", "broker"].includes(p.role)
  );
  const [agentId, setAgentId] = useState(prospect.assigned_to ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(agentId || null);
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Asignar agente" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="assign-agent" className={labelCls}>
            Agente responsable
          </label>
          <select
            id="assign-agent"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className={fieldCls}
          >
            <option value="">Sin asignar</option>
            {agents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} · {ROLE_LABELS[p.role]}
              </option>
            ))}
          </select>
        </div>
        <FooterButtons saving={saving} confirmLabel="Asignar" onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ---------------------------------------------------------------- */
/* Nota interna                                                      */
/* ---------------------------------------------------------------- */

export function NoteModal({
  prospect,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void>;
}) {
  const [note, setNote] = useState(prospect.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(note.trim());
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Nota interna" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="prospect-note" className={labelCls}>
            Nota (visible para el equipo)
          </label>
          <textarea
            id="prospect-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            autoFocus
            placeholder="Contexto, acuerdos o próximos pasos"
            className={`${fieldCls} resize-y`}
          />
        </div>
        <FooterButtons saving={saving} confirmLabel="Guardar nota" onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ---------------------------------------------------------------- */
/* Registrar contacto                                                */
/* ---------------------------------------------------------------- */

function todayLocal(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function ContactModal({
  prospect,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
  onConfirm: (channel: ContactChannel, dateISO: string) => Promise<void>;
}) {
  const [channel, setChannel] = useState<ContactChannel>("portal_message");
  const [date, setDate] = useState(todayLocal());
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    setSaving(true);
    try {
      await onConfirm(channel, new Date(`${date}T12:00:00`).toISOString());
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Registrar contacto" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-channel" className={labelCls}>
              Canal
            </label>
            <select
              id="contact-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as ContactChannel)}
              className={fieldCls}
            >
              {CONTACT_CHANNELS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="contact-date" className={labelCls}>
              Fecha del contacto
            </label>
            <input
              id="contact-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={fieldCls}
            />
          </div>
        </div>
        <p className="rounded-xl bg-[#f7f2e8] px-3.5 py-2.5 text-[12px] text-[#5d7268]">
          La candidata pasa a <strong>Contactadas</strong> y se suma un intento
          de contacto al historial del propietario.
        </p>
        <FooterButtons
          saving={saving}
          disabled={!date}
          confirmLabel="Registrar"
          onClose={onClose}
        />
      </form>
    </ModalShell>
  );
}

/* ---------------------------------------------------------------- */
/* Agendar cita                                                      */
/* ---------------------------------------------------------------- */

export function MeetingModal({
  prospect,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
  onConfirm: (dateISO: string) => Promise<void>;
}) {
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    setSaving(true);
    try {
      await onConfirm(new Date(date).toISOString());
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Agendar cita" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="meeting-date" className={labelCls}>
            Fecha y hora de la cita
          </label>
          <input
            id="meeting-date"
            type="datetime-local"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            autoFocus
            className={fieldCls}
          />
        </div>
        <FooterButtons
          saving={saving}
          disabled={!date}
          confirmLabel="Agendar"
          onClose={onClose}
        />
      </form>
    </ModalShell>
  );
}

/* ---------------------------------------------------------------- */
/* Exclusiva firmada                                                 */
/* ---------------------------------------------------------------- */

export function ListedModal({
  prospect,
  onClose,
  onConfirm,
}: {
  prospect: ProspectProperty;
  onClose: () => void;
  onConfirm: (createDraft: boolean) => Promise<void>;
}) {
  const [createDraft, setCreateDraft] = useState(true);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(createDraft);
      onClose();
    } catch {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Exclusiva firmada" prospect={prospect} saving={saving} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <p className="text-[14px] leading-relaxed text-[#5d7268]">
          ¡Felicidades! La propiedad pasa a{" "}
          <strong className="text-[#132a20]">Exclusiva firmada</strong>.
        </p>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e6ddc9] bg-[#f7f2e8]/60 px-3.5 py-3">
          <input
            type="checkbox"
            checked={createDraft}
            onChange={(e) => setCreateDraft(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#163126]"
          />
          <span className="text-[13px] text-[#132a20]">
            <strong>Crear borrador en Propiedades</strong>
            <span className="mt-0.5 block text-[12px] text-[#5d7268]">
              Se crea archivada (no visible en el sitio) con los datos del
              anuncio, lista para completar fotos y descripción.
            </span>
          </span>
        </label>
        <FooterButtons saving={saving} confirmLabel="Confirmar" onClose={onClose} />
      </form>
    </ModalShell>
  );
}
