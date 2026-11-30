-- Esquema para migrar la persistencia local a Supabase.
-- No se ha creado ningún proyecto ni se ha contratado nada: ejecútalo tú en un proyecto propio
-- (SQL editor de Supabase o `supabase db push`). Cada usuario solo ve y modifica sus datos (RLS).

create table if not exists public.recipes (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,                       -- misma forma que el tipo Recipe de src/types.ts
  draft       boolean not null default false,
  updated_at  timestamptz not null default now()
);
create index if not exists recipes_user_idx on public.recipes (user_id, updated_at desc);

create table if not exists public.recipe_versions (  -- historial de modificaciones
  id         bigint generated always as identity primary key,
  recipe_id  text not null references public.recipes(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  saved_at   timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id  text not null,                           -- id de biblioteca o de receta propia
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.saved_recipes (     -- recetas de la biblioteca añadidas al recetario
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id  text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.collections (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create table if not exists public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  recipe_id     text not null,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (collection_id, recipe_id)
);

create table if not exists public.cook_sessions (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id  text not null,
  step       int  not null default 0,
  servings   int  not null,
  started_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  recipe_id  text,
  messages   jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table if not exists public.cost_prices (       -- precios €/kg por ingrediente y receta (fichas técnicas)
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id  text not null,
  ingredient text not null,
  eur_per_kg numeric not null check (eur_per_kg >= 0),
  primary key (user_id, recipe_id, ingredient)
);

-- Row Level Security: solo el propietario accede a sus filas.
do $$
declare t text;
begin
  foreach t in array array['recipes','recipe_versions','favorites','saved_recipes','collections','collection_items','cook_sessions','conversations','cost_prices']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Almacenamiento de fotografías personales: bucket privado, carpeta por usuario.
insert into storage.buckets (id, name, public) values ('recipe-photos', 'recipe-photos', false) on conflict do nothing;
drop policy if exists "photos_owner" on storage.objects;
create policy "photos_owner" on storage.objects for all to authenticated
  using (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
