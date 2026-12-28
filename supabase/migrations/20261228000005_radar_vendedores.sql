-- ============================================================
-- Prompt 3 · Fase 3 — Contrato de datos del radar de vendedores.
-- El radar (Python + N8N, externo) escribe con service_role o vía
-- POST /api/radar/ingest; el panel lee y cambia estados.
-- RLS: sin acceso anónimo; staff (<> pending) lee y actualiza.
-- ============================================================

-- Cada anuncio recolectado de un portal
create table if not exists public.prospect_properties (
  id uuid primary key default gen_random_uuid(),
  source text not null,                       -- encuentra24 | otro
  source_listing_id text not null,
  source_url text,
  title text,
  description text,
  price_usd numeric,
  currency text,
  property_type text,                         -- lot | house | condo | apartment | commercial | land | other
  zone text,                                  -- slug normalizado
  province text,
  lot_m2 numeric,
  built_m2 numeric,
  bedrooms int,
  bathrooms numeric,
  photos jsonb,
  photo_count int,
  advertiser_type text,                       -- owner | agency | unknown
  advertiser_name text,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  published_at timestamptz,
  days_on_market int,
  price_history jsonb,                        -- [{date, price}]
  price_drops int,
  price_per_m2 numeric,
  zone_median_price_per_m2 numeric,
  motivation_score int,
  fit_score int,
  fit_reasons jsonb,
  passes_hard_rules boolean,
  status text not null default 'new',         -- new | approved | rejected | contacted | meeting | listed | lost
  rejected_reason text,
  assigned_to uuid references public.profiles(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_listing_id)
);

create index if not exists prospect_props_status_idx on public.prospect_properties (status);
create index if not exists prospect_props_zone_idx on public.prospect_properties (zone);
create index if not exists prospect_props_fit_idx on public.prospect_properties (fit_score desc);
create index if not exists prospect_props_motivation_idx on public.prospect_properties (motivation_score desc);

alter table public.prospect_properties enable row level security;

drop policy if exists "prospect_props_staff_select" on public.prospect_properties;
create policy "prospect_props_staff_select" on public.prospect_properties for select
  using (public.my_role() <> 'pending');

drop policy if exists "prospect_props_staff_update" on public.prospect_properties;
create policy "prospect_props_staff_update" on public.prospect_properties for update
  using (public.my_role() <> 'pending');

-- El propietario detrás de un anuncio aprobado
create table if not exists public.prospects (
  id uuid primary key default gen_random_uuid(),
  prospect_property_id uuid not null references public.prospect_properties(id) on delete cascade,
  contact_channel text,                       -- portal_message | whatsapp | phone | email
  contact_value text,
  contact_source_url text,
  consent_at timestamptz,
  first_contact_at timestamptz,
  last_contact_at timestamptz,
  contact_attempts int not null default 0,
  stage text,                                 -- approved | contacted | replied | meeting | listed | lost
  outcome_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.prospects enable row level security;

drop policy if exists "prospects_staff_all" on public.prospects;
create policy "prospects_staff_all" on public.prospects for all
  using (public.my_role() <> 'pending')
  with check (public.my_role() <> 'pending');

-- Historial de decisiones y contactos (el radar lo usa para recalibrar)
create table if not exists public.prospect_events (
  id uuid primary key default gen_random_uuid(),
  prospect_property_id uuid not null references public.prospect_properties(id) on delete cascade,
  type text not null,
  payload jsonb,
  actor uuid,
  created_at timestamptz not null default now()
);

create index if not exists prospect_events_prop_idx on public.prospect_events (prospect_property_id, created_at desc);

alter table public.prospect_events enable row level security;

drop policy if exists "prospect_events_staff_all" on public.prospect_events;
create policy "prospect_events_staff_all" on public.prospect_events for all
  using (public.my_role() <> 'pending')
  with check (public.my_role() <> 'pending');

-- Estadística de mercado: una fila por zona × tipo × mes
create table if not exists public.market_stats (
  zone text not null,
  property_type text not null,
  month date not null,
  listings_active int,
  new_listings int,
  median_price_usd numeric,
  median_price_per_m2 numeric,
  median_days_on_market int,
  avg_discount_pct numeric,
  owner_share_pct numeric,
  computed_at timestamptz not null default now(),
  primary key (zone, property_type, month)
);

alter table public.market_stats enable row level security;

drop policy if exists "market_stats_staff_select" on public.market_stats;
create policy "market_stats_staff_select" on public.market_stats for select
  using (public.my_role() <> 'pending');

-- Bitácora de corridas del radar
create table if not exists public.radar_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz,
  finished_at timestamptz,
  source text,
  listings_seen int,
  listings_new int,
  errors jsonb,
  status text
);

alter table public.radar_runs enable row level security;

drop policy if exists "radar_runs_staff_select" on public.radar_runs;
create policy "radar_runs_staff_select" on public.radar_runs for select
  using (public.my_role() <> 'pending');

-- Reglas que el radar lee antes de cada corrida (una sola fila)
create table if not exists public.radar_rules (
  id int primary key default 1 check (id = 1),
  allowed_zones text[] not null default array['tamarindo','playa-negra','avellanas','huacas','santa-rosa','punta-leona','escazu','santa-ana','belen','ciudad-colon','atenas','grecia','heredia'],
  allowed_types text[] not null default array['lot','house','condo','apartment','commercial','land'],
  min_price numeric not null default 45000,
  max_price numeric not null default 3000000,
  fit_threshold int not null default 70,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into public.radar_rules (id) values (1) on conflict (id) do nothing;

alter table public.radar_rules enable row level security;

drop policy if exists "radar_rules_staff_select" on public.radar_rules;
create policy "radar_rules_staff_select" on public.radar_rules for select
  using (public.my_role() <> 'pending');

drop policy if exists "radar_rules_admin_update" on public.radar_rules;
create policy "radar_rules_admin_update" on public.radar_rules for update
  using (public.my_role() in ('owner','admin'))
  with check (public.my_role() in ('owner','admin'));

-- Realtime: el panel avisa en vivo cuando el radar deja candidatas nuevas
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prospect_properties'
  ) then
    alter publication supabase_realtime add table public.prospect_properties;
  end if;
end $$;

-- Plantillas editables (autorespuesta y primer contacto de captación)
create table if not exists public.message_templates (
  key text not null,            -- autoreply | first_contact
  lang text not null,           -- en | es
  subject text,
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (key, lang)
);

alter table public.message_templates enable row level security;

-- Lectura pública (el sitio las usa al mandar la autorespuesta);
-- edición solo para administración/marketing.
drop policy if exists "templates_public_read" on public.message_templates;
create policy "templates_public_read" on public.message_templates for select
  using (true);

drop policy if exists "templates_admin_write" on public.message_templates;
create policy "templates_admin_write" on public.message_templates for all
  using (public.my_role() in ('owner','admin','marketing'))
  with check (public.my_role() in ('owner','admin','marketing'));

insert into public.message_templates (key, lang, subject, body) values
  ('first_contact', 'es', null,
   'Hola{nombre_opt}, le escribo de NAKMA Realty. Vi su propiedad publicada ({titulo}) en {zona} y nos interesó para nuestra cartera seleccionada. En {zona} las propiedades similares se están moviendo alrededor de {mediana_m2} por m² y la suya nos parece bien posicionada. ¿Le interesaría una valoración sin compromiso y conocer cómo trabajamos la venta? Saludos.'),
  ('first_contact', 'en', null,
   'Hello{nombre_opt}, I''m reaching out from NAKMA Realty. We saw your listing ({titulo}) in {zona} and it caught our attention for our curated portfolio. Similar properties in {zona} are moving around {mediana_m2} per m² and yours looks well positioned. Would you be open to a no-commitment valuation and hearing how we handle the sale? Best regards.')
on conflict (key, lang) do nothing;

-- Gasto publicitario manual por canal (para costo por lead calificado)
create table if not exists public.channel_spend (
  channel text not null,                      -- google | meta | otro
  month date not null,
  amount_usd numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (channel, month)
);

alter table public.channel_spend enable row level security;

drop policy if exists "channel_spend_staff_all" on public.channel_spend;
create policy "channel_spend_staff_all" on public.channel_spend for all
  using (public.my_role() <> 'pending')
  with check (public.my_role() in ('owner','admin','marketing'));
