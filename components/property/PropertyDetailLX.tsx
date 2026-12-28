"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  Bed,
  Bath,
  Ruler,
  Home,
  Building2,
  Bookmark,
  Share2,
  Play,
  MapPin,
  Mail,
  Phone,
  Check,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import type { Property } from "@/types/property";
import { localizedRole, type TeamMember } from "@/data/team";
import { ptField, ptHighlights, ptFeatures, ptCommunity } from "@/lib/property-i18n";
import { BLUR_DATA_URL } from "@/lib/constants";
import { useLang } from "@/lib/i18n";
import { track, trackLead } from "@/lib/track";
import PropertyCard from "@/components/property/PropertyCard";
import BrokerContactModal from "@/components/property/BrokerContactModal";
import WhatsAppIcon from "@/components/ui/WhatsAppIcon";
import LeadPanel from "@/components/property/lead/LeadPanel";
import LeadFormModal from "@/components/property/lead/LeadFormModal";
import ScheduleModal from "@/components/property/lead/ScheduleModal";
import SoldBadge from "@/components/property/SoldBadge";
import PropertyVideo from "@/components/property/PropertyVideo";
import TrustBlock from "@/components/property/TrustBlock";
import TestimonialsSection from "@/components/home/TestimonialsSection";

const PropertyMiniMap = dynamic(
  () => import("@/components/listings/PropertiesMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] w-full animate-pulse rounded-[12px] bg-[var(--nakma-bg)]" />
    ),
  }
);

const SAVED_KEY = "nakma-saved";

function digits(s?: string) {
  return (s ?? "").replace(/[^0-9]/g, "");
}

function FeatureColumn({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="nakma-display text-[16px] text-[var(--nakma-earth)]">{title}</h4>
      <ul className="mt-4 space-y-2.5">
        {items.map((f) => (
          <li
            key={f}
            className="nakma-body flex items-start gap-2 text-[13.5px] leading-snug text-[var(--nakma-dark)]/70"
          >
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--nakma-olive)]" />
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PropertyDetailLX({
  property,
  agent,
  related,
}: {
  property: Property;
  agent: TeamMember;
  related: Property[];
}) {
  const { t, lang } = useLang();
  const images = useMemo(
    () =>
      property.gallery && property.gallery.length > 0
        ? property.gallery
        : [property.image],
    [property]
  );

  // Stable single-element array so the mini-map doesn't re-initialize (and drop
  // its open popup) on every gallery auto-rotate re-render.
  const miniMapProps = useMemo(() => [property], [property]);

  // Analítica: una vista de ficha por propiedad.
  useEffect(() => {
    track({
      type: "property_view",
      prop_code: property.code,
      prop_title: property.title,
      lang,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property.id]);

  const [active, setActive] = useState(0);
  const [saved, setSaved] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  // Panel de conversión (components/property/lead/*)
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  // El panel muestra al agente solo cuando la propiedad tiene uno asignado.
  const panelAgent = property.agentId ? agent : null;

  // Touch swipe (mobile) for the main photo + the lightbox.
  const touchStartX = useRef<number | null>(null);
  const swipedRef = useRef(false);
  // Keep the active thumbnail centred in the lightbox strip.
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (lightbox) activeThumbRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [active, lightbox]);
  function onImgTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
    swipedRef.current = false;
  }
  function onImgTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || images.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 40) {
      swipedRef.current = true;
      go(dx < 0 ? 1 : -1);
    }
    touchStartX.current = null;
  }

  // Auto-rotate the main photo (pauses on hover / when the lightbox is open).
  useEffect(() => {
    if (images.length < 2 || paused || lightbox) return;
    const timer = setInterval(() => setActive((a) => (a + 1) % images.length), 4500);
    return () => clearInterval(timer);
  }, [images.length, paused, lightbox]);

  // Keyboard: ESC closes the lightbox/gallery, arrows navigate the lightbox.
  useEffect(() => {
    if (!lightbox && !galleryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLightbox(false); setGalleryOpen(false); }
      if (lightbox && e.key === "ArrowRight") setActive((a) => (a + 1) % images.length);
      if (lightbox && e.key === "ArrowLeft") setActive((a) => (a - 1 + images.length) % images.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightbox, galleryOpen, images.length]);

  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      setSaved(Array.isArray(list) && list.includes(property.id));
    } catch {
      /* ignore */
    }
  }, [property.id]);

  function toggleSave() {
    try {
      const list: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      const next = list.includes(property.id)
        ? list.filter((id) => id !== property.id)
        : [...list, property.id];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      setSaved(next.includes(property.id));
    } catch {
      /* ignore */
    }
  }

  function share() {
    const url = window.location.href;
    if (navigator.share) navigator.share({ title: property.title, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).catch(() => {});
  }

  function go(dir: 1 | -1) {
    setActive((a) => (a + dir + images.length) % images.length);
  }

  // Features are fully optional and admin-driven — only show the categories
  // that actually have entries, and centre whatever's left.
  const localTitle = ptField(property, "title", lang);
  const localLocation = ptField(property, "location", lang);
  const localDesc = ptField(property, "description", lang);
  const localHighlights = ptHighlights(property, lang);
  const localCommunity = ptCommunity(property, lang);
  const locFeatures = ptFeatures(property, lang);
  const featureGroups = [
    { key: "listing.internal", items: locFeatures?.internal ?? [] },
    { key: "listing.external", items: locFeatures?.external ?? [] },
    { key: "listing.community", items: locFeatures?.community ?? [] },
  ].filter((g) => g.items.length > 0);
  const hasDescription = Boolean(localDesc && localDesc.trim());
  const descIsLong = localDesc.length > 320;
  const mapsUrl = property.geo
    ? `https://www.google.com/maps?q=${property.geo.lat},${property.geo.lng}`
    : `https://www.google.com/maps?q=${encodeURIComponent(property.location)}`;
  const waNumber = digits(agent.whatsapp);

  return (
    <div className="bg-white">
      {/* ── Title bar ─────────────────────────────────────────── */}
      <div className="border-b border-[var(--nakma-dark)]/8 bg-white px-6 pt-28 pb-5 lg:px-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="nakma-display text-[26px] leading-tight text-[var(--nakma-dark)]/55 md:text-[32px]">
              {localTitle}{" "}
              <span className="font-semibold text-[var(--nakma-dark)]">
                | {property.priceOnRequest
                  ? t("listing.priceOnRequest")
                  : property.listingType === "both"
                  ? `${property.priceStartingFrom ? `${t("listing.startingFrom")} ` : ""}${property.price}${
                      property.rentPrice ? ` · ${property.rentPrice}` : ""
                    }`
                  : `${property.priceStartingFrom ? `${t("listing.startingFrom")} ` : ""}${
                      property.listingType === "rent" && property.rentPrice
                        ? property.rentPrice
                        : property.price
                    }`}
              </span>
            </h1>
            <p className="nakma-body mt-1 text-[14px] text-[var(--nakma-dark)]/55">
              {localLocation}
            </p>
            {/* Fase 5 — "Vendida/Alquilada en N días" (solo con fechas válidas) */}
            <SoldBadge property={property} className="mt-3" />
          </div>
          <div className="flex items-center gap-3">
            <Image
              src={agent.image}
              alt={agent.name}
              width={56}
              height={56}
              className="h-14 w-14 rounded-full object-cover object-top ring-1 ring-[var(--nakma-dark)]/10"
            />
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="nakma-body inline-flex h-[42px] items-center rounded-md bg-[var(--nakma-olive)] px-6 text-[12px] uppercase tracking-[0.18em] text-white transition hover:opacity-90"
            >
              {t("listing.contact")}
            </button>
          </div>
        </div>
      </div>

      {/* ── Gallery ───────────────────────────────────────────── */}
      <section className="px-6 pt-6 lg:px-16">
        <div className="mx-auto grid max-w-7xl gap-3 lg:grid-cols-[1fr_300px]">
          {/* Main image — auto-rotates, click to open the lightbox */}
          <div
            className="group relative aspect-[16/10] cursor-zoom-in overflow-hidden rounded-[8px] bg-[var(--nakma-sand)]/20"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onClick={() => { if (swipedRef.current) { swipedRef.current = false; return; } setLightbox(true); }}
            onTouchStart={onImgTouchStart}
            onTouchEnd={onImgTouchEnd}
          >
            <Image
              src={images[active]}
              alt={property.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 70vw"
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
              className="object-cover transition-opacity duration-300"
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(-1); }}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/70"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(1); }}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/70"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setActive(i); }}
                      aria-label={`Photo ${i + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        i === active ? "w-5 bg-white" : "w-1.5 bg-white/55"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}

            {/* Zoom / open lightbox */}
            <span className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
              <ZoomIn className="h-4 w-4" />
            </span>
            {property.status ? (
              <span className="nakma-body absolute left-4 top-4 z-10 rounded-full bg-[#7a2438] px-3 py-1 text-[9px] uppercase tracking-[0.22em] text-white backdrop-blur-sm">
                {property.status === "sold" ? t("listing.sold") : t("listing.rented")}
              </span>
            ) : property.exclusive ? (
              <span className="nakma-body absolute left-4 top-4 z-10 rounded-full bg-black/55 px-3 py-1 text-[9px] uppercase tracking-[0.22em] text-white backdrop-blur-sm">
                {t("listing.exclusive")}
              </span>
            ) : null}
          </div>

          {/* Thumbnail column */}
          <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
            {images.slice(0, 3).map((src, i) => (
              <button
                key={src + i}
                type="button"
                onClick={() =>
                  i === 2 && images.length > 3 ? setGalleryOpen(true) : setActive(i)
                }
                className={`group/thumb relative aspect-[16/10] overflow-hidden rounded-[8px] transition lg:aspect-[16/9] ${
                  active === i ? "ring-2 ring-[var(--nakma-olive)]" : "opacity-90 hover:opacity-100"
                }`}
              >
                <Image
                  src={src}
                  alt={`${property.title} photo ${i + 2}`}
                  fill
                  sizes="300px"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover"
                />
                {i === 2 && images.length > 3 && (
                  <span className="nakma-body absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-white transition group-hover/thumb:bg-black/70">
                    <span className="nakma-display text-[22px] leading-none">+{images.length - 3}</span>
                    <span className="text-[9px] uppercase tracking-[0.24em]">{t("listing.viewAllPhotos")}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Specs bar ─────────────────────────────────────────── */}
      <section className="mt-6 bg-[var(--nakma-bg)]/60 px-6 py-5 lg:px-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="nakma-body text-[14px] text-[var(--nakma-dark)]/75">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {property.bedrooms > 0 && (
                <span className="inline-flex items-center gap-2">
                  <Bed className="h-4 w-4 text-[var(--nakma-dark)]/45" /> {property.bedrooms} {t("listing.beds")}
                </span>
              )}
              {property.bathrooms > 0 && (
                <span className="inline-flex items-center gap-2">
                  <Bath className="h-4 w-4 text-[var(--nakma-dark)]/45" /> {property.bathrooms} {t("listing.baths")}
                </span>
              )}
              {property.constructionSize && (
                <span className="inline-flex items-center gap-2">
                  <Home className="h-4 w-4 text-[var(--nakma-dark)]/45" /> {property.constructionSize} {t("listing.construction")}
                </span>
              )}
              {property.landSize && (
                <span className="inline-flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-[var(--nakma-dark)]/45" /> {property.landSize} {t("listing.property")}
                </span>
              )}
              {property.hoa && (
                <span className="inline-flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--nakma-dark)]/45" /> {t("listing.hoa")}: {property.hoa.startsWith("$") ? property.hoa : `$${property.hoa}`}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/contact-us"
              className="nakma-body inline-flex h-9 items-center gap-2 rounded-md border border-[var(--nakma-dark)]/15 px-4 text-[12px] text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
            >
              <Play className="h-3.5 w-3.5" /> {t("listing.tour")}
            </Link>
            <button
              type="button"
              onClick={toggleSave}
              className="nakma-body inline-flex h-9 items-center gap-2 rounded-md border border-[var(--nakma-dark)]/15 px-4 text-[12px] text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${saved ? "fill-[var(--nakma-olive)] text-[var(--nakma-olive)]" : ""}`}
              />{" "}
              {saved ? t("listing.saved") : t("listing.save")}
            </button>
            <button
              type="button"
              onClick={share}
              className="nakma-body inline-flex h-9 items-center gap-2 rounded-md border border-[var(--nakma-dark)]/15 px-4 text-[12px] text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)]/5"
            >
              <Share2 className="h-3.5 w-3.5" /> {t("listing.share")}
            </button>
            <span className="nakma-body ml-1 text-[12px] text-[var(--nakma-dark)]/45">
              {t("listing.code")}: {property.code}
            </span>
          </div>
        </div>
      </section>

      {/* ── Body + panel de conversión sticky (lg+) ───────────── */}
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-14 lg:px-16">
      <div className="mx-auto w-full max-w-3xl px-6 lg:px-0">
        {/* Highlights */}
        {localHighlights.length > 0 && (
          <section className="pt-14">
            <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{t("listing.highlights")}</h2>
            <ul className="mt-5 space-y-3">
              {localHighlights.map((h) => (
                <li
                  key={h}
                  className="nakma-body flex items-start gap-3 text-[15px] leading-relaxed text-[var(--nakma-dark)]/75"
                >
                  <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--nakma-olive)]" />
                  {h}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Description — admin-written only, no filler text. */}
        {hasDescription && (
          <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pt-10">
            <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{t("listing.description")}</h2>
            <div
              className={`nakma-body mt-5 whitespace-pre-line text-[15px] leading-[1.85] text-[var(--nakma-dark)]/72 ${
                showFullDesc || !descIsLong ? "" : "line-clamp-[7]"
              }`}
            >
              {localDesc}
            </div>
            {descIsLong && (
              <button
                type="button"
                onClick={() => setShowFullDesc((s) => !s)}
                className="nakma-body mt-4 text-[13px] uppercase tracking-[0.18em] text-[var(--nakma-olive)] underline-offset-4 hover:underline"
              >
                {showFullDesc ? t("listing.showLess") : t("listing.showMore")}
              </button>
            )}
          </section>
        )}

        {/* Features — only the categories that have entries, centred. */}
        {featureGroups.length > 0 && (
          <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pt-10">
            <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{t("listing.features")}</h2>
            <div className="mt-7 flex flex-wrap justify-start gap-x-16 gap-y-9 text-left">
              {featureGroups.map((g) => (
                <div key={g.key} className="w-full sm:w-[230px]">
                  <FeatureColumn title={t(g.key)} items={g.items} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Fase 5 — Video de la propiedad (carga diferida + JSON-LD VideoObject) */}
        {property.videoUrl && (
          <PropertyVideo
            videoUrl={property.videoUrl}
            title={localTitle}
            fallbackImage={property.image}
            uploadDate={property.listedAt}
          />
        )}

        {/* Fase 5 — Compra segura en Costa Rica */}
        <div className="mt-14">
          <TrustBlock
            propCode={property.code}
            propTitle={property.title}
            propSlug={property.slug}
          />
        </div>

        {/* Community */}
        {localCommunity && (
          <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pt-10">
            <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">
              {t("listing.community")}:{" "}
              <span className="text-[var(--nakma-earth)]">{localCommunity.name}</span>
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-[200px_1fr] sm:items-start">
              {localCommunity.image && (
                <div className="relative aspect-[4/3] overflow-hidden rounded-[10px]">
                  <Image
                    src={localCommunity.image}
                    alt={localCommunity.name}
                    fill
                    sizes="200px"
                    placeholder="blur"
                    blurDataURL={BLUR_DATA_URL}
                    className="object-cover"
                  />
                </div>
              )}
              <p className="nakma-body text-[14.5px] leading-[1.85] text-[var(--nakma-dark)]/72">
                {localCommunity.description}
              </p>
            </div>
          </section>
        )}

        {/* Map */}
        <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pt-10">
          <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{t("listing.location")}</h2>
          <p className="nakma-body mt-3 text-[14px] text-[var(--nakma-dark)]/60">
            {property.geo?.address ?? property.location}
          </p>
          {property.geo ? (
            <div className="mt-5">
              <PropertyMiniMap properties={miniMapProps} heightClass="h-[340px]" />
            </div>
          ) : (
            <div className="mt-5 flex h-[200px] items-center justify-center rounded-[12px] border border-[var(--nakma-dark)]/10 bg-[var(--nakma-bg)]">
              <p className="nakma-body text-[13px] text-[var(--nakma-dark)]/45">
                {t("listing.noCoords")}
              </p>
            </div>
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="nakma-body mt-4 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.2em] text-[var(--nakma-olive)] transition hover:text-[var(--nakma-dark)]"
          >
            <MapPin className="h-4 w-4" /> {t("listing.openMaps")}
          </a>
        </section>

        {/* Agent */}
        <section className="mt-14 border-t border-[var(--nakma-dark)]/8 pb-4 pt-10">
          <h2 className="nakma-display text-[24px] text-[var(--nakma-dark)]">{t("listing.agent")}</h2>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="relative h-44 w-36 shrink-0 overflow-hidden rounded-[14px] sm:h-48 sm:w-40">
              <Image
                src={agent.image}
                alt={agent.name}
                fill
                sizes="160px"
                className="object-cover object-top"
              />
            </div>
            <div>
              <h3 className="nakma-display text-[22px] text-[var(--nakma-dark)]">{agent.name}</h3>
              <p className="nakma-body mt-0.5 text-[12px] uppercase tracking-[0.2em] text-[var(--nakma-olive)]">
                {localizedRole(agent, lang)}
              </p>
              <div className="mt-4 flex flex-col gap-2.5">
                {agent.email && (
                  <a
                    href={`mailto:${agent.email}`}
                    className="nakma-body inline-flex items-center gap-2.5 text-[14px] text-[var(--nakma-dark)]/75 transition hover:text-[var(--nakma-olive)]"
                  >
                    <Mail className="h-4 w-4 text-[var(--nakma-dark)]/40" /> {agent.email}
                  </a>
                )}
                {agent.phone && (
                  <a
                    href={`tel:${digits(agent.phone)}`}
                    className="nakma-body inline-flex items-center gap-2.5 text-[14px] text-[var(--nakma-dark)]/75 transition hover:text-[var(--nakma-olive)]"
                  >
                    <Phone className="h-4 w-4 text-[var(--nakma-dark)]/40" /> {agent.phone}
                  </a>
                )}
                {agent.whatsapp && (
                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      trackLead({
                        prop_code: property.code,
                        prop_title: property.title,
                        prop_slug: property.slug,
                        lang,
                        origin: "ficha-agente",
                      })
                    }
                    className="nakma-body inline-flex items-center gap-2.5 text-[14px] text-[var(--nakma-dark)]/75 transition hover:text-[var(--nakma-olive)]"
                  >
                    <WhatsAppIcon className="h-4 w-4 text-[var(--nakma-dark)]/40" /> {agent.whatsapp}
                  </a>
                )}
                {agent.office && (
                  <p className="nakma-body inline-flex items-center gap-2.5 text-[14px] text-[var(--nakma-dark)]/55">
                    <MapPin className="h-4 w-4 text-[var(--nakma-dark)]/40" /> {agent.office}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="nakma-body mt-6 inline-flex h-[44px] items-center rounded-md bg-[var(--nakma-olive)] px-7 text-[12px] uppercase tracking-[0.18em] text-white transition hover:opacity-90"
              >
                {t("listing.contact")} {agent.name.split(" ")[0]}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Tarjeta lateral fija: consulta / WhatsApp / agendar */}
      <aside className="hidden lg:sticky lg:top-24 lg:block lg:pt-14">
        <LeadPanel
          variant="sidebar"
          property={property}
          agent={panelAgent}
          onInquiry={() => setInquiryOpen(true)}
          onSchedule={() => setScheduleOpen(true)}
        />
      </aside>
      </div>

      {/* ── Related properties ────────────────────────────────── */}
      {related.length > 0 && (
        <section className="mt-16 bg-[var(--nakma-bg)] px-6 py-16 lg:px-16">
          <div className="mx-auto max-w-7xl">
            <h2 className="nakma-display text-[28px] text-[var(--nakma-dark)] md:text-[34px]">
              {t("listing.related")}
            </h2>
            <div className="mt-9 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Fase 5 — Testimonios (se auto-oculta si no hay reseñas en la tabla) */}
      <TestimonialsSection />

      {/* Legal note */}
      <div className="px-6 py-8 lg:px-16">
        <p className="nakma-body mx-auto max-w-7xl text-[11px] leading-relaxed text-[var(--nakma-dark)]/35">
          {t("listing.legal")}
        </p>
      </div>

      {/* Espacio para que la barra inferior fija (móvil) no tape contenido */}
      <div aria-hidden className="h-24 lg:hidden" />

      {/* Barra inferior fija de conversión (solo móvil/tablet) */}
      <LeadPanel
        variant="bottombar"
        property={property}
        agent={panelAgent}
        onInquiry={() => setInquiryOpen(true)}
        onSchedule={() => setScheduleOpen(true)}
      />

      {/* ── Fullscreen lightbox ───────────────────────────────── */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/92 p-4"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setLightbox(false); }}
            aria-label="Close"
            className="absolute right-4 top-4 z-[100002] flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/75 text-white shadow-[0_4px_20px_rgba(0,0,0,0.5)] backdrop-blur-sm transition hover:bg-black/95 sm:right-6 sm:top-6"
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); go(-1); }}
                aria-label="Previous photo"
                className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 md:left-8"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); go(1); }}
                aria-label="Next photo"
                className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 md:right-8"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className={`relative mx-auto w-full max-w-6xl ${images.length > 1 ? "h-[68vh]" : "h-[80vh]"}`}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onImgTouchStart}
            onTouchEnd={onImgTouchEnd}
          >
            {/* Render the active image plus its neighbours (hidden) so the
                prev/next photos are already fetched — arrows feel instant. */}
            {[...new Set([
              active,
              (active - 1 + images.length) % images.length,
              (active + 1) % images.length,
            ])].map((idx) => (
              <Image
                key={idx}
                src={images[idx]}
                alt={property.title}
                fill
                sizes="100vw"
                priority={idx === active}
                className={`object-contain transition-opacity duration-200 ${
                  idx === active ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              />
            ))}
          </div>

          {/* Thumbnail strip — jump straight to any photo */}
          {images.length > 1 && (
            <div
              className="absolute inset-x-0 bottom-0 z-[100002]"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="mb-2 text-center text-[11px] tracking-[0.2em] text-white/55">
                {active + 1} / {images.length}
              </p>
              <div className="flex gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center">
                {images.map((src, i) => (
                  <button
                    key={src + i}
                    ref={i === active ? activeThumbRef : undefined}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setActive(i); }}
                    aria-label={`Photo ${i + 1}`}
                    className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-md ring-2 transition sm:h-14 sm:w-20 ${
                      i === active
                        ? "opacity-100 ring-white"
                        : "opacity-50 ring-transparent hover:opacity-90"
                    }`}
                  >
                    <Image src={src} alt="" fill sizes="80px" className="object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── All-photos gallery panel (opens from "+N") ─────────── */}
      {galleryOpen && (
        <div className="fixed inset-0 z-[100001] flex flex-col bg-[var(--nakma-bg)]">
          <div className="flex items-center justify-between border-b border-[var(--nakma-dark)]/10 px-6 py-5 lg:px-12">
            <div>
              <p className="nakma-body text-[10px] uppercase tracking-[0.4em] text-[var(--nakma-olive)]">
                {t("listing.gallery")}
              </p>
              <h3 className="nakma-display mt-1 text-[19px] text-[var(--nakma-dark)] md:text-[22px]">
                {property.title}{" "}
                <span className="text-[var(--nakma-dark)]/40">
                  · {images.length} {t("listing.photos")}
                </span>
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setGalleryOpen(false)}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--nakma-dark)]/15 text-2xl leading-none text-[var(--nakma-dark)] transition hover:bg-[var(--nakma-dark)] hover:text-white"
            >
              ×
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-6 lg:px-12">
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => { setActive(i); setGalleryOpen(false); setLightbox(true); }}
                  className="group relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[var(--nakma-sand)]/20"
                >
                  <Image
                    src={src}
                    alt={`${property.title} — ${i + 1}`}
                    fill
                    sizes="(max-width: 640px) 50vw, 300px"
                    placeholder="blur"
                    blurDataURL={BLUR_DATA_URL}
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="nakma-body absolute left-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white backdrop-blur-sm">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Broker contact pop-up ─────────────────────────────── */}
      {contactOpen && (
        <BrokerContactModal
          agent={agent}
          property={property}
          onClose={() => setContactOpen(false)}
        />
      )}

      {/* ── Lead: formulario de consulta (2 pasos) ────────────── */}
      {inquiryOpen && (
        <LeadFormModal property={property} onClose={() => setInquiryOpen(false)} />
      )}

      {/* ── Lead: agendar visita (fallback sin BOOKING_URL) ───── */}
      {scheduleOpen && (
        <ScheduleModal property={property} onClose={() => setScheduleOpen(false)} />
      )}
    </div>
  );
}
