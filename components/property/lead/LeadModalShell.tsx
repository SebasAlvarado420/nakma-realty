"use client";

// Cascarón accesible compartido por los modales del panel de conversión:
// overlay, cierre con ESC/click afuera, bloqueo del scroll de fondo y
// role="dialog" con aria-labelledby.

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export default function LeadModalShell({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Foco inicial: primer campo del modal; si no hay campos (pantalla de
    // gracias), el primer botón de acción.
    const root = dialogRef.current;
    const first =
      root?.querySelector<HTMLElement>(
        "input:not([tabindex='-1']), select, textarea"
      ) ?? root?.querySelector<HTMLElement>("a[href], button:not([aria-label='Close'])");
    first?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100001] flex items-start justify-center overflow-y-auto bg-[var(--nakma-dark)]/55 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative my-auto w-full max-w-md overflow-hidden rounded-[26px] bg-[var(--nakma-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--nakma-dark)]/8 text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/15"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
}
