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

## 9. Panel de operación (Prompt 3)

### 9.1 Captación: aprobar o descartar candidatas del radar
Un sistema externo ("radar de vendedores") deja propiedades candidatas en el
panel. En **Panel → Captación**:
- Las candidatas llegan a la columna **Nuevas** con dos puntajes 0–100:
  **Motivación** (señales de que el dueño quiere vender: rebajas, días en
  mercado) y **Afinidad NAKMA** (si calza con la marca) con sus razones.
- **Aprobar** crea automáticamente un lead tipo *Vendedor* (fuente radar) en
  Leads y avisa al webhook. **Descartar** pide el motivo — el radar usa esas
  decisiones para calibrarse.
- Después: *Registrar contacto* → *Agendar cita* → *Exclusiva firmada*
  (opcionalmente crea el borrador del listing en Propiedades).
- "Mensaje sugerido" genera el primer contacto EN/ES desde la plantilla
  editable en Configuración.

### 9.2 Analítica
**Panel → Analítica** tiene pestañas: **Sitio** (la analítica propia de
siempre), **Canales** (leads y calificados por fuente/campaña, gasto manual
por canal y costo por lead calificado + embudo completo), **GA4** y
**Meta Ads** (requieren credenciales, §9.4).

### 9.3 Alertas y Mercado
- **Alertas**: suscriptores, criterios, envíos; "Convertir en lead"; botón
  para ejecutar el envío a mano (pide el CRON_SECRET).
- **Mercado**: estadística por zona×tipo de `market_stats` (la llena el
  radar); "Exportar informe" abre la vista imprimible con marca NAKMA
  (guardar como PDF desde el diálogo de impresión).

### 9.4 Conectar GA4 y Meta al panel
- **GA4**: crear una cuenta de servicio en Google Cloud → descargarle el JSON
  → darle acceso de *Viewer* a la propiedad GA4 → en Vercel:
  `GA4_PROPERTY_ID` (el número de la propiedad) y
  `GOOGLE_SERVICE_ACCOUNT_JSON` (el JSON completo codificado en base64).
- **Meta Ads**: en Business Manager crear un token de sistema con permiso
  `ads_read` → en Vercel: `META_AD_ACCOUNT_ID` (act_…) y `META_ADS_TOKEN`.

### 9.5 Contrato del radar (para el equipo de Python/N8N)
Autenticación de todos los endpoints: header `x-api-key` con `RADAR_API_KEY`
o `RADAR_API_KEY_2` (dos llaves válidas a la vez para poder rotar sin cortar
el servicio). El radar NO necesita la llave de Supabase: todo pasa por la API.
- `GET /api/radar/rules` → zonas/tipos permitidos, rango de precio y
  `fit_threshold` vigentes (editables en Configuración).
- `POST /api/radar/ingest` con `{ items: [...] }` (máx 500):
  upsert por `(source, source_listing_id)`. El servidor mantiene
  `price_history`, `price_drops`, `days_on_market`, `first_seen_at` y
  `last_seen_at`, y NUNCA pisa `status`, `notes` ni `assigned_to`.
- `POST /api/radar/market-stats` con `{ stats: [...] }` (máx 500): upsert de
  la estadística mensual por `(zone, property_type, month)` — alimenta el
  módulo Mercado y el valuador.
- `POST /api/radar/runs`: bitácora de corridas. Sin `id` inserta una corrida
  (status `running`) y devuelve su `id`; con `id` la actualiza
  (`listings_seen`, `listings_new`, `errors`, `status`, `finished: true`).
- Esquema completo de `prospect_properties` (campos y enums):
  ver `supabase/migrations/20261228000005_radar_vendedores.sql` y
  `lib/radar-schema.ts` (ese zod ES el contrato).
- Implementación de referencia: repo privado `SebasAlvarado420/nakma-radar`
  (rastreador Python de Encuentra24 con normalización, puntajes y corrida
  diaria programada).

## 10. Qué falta de parte del equipo (checklist)

- [ ] Correr la migración 0005 (radar) en Supabase: `supabase/migrations/20261228000005_radar_vendedores.sql`
- [ ] `RADAR_API_KEY` en Vercel (inventada, larga) y compartirla con el equipo del radar
- [ ] Credenciales de GA4 Data API y Meta Ads para la pestaña Analítica (§9.4)
- [ ] Correr las 4 migraciones SQL (§1.1)
- [ ] `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET` en Vercel
- [ ] Crear GTM + GA4 + Pixel/CAPI y poner los IDs (§1.2)
- [ ] Verificar dominio en Search Console y enviar el sitemap
- [ ] (Opcional) URL de Calendly/Cal.com y webhook de N8N
- [ ] Revisión del texto de `/privacy` por el abogado (está marcado como borrador)
