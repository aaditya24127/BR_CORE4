insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('br-assets','br-assets',false,10485760,array['image/png','image/jpeg','image/webp','image/svg+xml','video/mp4']);
create policy private_br_files on storage.objects for all to authenticated
using (bucket_id='br-assets' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='br-assets' and (storage.foldername(name))[1]=(select auth.uid())::text);
