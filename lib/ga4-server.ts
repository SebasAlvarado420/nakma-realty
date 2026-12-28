// GA4 Measurement Protocol (solo servidor). Mismo event_id que el cliente
// para poder auditar duplicados. Sin GA4 ID + API secret es un no-op.

const MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA4_ID;
const API_SECRET = process.env.GA4_API_SECRET;

export async function sendGa4ServerEvent(e: {
  clientId?: string | null; // visitor_id propio sirve como client_id estable
  name: string;
  params?: Record<string, unknown>;
}): Promise<boolean> {
  if (!MEASUREMENT_ID || !API_SECRET) return false;
  try {
    const r = await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: e.clientId || `srv.${Date.now()}`,
          events: [{ name: e.name, params: { ...e.params } }],
        }),
      }
    );
    return r.ok;
  } catch {
    return false;
  }
}
