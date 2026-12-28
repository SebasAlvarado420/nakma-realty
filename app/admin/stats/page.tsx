"use client";

/**
 * Analítica del panel — pestañas:
 *  · Sitio    → la analítica propia de siempre (get_stats), intacta.
 *  · Canales  → leads por utm_source/campaña, gasto manual, costo por
 *               lead calificado y embudo completo. Funciona con datos propios.
 *  · GA4      → Google Analytics 4 (Data API) si está configurado en Vercel.
 *  · Meta Ads → campañas de Meta (Marketing API) si está configurado.
 */

import { useState } from "react";
import {
  BarChart3,
  Filter,
  LineChart,
  Megaphone,
} from "lucide-react";
import SiteTab from "@/components/admin/stats/SiteTab";
import ChannelsTab from "@/components/admin/stats/ChannelsTab";
import Ga4Tab from "@/components/admin/stats/Ga4Tab";
import MetaAdsTab from "@/components/admin/stats/MetaAdsTab";

const TABS = [
  { id: "site", label: "Sitio", icon: BarChart3 },
  { id: "channels", label: "Canales", icon: Filter },
  { id: "ga4", label: "GA4", icon: LineChart },
  { id: "meta", label: "Meta Ads", icon: Megaphone },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function AdminStatsPage() {
  const [tab, setTab] = useState<TabId>("site");
  // Montamos cada pestaña la primera vez que se visita y la dejamos viva
  // (oculta) para no recargar datos al cambiar de pestaña.
  const [visited, setVisited] = useState<Record<TabId, boolean>>({
    site: true,
    channels: false,
    ga4: false,
    meta: false,
  });

  const open = (id: TabId) => {
    setTab(id);
    setVisited((v) => (v[id] ? v : { ...v, [id]: true }));
  };

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Encabezado */}
        <div>
          <p className="nakma-body text-[12px] uppercase tracking-[0.28em] text-[#8b6d3b]">
            Resultados · NAKMA Panel
          </p>
          <h1 className="nakma-display mt-2 text-3xl text-[#163126] md:text-4xl">
            Analítica
          </h1>
          <p className="mt-2 text-[15px] text-[#5d7268]">
            Quiénes visitan el sitio, qué canales traen leads y cuánto cuesta
            cada uno.
          </p>
        </div>

        {/* Pestañas */}
        <div
          className="mt-6 flex flex-wrap gap-2 border-b border-[#e6ddc9] pb-3"
          role="tablist"
          aria-label="Secciones de analítica"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => open(t.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-semibold transition ${
                tab === t.id
                  ? "bg-[#163126] text-white"
                  : "border border-[#e6ddc9] bg-white text-[#163126] hover:bg-[#f7f2e8]"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        <div className="mt-6">
          {visited.site && (
            <div hidden={tab !== "site"}>
              <SiteTab />
            </div>
          )}
          {visited.channels && (
            <div hidden={tab !== "channels"}>
              <ChannelsTab />
            </div>
          )}
          {visited.ga4 && (
            <div hidden={tab !== "ga4"}>
              <Ga4Tab />
            </div>
          )}
          {visited.meta && (
            <div hidden={tab !== "meta"}>
              <MetaAdsTab />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
