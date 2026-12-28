"use client";

// Fase 5 — sección "Video de la propiedad" con carga diferida:
// primero un placeholder (thumbnail + botón play) y recién al clic se monta
// el <iframe> con autoplay. Incluye el JSON-LD VideoObject para SEO.
import { useState } from "react";
import { Play } from "lucide-react";
import { useLang } from "@/lib/i18n";

type ParsedVideo = { provider: "youtube" | "vimeo"; id: string };

const COPY = {
  en: { title: "Property video", play: "Play video" },
  es: { title: "Video de la propiedad", play: "Reproducir video" },
} as const;

/** Parsea YouTube (watch?v=, youtu.be/, /shorts/, /embed/, /live/) y Vimeo. */
export function parseVideoUrl(url: string): ParsedVideo | null {
  const yt = url.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/
  );
  if (yt) return { provider: "youtube", id: yt[1] };

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { provider: "vimeo", id: vimeo[1] };

  return null;
}

export default function PropertyVideo({
  videoUrl,
  title,
  fallbackImage,
  uploadDate,
}: {
  videoUrl: string;
  title: string;
  /** Thumbnail de respaldo (Vimeo no expone uno sin API) — foto principal. */
  fallbackImage: string;
  uploadDate?: string;
}) {
  const { lang } = useLang();
  const [playing, setPlaying] = useState(false);

  const video = parseVideoUrl(videoUrl);
  if (!video) return null;

  const c = COPY[lang] ?? COPY.en;

  const thumbnail =
    video.provider === "youtube"
      ? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`
      : fallbackImage;

  const embedBase =
    video.provider === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${video.id}`
      : `https://player.vimeo.com/video/${video.id}`;

  const videoLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: title,
    thumbnailUrl: thumbnail,
    embedUrl: embedBase,
  };
  if (uploadDate) videoLd.uploadDate = uploadDate;

  return (
    <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pt-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoLd) }}
      />
      <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{c.title}</h2>
      <div className="relative mt-5 aspect-video w-full overflow-hidden rounded-[12px] bg-black">
        {playing ? (
          <iframe
            src={`${embedBase}?autoplay=1`}
            title={`${title} — ${c.title}`}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={c.play}
            className="group absolute inset-0 h-full w-full cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnail}
              alt={title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <span className="absolute inset-0 bg-black/30 transition group-hover:bg-black/40" />
            <span className="absolute left-1/2 top-1/2 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--nakma-olive)] text-white shadow-[0_8px_30px_rgba(0,0,0,0.4)] transition group-hover:scale-105">
              <Play className="ml-1 h-7 w-7 fill-current" />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
