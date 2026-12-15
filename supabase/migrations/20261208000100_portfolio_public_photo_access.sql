begin;

-- Evaluate publication using only the two intended record flags.
create or replace function portfolio_private.is_public_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.portfolio_profile as profile
    where profile.id = 1 and profile.site_visible
      and (
        profile.image_path = object_name
        or exists (
          select 1
          from public.portfolio_entries as entry
          where entry.is_published and entry.image_path = object_name
        )
      )
  );
$$;

revoke all on function portfolio_private.is_public_photo(text) from public, anon, authenticated;
grant execute on function portfolio_private.is_public_photo(text) to anon, authenticated;

-- Only the known download/metadata operations may read linked public photos.
-- Accept both names used by Storage while keeping listing and signing blocked.
alter policy portfolio_images_read_boundary on storage.objects using (
  bucket_id <> 'portfolio-images'
  or (select portfolio_private.is_admin())
  or (
    (select current_setting('storage.operation', true) in (
      'object.get_authenticated',
      'storage.object.get_authenticated',
      'object.get_authenticated_info',
      'storage.object.get_authenticated_info'
    ))
    and portfolio_private.is_public_photo(storage.objects.name)
  )
);

commit;
