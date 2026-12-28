"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";
import { captureAttribution } from "@/lib/attribution";
import { mkViewZone } from "@/lib/analytics";

/** Registra un pageview por cada cambio de ruta del sitio público. */
export default function AnalyticsTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (last.current === pathname) return;
    last.current = pathname;
    captureAttribution();
    track({ type: "pageview", path: pathname });
    const zone = pathname.match(/^\/costa-rica\/([^/]+)/)?.[1];
    if (zone) mkViewZone(zone);
  }, [pathname]);

  return null;
}
