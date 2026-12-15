begin;

create table public.portfolio_profile (
  id smallint primary key check (id = 1),
  site_title text not null check (char_length(btrim(site_title)) between 1 and 80),
  headline text not null check (char_length(btrim(headline)) between 1 and 80),
  keyword text not null check (char_length(btrim(keyword)) between 1 and 40),
  bio text not null check (char_length(bio) <= 2000),
  image_path text check (
    image_path ~ '^profile/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
  ),
  image_alt text check (
    image_alt is null or (image_path is not null and char_length(image_alt) between 1 and 200)
  ),
  site_visible boolean not null default false,
  updated_at timestamptz not null default clock_timestamp()
);

create table public.portfolio_entries (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in ('awards', 'certificates', 'interests', 'skills', 'volunteering', 'clubs', 'works')
  ),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text check (char_length(description) <= 2000),
  year smallint check (year between 1900 and 2100),
  award_name text check (
    award_name is null or (category = 'awards' and char_length(award_name) between 1 and 80)
  ),
  image_path text check (
    image_path ~ ('^entries/' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$')
  ),
  image_alt text check (
    image_alt is null or (image_path is not null and char_length(image_alt) between 1 and 200)
  ),
  is_published boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);

create index portfolio_entries_image_path_idx
  on public.portfolio_entries (image_path) where image_path is not null;

create table public.portfolio_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create function public.portfolio_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

revoke all on function public.portfolio_touch_updated_at() from public, anon, authenticated;

create trigger portfolio_profile_touch_updated_at
before update on public.portfolio_profile
for each row execute function public.portfolio_touch_updated_at();

create trigger portfolio_entries_touch_updated_at
before update on public.portfolio_entries
for each row execute function public.portfolio_touch_updated_at();

alter table public.portfolio_profile enable row level security;
alter table public.portfolio_entries enable row level security;
alter table public.portfolio_admins enable row level security;

revoke all on public.portfolio_profile, public.portfolio_entries, public.portfolio_admins
  from public, anon, authenticated;
grant select on public.portfolio_profile, public.portfolio_entries to anon, authenticated;
grant update (site_title, headline, keyword, bio, image_path, image_alt, site_visible)
  on public.portfolio_profile to authenticated;
grant insert (id, category, title, description, year, award_name),
  update (title, description, year, award_name, image_path, image_alt, is_published),
  delete on public.portfolio_entries to authenticated;
grant select on public.portfolio_admins to authenticated;

create schema portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated;
grant usage on schema portfolio_private to anon, authenticated;

create function portfolio_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.portfolio_admins where user_id = (select auth.uid())
  );
$$;

revoke all on function portfolio_private.is_admin() from public, anon, authenticated;
grant execute on function portfolio_private.is_admin() to anon, authenticated;

create policy portfolio_admins_read_self on public.portfolio_admins
  for select to authenticated using (user_id = (select auth.uid()));

create policy portfolio_profile_read_public on public.portfolio_profile
  for select to anon, authenticated using (site_visible);
create policy portfolio_profile_read_admin on public.portfolio_profile
  for select to authenticated using (
    (select portfolio_private.is_admin())
  );
create policy portfolio_profile_update_admin on public.portfolio_profile
  for update to authenticated
  using ((select portfolio_private.is_admin()))
  with check ((select portfolio_private.is_admin()));

create policy portfolio_entries_read_public on public.portfolio_entries
  for select to anon, authenticated using (
    is_published and exists (
      select 1 from public.portfolio_profile where id = 1 and site_visible
    )
  );
create policy portfolio_entries_read_admin on public.portfolio_entries
  for select to authenticated using (
    (select portfolio_private.is_admin())
  );
create policy portfolio_entries_insert_admin on public.portfolio_entries
  for insert to authenticated with check (
    (select portfolio_private.is_admin())
  );
create policy portfolio_entries_update_admin on public.portfolio_entries
  for update to authenticated
  using ((select portfolio_private.is_admin()))
  with check ((select portfolio_private.is_admin()));
create policy portfolio_entries_delete_admin on public.portfolio_entries
  for delete to authenticated using (
    (select portfolio_private.is_admin())
  );

-- A collision aborts this migration instead of changing an existing bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-images', 'portfolio-images', false, 3145728, array['image/webp']);

-- Allow visitors to download linked files without issuing signed URLs that
-- would stay valid after the site or record becomes private.
create policy portfolio_images_read_boundary on storage.objects
  as restrictive for select to anon, authenticated using (
    bucket_id <> 'portfolio-images'
    or (select portfolio_private.is_admin())
    or (
      (select storage.allow_only_operation('object.get_authenticated'))
      and (
        exists (
          select 1 from public.portfolio_profile
          where id = 1 and site_visible and image_path = storage.objects.name
        )
        or exists (
          select 1 from public.portfolio_entries
          where is_published and image_path = storage.objects.name
        )
      )
    )
  );

create policy portfolio_images_read_linked on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'portfolio-images'
  );

create policy portfolio_images_insert_boundary on storage.objects
  as restrictive for insert to anon, authenticated with check (
    bucket_id <> 'portfolio-images'
    or (
      (select portfolio_private.is_admin())
    )
  );
create policy portfolio_images_insert_admin on storage.objects
  for insert to authenticated with check (
    bucket_id = 'portfolio-images'
    and (select portfolio_private.is_admin())
  );

-- Uploads use new paths. Block overwrites even when a project has a generic policy.
create policy portfolio_images_no_update on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'portfolio-images')
  with check (bucket_id <> 'portfolio-images');

create policy portfolio_images_delete_boundary on storage.objects
  as restrictive for delete to anon, authenticated using (
    bucket_id <> 'portfolio-images'
    or (
      (select portfolio_private.is_admin())
      and not exists (
        select 1 from public.portfolio_profile where image_path = storage.objects.name
      )
      and not exists (
        select 1 from public.portfolio_entries where image_path = storage.objects.name
      )
    )
  );
create policy portfolio_images_delete_admin on storage.objects
  for delete to authenticated using (
    bucket_id = 'portfolio-images' and (select portfolio_private.is_admin())
  );

commit;
