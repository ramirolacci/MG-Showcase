-- Ejecutar una sola vez en Supabase -> SQL Editor

-- 1. Tabla para guardar las diapositivas de Analista de Sistemas
create table if not exists public.analyst_slides (
  id text primary key,
  slides jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.analyst_slides enable row level security;

drop policy if exists "Allow public read analyst_slides" on public.analyst_slides;
create policy "Allow public read analyst_slides"
  on public.analyst_slides for select
  using (true);

drop policy if exists "Allow public insert analyst_slides" on public.analyst_slides;
create policy "Allow public insert analyst_slides"
  on public.analyst_slides for insert
  with check (true);

drop policy if exists "Allow public update analyst_slides" on public.analyst_slides;
create policy "Allow public update analyst_slides"
  on public.analyst_slides for update
  using (true)
  with check (true);

-- 2. Bucket público para las fotos subidas desde Netlify
insert into storage.buckets (id, name, public)
values ('analyst-shots', 'analyst-shots', true)
on conflict (id) do update set public = true;

drop policy if exists "Allow public read analyst-shots" on storage.objects;
create policy "Allow public read analyst-shots"
  on storage.objects for select
  using (bucket_id = 'analyst-shots');

drop policy if exists "Allow public upload analyst-shots" on storage.objects;
create policy "Allow public upload analyst-shots"
  on storage.objects for insert
  with check (bucket_id = 'analyst-shots');

drop policy if exists "Allow public update analyst-shots" on storage.objects;
create policy "Allow public update analyst-shots"
  on storage.objects for update
  using (bucket_id = 'analyst-shots');
