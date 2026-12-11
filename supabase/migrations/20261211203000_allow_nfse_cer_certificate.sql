-- Permite armazenar também o certificado público X.509 (.CER), mantendo o bucket privado.
update storage.buckets
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array[
      'application/x-pkcs12',
      'application/pkcs12',
      'application/pkix-cert',
      'application/x-x509-ca-cert',
      'application/octet-stream'
    ]
where id = 'nfse-certificates';

drop policy if exists "Master admins read own NFS-e certificate" on storage.objects;
create policy "Master admins read own NFS-e certificate"
on storage.objects for select to authenticated
using (
  bucket_id = 'nfse-certificates'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) in ('certificado-a1.pfx', 'certificado-a1.cer')
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
);

drop policy if exists "Master admins upload own NFS-e certificate" on storage.objects;
create policy "Master admins upload own NFS-e certificate"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'nfse-certificates'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) in ('certificado-a1.pfx', 'certificado-a1.cer')
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
);

drop policy if exists "Master admins replace own NFS-e certificate" on storage.objects;
create policy "Master admins replace own NFS-e certificate"
on storage.objects for update to authenticated
using (
  bucket_id = 'nfse-certificates'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) in ('certificado-a1.pfx', 'certificado-a1.cer')
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
)
with check (
  bucket_id = 'nfse-certificates'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) in ('certificado-a1.pfx', 'certificado-a1.cer')
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
);

drop policy if exists "Master admins delete own NFS-e certificate" on storage.objects;
create policy "Master admins delete own NFS-e certificate"
on storage.objects for delete to authenticated
using (
  bucket_id = 'nfse-certificates'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) in ('certificado-a1.pfx', 'certificado-a1.cer')
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
);
