-- Armazenamento privado do certificado A1 da NFS-e.
-- O objeto fica isolado por usuário e só pode ser gerenciado por seu Administrador Master.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nfse-certificates', 'nfse-certificates', false, 5242880, array['application/x-pkcs12', 'application/pkcs12', 'application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['application/x-pkcs12', 'application/pkcs12', 'application/octet-stream'];

drop policy if exists "Master admins read own NFS-e certificate" on storage.objects;
create policy "Master admins read own NFS-e certificate" on storage.objects for select to authenticated
using (bucket_id = 'nfse-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) = 'certificado-a1.pfx' and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins upload own NFS-e certificate" on storage.objects;
create policy "Master admins upload own NFS-e certificate" on storage.objects for insert to authenticated
with check (bucket_id = 'nfse-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) = 'certificado-a1.pfx' and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins replace own NFS-e certificate" on storage.objects;
create policy "Master admins replace own NFS-e certificate" on storage.objects for update to authenticated
using (bucket_id = 'nfse-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) = 'certificado-a1.pfx' and exists (select 1 from public.master_admins m where m.user_id = auth.uid()))
with check (bucket_id = 'nfse-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) = 'certificado-a1.pfx' and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins delete own NFS-e certificate" on storage.objects;
create policy "Master admins delete own NFS-e certificate" on storage.objects for delete to authenticated
using (bucket_id = 'nfse-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) = 'certificado-a1.pfx' and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));
