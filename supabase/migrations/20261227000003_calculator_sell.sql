-- ============================================================
-- Fase 6 — Calculadora de inversión y captación de vendedores.
-- ============================================================

-- Supuestos editables por zona para la calculadora de /invest
create table if not exists public.calculator_defaults (
  zone text primary key,
  occupancy numeric not null default 0.60,         -- 0..1
  nightly_rate numeric not null default 150,       -- USD por noche
  mgmt_pct numeric not null default 0.20,          -- administración (0..1)
  maintenance_annual numeric not null default 3000,
  insurance_annual numeric not null default 1200,
  muni_tax_pct numeric not null default 0.0025,    -- impuesto municipal CR
  appreciation_pct numeric not null default 0.05,
  updated_at timestamptz not null default now()
);

alter table public.calculator_defaults enable row level security;

drop policy if exists "calc_defaults_public_read" on public.calculator_defaults;
create policy "calc_defaults_public_read" on public.calculator_defaults for select
  using (true);

drop policy if exists "calc_defaults_admin_write" on public.calculator_defaults;
create policy "calc_defaults_admin_write" on public.calculator_defaults for all
  using (public.my_role() in ('owner','admin'))
  with check (public.my_role() in ('owner','admin'));

insert into public.calculator_defaults (zone, occupancy, nightly_rate, mgmt_pct, maintenance_annual, insurance_annual, appreciation_pct)
values
  ('tamarindo',       0.65, 185, 0.20, 3600, 1400, 0.06),
  ('playa-negra',     0.55, 150, 0.20, 3000, 1200, 0.05),
  ('playa-avellanas', 0.58, 165, 0.20, 3000, 1200, 0.055),
  ('escazu',          0.70, 120, 0.15, 2400, 1000, 0.045),
  ('santa-ana',       0.70, 115, 0.15, 2400, 1000, 0.045),
  ('guanacaste',      0.60, 160, 0.20, 3000, 1200, 0.055)
on conflict (zone) do nothing;

-- Bucket PRIVADO para fotos que suben los vendedores en /sell
insert into storage.buckets (id, name, public, file_size_limit)
values ('seller-uploads', 'seller-uploads', false, 26214400) -- 25 MB
on conflict (id) do nothing;

-- El sitio puede SUBIR (write-only); solo el staff puede ver/listar.
drop policy if exists "seller_uploads_anon_insert" on storage.objects;
create policy "seller_uploads_anon_insert" on storage.objects for insert
  with check (bucket_id = 'seller-uploads');

drop policy if exists "seller_uploads_staff_read" on storage.objects;
create policy "seller_uploads_staff_read" on storage.objects for select
  using (bucket_id = 'seller-uploads' and public.my_role() <> 'pending');
