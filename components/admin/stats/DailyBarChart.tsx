"use client";

export type DayPoint = { day: string; views: number; visitors: number };

/** "2025-12-17" → "17/12" */
function shortDate(day: string): string {
  const parts = day.split("-");
  if (parts.length !== 3) return day;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

/**
 * Gráfico de barras verticales hecho solo con divs (sin librerías).
 * Una barra por día, altura normalizada al máximo del rango.
 */
export default function DailyBarChart({ points }: { points: DayPoint[] }) {
  const fmt = new Intl.NumberFormat("es-CR");
  const max = Math.max(1, ...points.map((p) => p.views));
  const total = points.reduce((sum, p) => sum + p.views, 0);
  // Etiquetas de fecha cada ~4-5 barras (≈7 etiquetas en el rango).
  const step = Math.max(1, Math.round(points.length / 7));
  // Con pocas barras (p. ej. "Hoy") limitamos el ancho para que no se deformen.
  const narrow = points.length <= 10 ? "max-w-[72px]" : "";

  return (
    <div
      role="img"
      aria-label={`Visitas por día: ${fmt.format(total)} visitas en los últimos ${points.length} ${
        points.length === 1 ? "día" : "días"
      }.`}
    >
      <div className="flex h-40 items-end gap-[3px]">
        {points.map((p) => (
          <div
            key={p.day}
            className={`group flex h-full flex-1 items-end ${narrow}`}
            title={`${shortDate(p.day)}: ${fmt.format(p.views)} ${
              p.views === 1 ? "visita" : "visitas"
            }`}
          >
            <div
              className={`w-full rounded-t-[4px] transition-colors duration-150 ${
                p.views > 0
                  ? "bg-[#8b6d3b] group-hover:bg-[#163126]"
                  : "bg-[#e6ddc9]"
              }`}
              style={{
                height:
                  p.views > 0
                    ? `${Math.max(3, (p.views / max) * 100)}%`
                    : "3px",
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px]" aria-hidden="true">
        {points.map((p, i) => (
          <div
            key={p.day}
            className={`flex-1 whitespace-nowrap text-center text-[10px] tabular-nums text-[#5d7268] ${narrow}`}
          >
            {i % step === 0 ? shortDate(p.day) : " "}
          </div>
        ))}
      </div>
    </div>
  );
}
