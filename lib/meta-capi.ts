// Meta Conversions API (solo servidor). Deduplica con el Pixel usando el
// mismo event_id. Sin META_PIXEL_ID + META_CAPI_TOKEN es un no-op silencioso.
import { createHash } from "crypto";

const PIXEL_ID = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID;
const TOKEN = process.env.META_CAPI_TOKEN;
const TEST_CODE = process.env.META_TEST_EVENT_CODE;

function sha256(v: string): string {
  return createHash("sha256").update(v.trim().toLowerCase()).digest("hex");
}

export type MetaServerEvent = {
  eventName: "Lead" | "Contact" | "Schedule" | "CompleteRegistration" | string;
  eventId: string;
  eventSourceUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  customData?: Record<string, unknown>;
};

export async function sendMetaServerEvent(e: MetaServerEvent): Promise<boolean> {
  if (!PIXEL_ID || !TOKEN) return false;
  try {
    const user_data: Record<string, unknown> = {};
    if (e.email) user_data.em = [sha256(e.email)];
    if (e.phone) user_data.ph = [sha256(e.phone.replace(/[^0-9]/g, ""))];
    if (e.fbp) user_data.fbp = e.fbp;
    if (e.fbc) user_data.fbc = e.fbc;
    if (e.clientIp) user_data.client_ip_address = e.clientIp;
    if (e.userAgent) user_data.client_user_agent = e.userAgent;

    const body: Record<string, unknown> = {
      data: [
        {
          event_name: e.eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: e.eventId,
          action_source: "website",
          event_source_url: e.eventSourceUrl ?? undefined,
          user_data,
          custom_data: e.customData ?? undefined,
        },
      ],
    };
    if (TEST_CODE) body.test_event_code = TEST_CODE;

    const r = await fetch(
      `https://graph.facebook.com/v21.0/${PIXEL_ID}/events?access_token=${TOKEN}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    return r.ok;
  } catch {
    return false;
  }
}
