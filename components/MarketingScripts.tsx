"use client";

// Carga GTM / GA4 / Meta Pixel con Google Consent Mode v2 (default: denegado).
// Sin IDs configurados no carga nada. Nunca carga dentro de /admin.
import Script from "next/script";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { applyConsentToVendors, getConsent } from "@/lib/consent";
import ConsentBanner from "@/components/ConsentBanner";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID;
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

export default function MarketingScripts() {
  const pathname = usePathname();
  const inAdmin = pathname?.startsWith("/admin") ?? false;

  // Aplica la elección guardada en cuanto hay DOM (evita desajustes de
  // hidratación: el HTML inicial siempre arranca en modo denegado).
  useEffect(() => {
    if (inAdmin) return;
    const stored = getConsent();
    if (stored) applyConsentToVendors(stored.choice);
  }, [inAdmin]);

  if (inAdmin) return null;

  // Consent Mode v2: defaults ANTES de que cargue cualquier tag.
  const consentInit = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = window.gtag || gtag;
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  wait_for_update: 500
});
try {
  var nkc = JSON.parse(localStorage.getItem('nakma_consent') || 'null');
  if (nkc && nkc.choice === 'granted') {
    gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  }
} catch (e) {}
gtag('js', new Date());
`;

  return (
    <>
      <Script id="nakma-consent-init" strategy="afterInteractive">
        {consentInit}
      </Script>

      {GTM_ID && (
        <Script id="nakma-gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>
      )}

      {/* GA4 directo solo si NO hay GTM (en GTM se configura adentro). */}
      {!GTM_ID && GA4_ID && (
        <>
          <Script
            id="nakma-ga4-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`}
          />
          <Script id="nakma-ga4" strategy="afterInteractive">
            {`gtag('config', '${GA4_ID}');`}
          </Script>
        </>
      )}

      {PIXEL_ID && (
        <Script id="nakma-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('consent', 'revoke');
try {
  var nkc2 = JSON.parse(localStorage.getItem('nakma_consent') || 'null');
  if (nkc2 && nkc2.choice === 'granted') { fbq('consent', 'grant'); }
} catch (e) {}
fbq('init', '${PIXEL_ID}');
fbq('track', 'PageView');`}
        </Script>
      )}

      <ConsentBanner />
    </>
  );
}
