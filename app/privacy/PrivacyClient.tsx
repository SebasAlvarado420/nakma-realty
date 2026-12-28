"use client";

// Aviso de privacidad (Ley 8968 de Costa Rica).
// ⚠️ BORRADOR PARA REVISIÓN DE ABOGADO — el texto legal definitivo debe
// aprobarlo el asesor legal de NAKMA antes de considerarse final.
import { useLang } from "@/lib/i18n";

type Section = { h: string; body: string[] };

const ES: { title: string; updated: string; sections: Section[] } = {
  title: "Política de Privacidad",
  updated: "Última actualización: 27 de diciembre de 2026 · Versión 2026-12-27.v1",
  sections: [
    {
      h: "1. Responsable del tratamiento",
      body: [
        "NAKMA Realty (\"NAKMA\", \"nosotros\") es responsable del tratamiento de los datos personales recogidos a través de nakmarealty.com, conforme a la Ley de Protección de la Persona frente al Tratamiento de sus Datos Personales (Ley N.º 8968) de Costa Rica y su reglamento.",
        "Contacto: info@nakmarealty.com · WhatsApp +506 8606-0252.",
      ],
    },
    {
      h: "2. Datos que recogemos",
      body: [
        "Datos que usted nos da en formularios: nombre, correo electrónico, teléfono/WhatsApp, mensaje, preferencias de búsqueda (zona, tipo de propiedad, presupuesto, plazo) y, si vende una propiedad, los datos de esa propiedad.",
        "Datos técnicos de uso del sitio: páginas visitadas, propiedad consultada, país aproximado, tipo de dispositivo, idioma, página de origen (referrer) y parámetros de campaña (UTM). La dirección IP se usa para seguridad y limitación de abuso y se guarda únicamente en forma irreversiblemente resumida (hash).",
        "Cookies de medición (Google Analytics 4, Meta Pixel): solo se activan si usted las acepta en el aviso de cookies. Sin su aceptación funcionan en modo de consentimiento denegado.",
      ],
    },
    {
      h: "3. Para qué usamos sus datos",
      body: [
        "Responder sus consultas y darle seguimiento comercial sobre propiedades.",
        "Enviarle confirmaciones y, si usted lo pide, alertas de propiedades nuevas (puede darse de baja en cada correo).",
        "Medir y mejorar el sitio y nuestras campañas publicitarias.",
        "Cumplir obligaciones legales.",
      ],
    },
    {
      h: "4. Base del tratamiento",
      body: [
        "Tratamos sus datos únicamente con su consentimiento informado, expreso y previo, que usted otorga al marcar la casilla de consentimiento de cada formulario (nunca viene premarcada) o al aceptar las cookies de medición. Guardamos la fecha y la versión del texto que usted aceptó.",
      ],
    },
    {
      h: "5. Con quién compartimos datos",
      body: [
        "Proveedores que nos prestan servicios y actúan por encargo nuestro: Supabase (base de datos), Vercel (alojamiento), Resend (correos), Google (analítica y publicidad) y Meta (analítica y publicidad). Cuando enviamos datos a Google o Meta con fines de medición publicitaria, los identificadores personales se envían en forma resumida (hash SHA-256).",
        "No vendemos sus datos personales a terceros.",
      ],
    },
    {
      h: "6. Conservación",
      body: [
        "Conservamos los datos de contacto y consultas mientras exista una relación comercial activa o potencial, y los eliminamos o anonimizamos cuando dejan de ser necesarios o cuando usted lo solicita.",
      ],
    },
    {
      h: "7. Sus derechos",
      body: [
        "Usted puede en cualquier momento acceder a sus datos, rectificarlos, actualizarlos o pedir su supresión, así como revocar su consentimiento, escribiendo a info@nakmarealty.com. Atenderemos su solicitud dentro de los plazos de la Ley 8968. También puede presentar reclamos ante la PRODHAB (Agencia de Protección de Datos de los Habitantes).",
      ],
    },
    {
      h: "8. Cambios a esta política",
      body: [
        "Publicaremos aquí cualquier cambio, con su fecha y versión. Los formularios siempre guardan la versión del texto que usted aceptó.",
      ],
    },
  ],
};

const EN: { title: string; updated: string; sections: Section[] } = {
  title: "Privacy Policy",
  updated: "Last updated: December 27, 2026 · Version 2026-12-27.v1",
  sections: [
    {
      h: "1. Data controller",
      body: [
        "NAKMA Realty (\"NAKMA\", \"we\") is the controller of personal data collected through nakmarealty.com, under Costa Rica's Law No. 8968 on the Protection of Individuals regarding the Processing of their Personal Data.",
        "Contact: info@nakmarealty.com · WhatsApp +506 8606-0252.",
      ],
    },
    {
      h: "2. Data we collect",
      body: [
        "Data you provide in forms: name, email, phone/WhatsApp, message, search preferences (zone, property type, budget, timeline) and, if you are selling, your property's details.",
        "Technical usage data: pages visited, property viewed, approximate country, device type, language, referrer and campaign (UTM) parameters. Your IP address is used for security and abuse prevention and is stored only as an irreversible hash.",
        "Measurement cookies (Google Analytics 4, Meta Pixel): they are only activated if you accept them in the cookie notice. Without your acceptance they run in consent-denied mode.",
      ],
    },
    {
      h: "3. How we use your data",
      body: [
        "To answer your inquiries and follow up about properties.",
        "To send confirmations and, if you request it, new-property alerts (you can unsubscribe in every email).",
        "To measure and improve the site and our advertising campaigns.",
        "To comply with legal obligations.",
      ],
    },
    {
      h: "4. Legal basis",
      body: [
        "We process your data only with your prior, express, informed consent, which you give by ticking the consent box on each form (never pre-ticked) or by accepting measurement cookies. We store the date and the version of the text you accepted.",
      ],
    },
    {
      h: "5. Who we share data with",
      body: [
        "Service providers acting on our behalf: Supabase (database), Vercel (hosting), Resend (email), Google (analytics & ads) and Meta (analytics & ads). When data is sent to Google or Meta for ad measurement, personal identifiers are hashed (SHA-256).",
        "We do not sell your personal data.",
      ],
    },
    {
      h: "6. Retention",
      body: [
        "We keep contact and inquiry data while there is an active or potential business relationship, and delete or anonymize it when it is no longer needed or when you ask us to.",
      ],
    },
    {
      h: "7. Your rights",
      body: [
        "You may at any time access, rectify, update or delete your data, and withdraw your consent, by writing to info@nakmarealty.com. We will respond within the terms of Law 8968. You may also file complaints with PRODHAB (Costa Rica's data protection agency).",
      ],
    },
    {
      h: "8. Changes to this policy",
      body: [
        "Any changes will be published here with their date and version. Our forms always store the version of the text you accepted.",
      ],
    },
  ],
};

export default function PrivacyClient() {
  const { lang } = useLang();
  const c = lang === "es" ? ES : EN;

  return (
    <section className="bg-[var(--nakma-cream,#f7f2e8)] px-6 pb-24 pt-32 md:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[var(--nakma-olive,#8b6d3b)]">
          NAKMA Realty
        </p>
        <h1 className="nakma-display mt-2 text-4xl font-semibold text-[var(--nakma-dark,#163126)]">
          {c.title}
        </h1>
        <p className="nakma-body mt-2 text-[13px] text-[var(--nakma-dark,#163126)]/55">
          {c.updated}
        </p>

        <div className="mt-10 space-y-8">
          {c.sections.map((s) => (
            <div key={s.h}>
              <h2 className="nakma-display text-[20px] font-semibold text-[var(--nakma-dark,#163126)]">
                {s.h}
              </h2>
              {s.body.map((p, i) => (
                <p
                  key={i}
                  className="nakma-body mt-2 text-[14.5px] leading-relaxed text-[var(--nakma-dark,#163126)]/75"
                >
                  {p}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
