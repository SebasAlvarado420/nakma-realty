-- ============================================================
-- Fase 2 — Captura de leads en todo el sitio.
-- Extiende la tabla `leads` existente (los clics de WhatsApp ya
-- viven ahí y disparan la Edge Function `notify`). Idempotente.
-- ============================================================

-- El candado original de source solo aceptaba clics de WhatsApp; ahora
-- entran formularios con sources nuevos (listing_form, contact, etc.).
alter table public.leads drop constraint if exists leads_source_check;

-- Tipo de lead y datos de contacto
alter table public.leads add column if not exists lead_type text not null default 'whatsapp_click';
alter table public.leads add column if not exists name text;
alter table public.leads add column if not exists email text;
alter table public.leads add column if not exists phone text;
alter table public.leads add column if not exists whatsapp text;
alter table public.leads add column if not exists message text;

-- Calificación
alter table public.leads add column if not exists budget_range text;
alter table public.leads add column if not exists timeline text;   -- 0-3m | 3-6m | 6-12m | exploring
alter table public.leads add column if not exists payment text;    -- cash | financing | unknown
alter table public.leads add column if not exists purpose text;    -- live | invest | residency | vacation

-- Atribución (cookie nakma_attr de primera parte)
alter table public.leads add column if not exists utm_source text;
alter table public.leads add column if not exists utm_medium text;
alter table public.leads add column if not exists utm_campaign text;
alter table public.leads add column if not exists utm_term text;
alter table public.leads add column if not exists utm_content text;
alter table public.leads add column if not exists gclid text;
alter table public.leads add column if not exists fbclid text;
alter table public.leads add column if not exists referrer text;
alter table public.leads add column if not exists landing_page text;
alter table public.leads add column if not exists page_url text;

-- Técnicos / legales (Ley 8968: consentimiento explícito)
alter table public.leads add column if not exists ip_hash text;
alter table public.leads add column if not exists user_agent text;
alter table public.leads add column if not exists consent_at timestamptz;
alter table public.leads add column if not exists consent_text_version text;

-- Gestión
alter table public.leads add column if not exists score int;
alter table public.leads add column if not exists event_id text;   -- dedupe GA4/Meta
alter table public.leads add column if not exists payload jsonb;   -- campos extra (vendedor, visita, etc.)

create index if not exists leads_lead_type_idx on public.leads (lead_type, created_at desc);
create index if not exists leads_email_idx on public.leads (email) where email is not null;

-- Historial de eventos por lead
create table if not exists public.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index if not exists lead_events_lead_idx on public.lead_events (lead_id, created_at desc);

alter table public.lead_events enable row level security;

-- Lectura/escritura para el staff del panel; el sitio escribe vía
-- service_role (Route Handler), que ignora RLS.
drop policy if exists "lead_events_staff_select" on public.lead_events;
create policy "lead_events_staff_select" on public.lead_events for select
  using (public.my_role() <> 'pending');

drop policy if exists "lead_events_staff_insert" on public.lead_events;
create policy "lead_events_staff_insert" on public.lead_events for insert
  with check (public.my_role() <> 'pending');
