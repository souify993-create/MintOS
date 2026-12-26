-- Public token images are non-sensitive media. Limit uploads to small raster images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('token-images', 'token-images', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "MintOS public token image uploads" on storage.objects;
create policy "MintOS public token image uploads"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'token-images' and (storage.foldername(name))[1] ~ '^0x[a-f0-9]{40}
);
