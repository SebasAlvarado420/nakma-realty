# NAKMA Realty — Manual de operación (máquina de leads)

Guía para el equipo: cómo configurar, operar y probar el sistema de captura
de leads, medición y alertas del sitio.

## 1. Puesta en marcha (una sola vez)

### 1.1 Migraciones de base de datos (OBLIGATORIO antes de nada)
En Supabase → SQL Editor, correr **en orden** el contenido de:

1. `supabase/migrations/20261227000001_leads_v2.sql` — extiende `leads`, crea `lead_events`
2. `supabase/migrations/20261227000002_property_alerts.sql` — alertas + doble opt-in
3. `supabase/migrations/20261227000003_calculator_sell.sql` — calculadora + bucket `seller-uploads`
4. `supabase/migrations/20261227000004_testimonials_trust.sql` — testimonios + fechas de venta

Sin la 1 y la 2, los formularios nuevos del sitio devuelven error al enviar.

### 1.2 Variables de entorno en Vercel
Vercel → Project → Settings → Environment Variables (ver `.env.example` para
la lista completa con descripciones). Mínimo para que TODO funcione:

| Variable | De dónde sale |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API keys (service_role). Solo servidor. |
| `RESEND_API_KEY` | resend.com → API Keys (ya hay cuenta con dominio verificado) |
| `LEADS_FROM_EMAIL` | `NAKMA Realty <notificaciones@nakmarealty.com>` |
| `LEADS_NOTIFY_EMAILS` | `info@nakmarealty.com` (varios separados por coma) |
| `CRON_SECRET` | cualquier string largo aleatorio (protege el cron de alertas) |
| `NEXT_PUBLIC_GTM_ID` | tagmanager.google.com → crear contenedor web |
| `NEXT_PUBLIC_GA4_ID` + `GA4_API_SECRET` | analytics.google.com → flujo de datos web → ID de medición y API secret |
| `NEXT_PUBLIC_META_PIXEL_ID` + `META_PIXEL_ID` + `META_CAPI_TOKEN` | business.facebook.com → Events Manager → pixel + token de Conversions API |
| `NEXT_PUBLIC_GSC_VERIFICATION` | Search Console → verificación por meta tag (solo el contenido) |
| `NEXT_PUBLIC_BOOKING_URL` | (opcional) link de Calendly/Cal.com para "Agendar visita" |
| `LEADS_WEBHOOK_URL` | (opcional) webhook de N8N; vacío = se omite |

Después de ponerlas: **Redeploy** (las `NEXT_PUBLIC_*` requieren rebuild).

Sin IDs de Google/Meta el sitio funciona igual (los tags simplemente no cargan).
Sin `RESEND_API_KEY` los leads se guardan y el push del panel sigue llegando,
pero no salen correos del sitio (ni autorespuesta ni confirmación de alertas).

## 2. Operación diaria

- **Ver leads**: Panel → Leads (`/admin/leads`). Cada lead muestra tipo,
  contacto, mensaje, presupuesto, fuente/UTM y visita preferida. Botón
  "Abrir WhatsApp" por lead y "Exportar CSV" arriba. Regla: ningún lead en
  "Nuevo" más de 1 hora en horario hábil.
- **Testimonios**: Panel → Testimonios. Solo clientes reales; aparecen en el
  home y en las fichas, y se marcan para Google.
- **Badge "Vendida en N días"**: al marcar una propiedad como Sold/Rented en
  el formulario aparecen dos fechas (publicación y venta); con ambas, la
  ficha muestra el badge.
- **Alertas**: se crean solas desde el sitio (doble opt-in). El cron corre a
  las 13:00 UTC (7:00 am CR) y manda hasta 5 propiedades nuevas por
  suscriptor. Cada alerta crea también un lead tipo "Alerta" para llamarle.

## 3. Cómo probar la medición

1. **GTM**: tagmanager → Preview → navegar el sitio → verificar que llegan
   `view_listing`, `click_whatsapp`, `lead_submit`, `view_zone`,
   `search_listings`, `alert_subscribe`, `schedule_request`, `calculator_result`.
2. **GA4**: Admin → DebugView con el Preview de GTM activo.
3. **Meta**: Events Manager → Test events; poné `META_TEST_EVENT_CODE` en
   Vercel (solo preview) y enviá un formulario: deben verse el evento del
   Pixel y el de la API con el MISMO event_id, deduplicados (un solo Lead).
4. **Consentimiento**: en incógnito, sin aceptar el banner los tags corren en
   modo denegado (Consent Mode v2); al aceptar, se activan.

## 4. Cómo probar los leads de punta a punta

1. Abrir una ficha → "Enviar consulta" → llenar y enviar.
2. Verificar: aparece en `/admin/leads` + push al celular + correo a
   `LEADS_NOTIFY_EMAILS` + autorespuesta al correo del cliente en su idioma.
3. Alerta: crear una en `/listings` → llega correo "Confirme su alerta" →
   confirmar → status pasa a `active` (tabla `property_alerts`).

## 5. Correr el cron a mano

```
curl -H "Authorization: Bearer <CRON_SECRET>" https://nakmarealty.com/api/cron/alerts
```
Respuesta: `{ ok, active_alerts, emails_sent, results }`.

## 6. Valuaciones de vendedores (integración externa)

Los leads de `/sell` (`lead_type=seller`) llevan todos los datos de la
propiedad en `payload` y se reenvían al `LEADS_WEBHOOK_URL`. Cuando el motor
externo genere el informe, lo devuelve así:

```
POST https://nakmarealty.com/api/leads/<lead_id>/valuation
Authorization: Bearer <CRON_SECRET>
{ "estimated_value": 350000, "range_low": 320000, "range_high": 380000,
  "report_url": "https://...", "summary": "..." }
```
Queda guardado en `payload.valuation` del lead + historial en `lead_events`.

## 7. Pruebas unitarias

```
npm test
```
Cubren: schema zod de leads/alertas (consentimiento obligatorio, enums,
honeypot) y el matching de alertas (zona/tipo/precio/habitaciones).

## 8. SEO

- hreflang EN/ES en home, listings, fichas, zonas y páginas zona×tipo; las
  versiones en español viven bajo `/es/...`.
- Páginas programáticas `/costa-rica/<zona>/<tipo>` (y `/es/...`): se indexan
  solo si tienen inventario; el sitemap (`/sitemap.xml`) se regenera cada hora.
- Open Graph: imagen propia generada por propiedad (foto + precio + marca).
- Google Search Console: verificar con `NEXT_PUBLIC_GSC_VERIFICATION` y
  enviar `https://nakmarealty.com/sitemap.xml`.

## 9. Qué falta de parte del equipo (checklist)

- [ ] Correr las 4 migraciones SQL (§1.1)
- [ ] `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET` en Vercel
- [ ] Crear GTM + GA4 + Pixel/CAPI y poner los IDs (§1.2)
- [ ] Verificar dominio en Search Console y enviar el sitemap
- [ ] (Opcional) URL de Calendly/Cal.com y webhook de N8N
- [ ] Revisión del texto de `/privacy` por el abogado (está marcado como borrador)
