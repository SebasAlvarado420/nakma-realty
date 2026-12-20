"use client";

import FilesManager from "@/components/admin/files/FilesManager";

export default function AdminFilesPage() {
  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        <p className="text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
          Documentos de la empresa · NAKMA Panel
        </p>
        <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
          Archivos
        </h1>
        <p className="nakma-body mt-2 text-[15px] text-[#5d7268]">
          Fotos de propiedades, Exceles y documentos — organizados por carpetas,
          como en Drive.
        </p>

        <div className="mt-8">
          <FilesManager />
        </div>
      </div>
    </section>
  );
}
