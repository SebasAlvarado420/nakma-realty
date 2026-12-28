// Página de resultado de confirmación/baja de alertas.
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Property alerts",
  robots: { index: false, follow: false },
};

const COPY: Record<string, { en: [string, string]; es: [string, string] }> = {
  confirmed: {
    en: ["Your alert is active ✓", "You'll receive new properties that match your search. You can unsubscribe in any email."],
    es: ["Su alerta está activa ✓", "Recibirá propiedades nuevas que calcen con su búsqueda. Puede darse de baja en cualquier correo."],
  },
  unsubscribed: {
    en: ["You've been unsubscribed", "You won't receive more property alerts. You can create a new one anytime."],
    es: ["Baja realizada", "No recibirá más alertas de propiedades. Puede crear una nueva cuando quiera."],
  },
  invalid: {
    en: ["Link not valid", "This link has already been used or has expired."],
    es: ["Enlace no válido", "Este enlace ya fue usado o expiró."],
  },
};

export default async function AlertStatusPage({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  const { status } = await params;
  const c = COPY[status] ?? COPY.invalid;

  return (
    <section className="flex min-h-[70vh] items-center justify-center bg-[#f7f2e8] px-6 pt-24">
      <div className="max-w-md rounded-3xl border border-[#e6ddc9] bg-white p-10 text-center">
        <p className="nakma-body text-[11px] uppercase tracking-[0.28em] text-[#8b6d3b]">
          NAKMA Realty
        </p>
        <h1 className="nakma-display mt-3 text-3xl font-semibold text-[#163126]">
          {c.en[0]}
        </h1>
        <p className="nakma-body mt-2 text-[14px] text-[#163126]/70">{c.en[1]}</p>
        <div className="my-5 h-px bg-[#e6ddc9]" />
        <h2 className="nakma-display text-xl font-semibold text-[#163126]">{c.es[0]}</h2>
        <p className="nakma-body mt-2 text-[14px] text-[#163126]/70">{c.es[1]}</p>
        <Link
          href="/listings"
          className="nakma-body mt-8 inline-flex items-center rounded-full bg-[#163126] px-6 py-3 text-[12px] uppercase tracking-[0.22em] text-white transition hover:opacity-90"
        >
          Listings
        </Link>
      </div>
    </section>
  );
}
