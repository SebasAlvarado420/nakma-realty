// Imagen Open Graph del sitio: usa una foto PROPIA (la primera propiedad
// destacada con foto) en lugar de la imagen de stock de Pexels.
import { ImageResponse } from "next/og";
import { fetchProperties } from "@/lib/properties-api";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "NAKMA Realty — Luxury Real Estate in Costa Rica";

export default async function Image() {
  let photo: string | null = null;
  try {
    const props = await fetchProperties();
    const pick =
      props.find((p) => p.featured && !p.archived && (p.gallery?.[0] || p.image)) ??
      props.find((p) => !p.archived && (p.gallery?.[0] || p.image));
    photo = pick?.gallery?.[0] || pick?.image || null;
  } catch {
    photo = null;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#132a20",
          position: "relative",
        }}
      >
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(19,42,32,0.55)",
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
          }}
        >
          <div
            style={{
              fontSize: 84,
              color: "#ffffff",
              letterSpacing: 26,
              fontWeight: 700,
            }}
          >
            NAKMA
          </div>
          <div style={{ fontSize: 26, color: "#d7b56d", letterSpacing: 10 }}>
            REALTY · COSTA RICA
          </div>
          <div
            style={{
              fontSize: 24,
              color: "rgba(255,255,255,0.9)",
              marginTop: 10,
            }}
          >
            Natural, refined real estate rooted in Costa Rica
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
