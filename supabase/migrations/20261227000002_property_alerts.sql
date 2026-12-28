-- ============================================================
-- Fase 3 — Alertas "Avíseme de propiedades nuevas".
-- Doble opt-in con tokens; confirmación/baja vía funciones
-- SECURITY DEFINER (token-gated) para no exponer la tabla al anon.
-- ============================================================

create table if not exists public.property_alerts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  name text,
  phone text,
  language text not null default 'en',
  zones text[] default '{}',
  types text[] default '{}',
  min_price numeric,
  max_price numeric,
  bedrooms_min int,
  status text not null default 'pending',          -- pending | active | unsubscribed
  confirm_token text not null,
  unsubscribe_token text not null,
  last_sent_at timestamptz,
  consent_at timestamptz,
  consent_text_version text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_term text,
  utm_content text,
  referrer text,
  landing_page text
);

create unique index if not exists property_alerts_confirm_idx on public.property_alerts (confirm_token);
create unique index if not exists property_alerts_unsub_idx on public.property_alerts (unsubscribe_token);
create index if not exists property_alerts_status_idx on public.property_alerts (status);

alter table public.property_alerts enable row level security;

-- El sitio crea alertas (INSERT anónimo, igual que leads: los tokens los
-- genera el servidor y nunca se exponen en SELECT). El staff del panel lee.
drop policy if exists "alerts_anon_insert" on public.property_alerts;
create policy "alerts_anon_insert" on public.property_alerts for insert
  with check (true);

drop policy if exists "alerts_staff_select" on public.property_alerts;
create policy "alerts_staff_select" on public.property_alerts for select
  using (public.my_role() <> 'pending');

drop policy if exists "alerts_staff_update" on public.property_alerts;
create policy "alerts_staff_update" on public.property_alerts for update
  using (public.my_role() in ('owner','admin'));

-- Confirmación / baja por token (callable con anon)
create or replace function public.confirm_alert(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update public.property_alerts
     set status = 'active'
   where confirm_token = p_token and status = 'pending'
   returning id into v_id;
  return v_id is not null;
end $$;

create or replace function public.unsubscribe_alert(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update public.property_alerts
     set status = 'unsubscribed'
   where unsubscribe_token = p_token and status <> 'unsubscribed'
   returning id into v_id;
  return v_id is not null;
end $$;

grant execute on function public.confirm_alert(text) to anon, authenticated;
grant execute on function public.unsubscribe_alert(text) to anon, authenticated;

-- Registro de envíos del cron
create table if not exists public.alert_sends (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.property_alerts(id) on delete cascade,
  sent_at timestamptz not null default now(),
  property_codes text[] default '{}'
);

alter table public.alert_sends enable row level security;

drop policy if exists "alert_sends_staff_select" on public.alert_sends;
create policy "alert_sends_staff_select" on public.alert_sends for select
  using (public.my_role() <> 'pending');
