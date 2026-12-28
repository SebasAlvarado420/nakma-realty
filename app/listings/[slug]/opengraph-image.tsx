// Imagen Open Graph dinámica por ficha: foto real de la propiedad + título,
// precio, zona y marca NAKMA. Reemplaza la foto de stock al compartir.
import { ImageResponse } from "next/og";
import { fetchPropertyBySlug } from "@/lib/properties-api";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "NAKMA Realty — Costa Rica";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = await fetchPropertyBySlug(slug).catch(() => null);

  const photo = p?.gallery?.[0] || p?.image || null;
  const title = p?.title ?? "NAKMA Realty";
  const price = p?.priceOnRequest
    ? "Price Upon Request"
    : p?.listingType === "rent" && p?.rentPrice
      ? `${p.rentPrice} / month`
      : (p?.price ?? "");
  const place = [p?.location, p?.province].filter(Boolean).join(", ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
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
            background:
              "linear-gradient(to top, rgba(19,42,32,0.94) 0%, rgba(19,42,32,0.45) 45%, rgba(19,42,32,0.15) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 48,
            left: 56,
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div
            style={{
              fontSize: 34,
              color: "#ffffff",
              letterSpacing: 10,
              fontWeight: 700,
            }}
          >
            NAKMA
          </div>
          <div style={{ fontSize: 18, color: "#d7b56d", letterSpacing: 6 }}>
            REALTY · COSTA RICA
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "0 56px 52px",
          }}
        >
          <div
            style={{
              fontSize: 54,
              color: "#ffffff",
              fontWeight: 700,
              lineHeight: 1.1,
              maxWidth: 1000,
              textWrap: "balance",
            }}
          >
            {title.length > 70 ? `${title.slice(0, 67)}…` : title}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              marginTop: 20,
            }}
          >
            {price ? (
              <div style={{ fontSize: 40, color: "#d7b56d", fontWeight: 700 }}>
                {price}
              </div>
            ) : null}
            {place ? (
              <div style={{ fontSize: 26, color: "rgba(255,255,255,0.85)" }}>
                {place}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
