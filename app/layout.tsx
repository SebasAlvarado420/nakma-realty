import "./globals.css";
import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Providers from "@/components/providers";
import WhatsAppButton from "@/components/ui/WhatsAppButton";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import MarketingScripts from "@/components/MarketingScripts";

// Brand wordmark + editorial serif headlines (stand-in for "Tan Mon Cheri")
const brandSerif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-brand-loaded",
  display: "swap",
});

// Display headings — elegant high-contrast luxury serif (stand-in for
// "Agrandir Grand"); italics available for editorial emphasis.
const displaySerif = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-display-loaded",
  display: "swap",
});

// Body + UI labels (stand-in for "Gordita")
const bodySans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body-loaded",
  display: "swap",
});

// NOTE: replace this with the real production domain when it's live.
const SITE_URL = "https://nakmarealty.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NAKMA Realty — Luxury Real Estate in Costa Rica",
    template: "%s · NAKMA Realty",
  },
  description:
    "Discover refined homes, land, and investment properties across Costa Rica's coasts, valleys, and rainforests. NAKMA Realty — natural, refined real estate rooted in Costa Rica.",
  keywords: [
    "Costa Rica real estate",
    "luxury homes Costa Rica",
    "Guanacaste properties",
    "beachfront property Costa Rica",
    "Costa Rica investment property",
    "Tamarindo real estate",
    "Santa Teresa homes",
    "oceanfront villas Costa Rica",
    "Costa Rica luxury villas",
  ],
  authors: [{ name: "NAKMA Realty" }],
  alternates: {
    canonical: "/",
    languages: {
      en: `${SITE_URL}/`,
      es: `${SITE_URL}/es`,
      "x-default": `${SITE_URL}/`,
    },
  },
  robots: { index: true, follow: true },
  ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } }
    : {}),
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["es_CR"],
    url: SITE_URL,
    siteName: "NAKMA Realty",
    title: "NAKMA Realty — Luxury Real Estate in Costa Rica",
    description:
      "Natural, refined real estate rooted in Costa Rica. Explore curated homes, land, and investment opportunities along the coast, valley, and rainforest.",
    // La imagen la genera app/opengraph-image.tsx con una foto propia.
  },
  twitter: {
    card: "summary_large_image",
    title: "NAKMA Realty — Luxury Real Estate in Costa Rica",
    description: "Natural, refined real estate rooted in Costa Rica.",
  },
};

// Structured data — helps search engines understand this is a Costa Rica
// real-estate agency and enables richer results + the sitelinks search box.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateAgent",
      "@id": `${SITE_URL}/#agency`,
      name: "NAKMA Realty",
      alternateName: ["NAKMA", "Nakma Real Estate", "NAKMA Realty Costa Rica"],
      description:
        "Natural, refined real estate rooted in Costa Rica — curated homes, land, and investment opportunities.",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.jpg`,
      image: `${SITE_URL}/icon.jpg`,
      email: "info@nakmarealty.com",
      telephone: "+506 8606-0252",
      priceRange: "$$$",
      currenciesAccepted: "USD",
      areaServed: [
        { "@type": "Country", name: "Costa Rica" },
        { "@type": "AdministrativeArea", name: "Guanacaste" },
        { "@type": "AdministrativeArea", name: "Puntarenas" },
        { "@type": "AdministrativeArea", name: "San José" },
        { "@type": "AdministrativeArea", name: "Alajuela" },
        { "@type": "AdministrativeArea", name: "Heredia" },
        { "@type": "Place", name: "Central Pacific" },
      ],
      openingHours: "Mo-Sa 08:00-18:00",
      address: { "@type": "PostalAddress", addressCountry: "CR" },
      knowsLanguage: ["en", "es"],
      sameAs: [
        "https://www.instagram.com/nakma.realty",
        "https://www.facebook.com/share/1BMPUF416f/",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "NAKMA Realty",
      inLanguage: ["en", "es"],
      publisher: { "@id": `${SITE_URL}/#agency` },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}/listings?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${brandSerif.variable} ${displaySerif.variable} ${bodySans.variable}`}
    >
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Providers>
          <Navbar />
          <main>{children}</main>
          <Footer />
          <WhatsAppButton />
          <AnalyticsTracker />
          <MarketingScripts />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}