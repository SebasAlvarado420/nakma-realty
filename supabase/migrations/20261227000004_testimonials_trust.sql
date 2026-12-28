-- ============================================================
-- Fase 5 — Confianza y prueba social.
-- ============================================================

-- Testimonios editables desde el panel
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  country text,
  text_en text not null,
  text_es text not null,
  photo_url text,
  property_code text,
  happened_at date,
  visible boolean not null default true,
  sort int not null default 0
);

alter table public.testimonials enable row level security;

-- El sitio público lee solo los visibles; el panel administra.
drop policy if exists "testimonials_public_read" on public.testimonials;
create policy "testimonials_public_read" on public.testimonials for select
  using (visible = true or public.my_role() <> 'pending');

drop policy if exists "testimonials_admin_write" on public.testimonials;
create policy "testimonials_admin_write" on public.testimonials for all
  using (public.my_role() in ('owner','admin','marketing'))
  with check (public.my_role() in ('owner','admin','marketing'));

-- "Vendida en N días": fechas de publicación y cierre en properties
alter table public.properties add column if not exists listed_at date;
alter table public.properties add column if not exists sold_at date;
