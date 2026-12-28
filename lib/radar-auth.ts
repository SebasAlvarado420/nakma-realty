// Autenticación de los endpoints /api/radar/*.
// Acepta la llave principal (RADAR_API_KEY) o la secundaria (RADAR_API_KEY_2)
// para permitir rotación sin cortar el servicio al rastreador.
import type { NextRequest } from "next/server";

export function radarKeyOk(req: NextRequest): boolean {
  const sent = req.headers.get("x-api-key");
  if (!sent) return false;
  const keys = [process.env.RADAR_API_KEY, process.env.RADAR_API_KEY_2].filter(
    (k): k is string => typeof k === "string" && k.length > 0
  );
  return keys.includes(sent);
}
